import { computeImpactAnalysis } from "./graph.ts";
import type {
  ApiEdge,
  ApiEndpoint,
  ApiTreeDocument,
  ArchitectureAuditReport,
  AuditFinding,
  CallChainHop,
  CallChainTrace,
} from "../types/apitree.ts";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const PUBLIC_AUTH_PATH_RE = /login|signin|register|signup|token|public/i;

const SEVERITY_DEDUCTIONS = {
  critical: 18,
  warning: 8,
  info: 3,
} as const;

function scoreToGrade(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 90) return "A";
  if (score >= 78) return "B";
  if (score >= 64) return "C";
  if (score >= 50) return "D";
  return "F";
}

export function computeCallChainTrace(
  doc: ApiTreeDocument,
  endpointId: string
): CallChainTrace {
  const epById = new Map(doc.endpoints.map((e) => [e.id, e]));
  const root = epById.get(endpointId);
  if (!root) {
    return {
      rootEndpointId: endpointId,
      rootLatencyMs: 0,
      hops: [],
      totalSyncLatencyMs: 0,
      asyncTriggeredCount: 0,
    };
  }

  const outgoing = new Map<string, ApiEdge[]>();
  for (const edge of doc.edges) {
    if (!epById.has(edge.fromEndpointId) || !epById.has(edge.toEndpointId)) {
      continue;
    }
    if (!outgoing.has(edge.fromEndpointId)) {
      outgoing.set(edge.fromEndpointId, []);
    }
    outgoing.get(edge.fromEndpointId)!.push(edge);
  }

  const hops: CallChainHop[] = [];
  const visitedEdges = new Set<string>();
  const syncReached = new Set<string>([endpointId]);
  let asyncTriggeredCount = 0;

  // Cycle-safe DFS ordered by hop depth
  const stack: Array<{
    id: string;
    depth: number;
    isSyncPath: boolean;
    ancestors: Set<string>;
  }> = [
    {
      id: endpointId,
      depth: 0,
      isSyncPath: true,
      ancestors: new Set([endpointId]),
    },
  ];

  while (stack.length > 0) {
    const curr = stack.shift()!;
    if (curr.depth >= 8) continue;
    const edges = outgoing.get(curr.id) ?? [];
    for (const edge of edges) {
      const target = epById.get(edge.toEndpointId);
      const from = epById.get(edge.fromEndpointId);
      if (!target || !from) continue;

      if (visitedEdges.has(edge.id)) continue;
      visitedEdges.add(edge.id);

      const isAsync = Boolean(edge.async);
      const nextIsSync = curr.isSyncPath && !isAsync;
      if (isAsync) {
        asyncTriggeredCount += 1;
      } else if (nextIsSync) {
        syncReached.add(target.id);
      }

      hops.push({
        edgeId: edge.id,
        fromEndpoint: from,
        toEndpoint: target,
        relation: edge.relation,
        label: edge.label,
        async: isAsync,
        hopDepth: curr.depth + 1,
        latencyMs: target.avgLatencyMs ?? 0,
      });

      if (!curr.ancestors.has(target.id)) {
        const nextAncestors = new Set(curr.ancestors);
        nextAncestors.add(target.id);
        stack.push({
          id: target.id,
          depth: curr.depth + 1,
          isSyncPath: nextIsSync,
          ancestors: nextAncestors,
        });
      }
    }
  }

  let totalSyncLatencyMs = 0;
  for (const id of syncReached) {
    totalSyncLatencyMs += epById.get(id)?.avgLatencyMs ?? 0;
  }

  return {
    rootEndpointId: endpointId,
    rootLatencyMs: root.avgLatencyMs ?? 0,
    hops,
    totalSyncLatencyMs,
    asyncTriggeredCount,
  };
}

export function runArchitectureAudit(
  doc: ApiTreeDocument
): ArchitectureAuditReport {
  const findings: AuditFinding[] = [];
  const epById = new Map(doc.endpoints.map((e) => [e.id, e]));

  const incomingCount = new Map<string, number>();
  const outgoingMap = new Map<string, ApiEdge[]>();
  for (const edge of doc.edges) {
    if (!epById.has(edge.fromEndpointId) || !epById.has(edge.toEndpointId)) {
      continue;
    }
    incomingCount.set(
      edge.toEndpointId,
      (incomingCount.get(edge.toEndpointId) ?? 0) + 1
    );
    if (!outgoingMap.has(edge.fromEndpointId)) {
      outgoingMap.set(edge.fromEndpointId, []);
    }
    outgoingMap.get(edge.fromEndpointId)!.push(edge);
  }

  const projectsByEp = new Map<string, string[]>();
  for (const prj of doc.projects) {
    for (const eid of prj.endpointIds) {
      if (!projectsByEp.has(eid)) projectsByEp.set(eid, []);
      projectsByEp.get(eid)!.push(prj.id);
    }
  }

  // 1. Critical: Deprecated endpoints still actively consumed by projects
  for (const ep of doc.endpoints) {
    if (ep.status !== "deprecated") continue;
    const consumerIds = projectsByEp.get(ep.id) ?? [];
    if (consumerIds.length > 0) {
      const names = consumerIds
        .map((pid) => doc.projects.find((p) => p.id === pid)?.name)
        .filter(Boolean)
        .join(", ");
      findings.push({
        id: `deprecated-${ep.id}`,
        severity: "critical",
        category: "deprecated-in-use",
        title: `Deprecated route still in use: ${ep.method} ${ep.path}`,
        description: `Active project(s) still depend on this deprecated endpoint: ${names}. Migrate callers before sunset.`,
        endpointIds: [ep.id],
        projectIds: consumerIds,
        primaryTarget: { kind: "endpoint", id: ep.id },
      });
    }
  }

  // 2. Critical: Directed circular dependencies (3-color DFS)
  const color = new Map<string, 0 | 1 | 2>(); // 0=unvisited, 1=visiting, 2=done
  const pathStack: string[] = [];
  const recordedCycleKeys = new Set<string>();

  const dfsCycle = (id: string) => {
    color.set(id, 1);
    pathStack.push(id);
    for (const edge of outgoingMap.get(id) ?? []) {
      const next = edge.toEndpointId;
      const state = color.get(next) ?? 0;
      if (state === 1) {
        const startIdx = pathStack.indexOf(next);
        const cycleIds = pathStack.slice(startIdx);
        const key = [...cycleIds].sort().join("|");
        if (!recordedCycleKeys.has(key)) {
          recordedCycleKeys.add(key);
          const labels = cycleIds
            .map((cid) => {
              const ep = epById.get(cid);
              return ep ? `${ep.method} ${ep.path}` : cid;
            })
            .join(" → ");
          findings.push({
            id: `cycle-${key}`,
            severity: "critical",
            category: "circular-dependency",
            title: `Circular dependency detected (${cycleIds.length} endpoints)`,
            description: `Cycle path: ${labels}. Circular chains can cause cascading timeouts or infinite retries.`,
            endpointIds: cycleIds,
            projectIds: [],
            primaryTarget: { kind: "endpoint", id: cycleIds[0] },
          });
        }
      } else if (state === 0) {
        dfsCycle(next);
      }
    }
    pathStack.pop();
    color.set(id, 2);
  };

  for (const ep of doc.endpoints) {
    if ((color.get(ep.id) ?? 0) === 0) {
      dfsCycle(ep.id);
    }
  }

  // 3. Warning: Unauthenticated mutation endpoints (excluding auth/public paths)
  for (const ep of doc.endpoints) {
    if (
      MUTATION_METHODS.has(ep.method) &&
      ep.auth === "none" &&
      !PUBLIC_AUTH_PATH_RE.test(ep.path)
    ) {
      findings.push({
        id: `unauth-${ep.id}`,
        severity: "warning",
        category: "unauthenticated-mutation",
        title: `Unauthenticated mutation: ${ep.method} ${ep.path}`,
        description:
          "This state-changing endpoint has authentication set to Public (none). Verify whether it should require Bearer JWT, API Key, or HMAC signature.",
        endpointIds: [ep.id],
        projectIds: projectsByEp.get(ep.id) ?? [],
        primaryTarget: { kind: "endpoint", id: ep.id },
      });
    }
  }

  // 4. Warning: High cumulative synchronous latency chains (> 400ms)
  for (const ep of doc.endpoints) {
    const outEdges = outgoingMap.get(ep.id) ?? [];
    const hasSyncOutgoing = outEdges.some((e) => !e.async);
    if (!hasSyncOutgoing) continue;
    const trace = computeCallChainTrace(doc, ep.id);
    if (trace.totalSyncLatencyMs > 400) {
      const chainIds = [
        ep.id,
        ...trace.hops.filter((h) => !h.async).map((h) => h.toEndpoint.id),
      ];
      findings.push({
        id: `latency-${ep.id}`,
        severity: "warning",
        category: "high-latency-chain",
        title: `High sync latency chain: ${trace.totalSyncLatencyMs}ms (${ep.method} ${ep.path})`,
        description: `Synchronous downstream calls accumulate ~${trace.totalSyncLatencyMs}ms. Consider moving non-critical steps to async events or caching.`,
        endpointIds: [...new Set(chainIds)],
        projectIds: projectsByEp.get(ep.id) ?? [],
        primaryTarget: { kind: "endpoint", id: ep.id },
      });
    }
  }

  // 5. Info: Orphan endpoints (zero projects, zero edges)
  for (const ep of doc.endpoints) {
    const prjs = projectsByEp.get(ep.id) ?? [];
    const ins = incomingCount.get(ep.id) ?? 0;
    const outs = outgoingMap.get(ep.id)?.length ?? 0;
    if (prjs.length === 0 && ins === 0 && outs === 0) {
      findings.push({
        id: `orphan-${ep.id}`,
        severity: "info",
        category: "orphan-endpoint",
        title: `Unlinked endpoint: ${ep.method} ${ep.path}`,
        description:
          "No connected projects or inter-endpoint dependencies reference this route yet. Link consumers or verify if it can be retired.",
        endpointIds: [ep.id],
        projectIds: [],
        primaryTarget: { kind: "endpoint", id: ep.id },
      });
    }
  }

  // 6. Info: Shared active non-internal endpoints missing rate limits
  for (const ep of doc.endpoints) {
    if (ep.status !== "active" || ep.auth === "internal" || ep.rateLimit) {
      continue;
    }
    const consumerIds = projectsByEp.get(ep.id) ?? [];
    if (consumerIds.length >= 2) {
      findings.push({
        id: `ratelimit-${ep.id}`,
        severity: "info",
        category: "missing-rate-limit",
        title: `Missing rate limit metadata: ${ep.method} ${ep.path}`,
        description: `Shared across ${consumerIds.length} projects without a documented rate limit policy.`,
        endpointIds: [ep.id],
        projectIds: consumerIds,
        primaryTarget: { kind: "endpoint", id: ep.id },
      });
    }
  }

  const counts = {
    critical: findings.filter((f) => f.severity === "critical").length,
    warning: findings.filter((f) => f.severity === "warning").length,
    info: findings.filter((f) => f.severity === "info").length,
  };

  const penalty =
    counts.critical * SEVERITY_DEDUCTIONS.critical +
    counts.warning * SEVERITY_DEDUCTIONS.warning +
    counts.info * SEVERITY_DEDUCTIONS.info;
  const score = Math.max(0, Math.min(100, 100 - penalty));

  const order = { critical: 0, warning: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    score,
    grade: scoreToGrade(score),
    counts,
    findings,
  };
}

export function generateMigrationChecklistMarkdown(
  doc: ApiTreeDocument,
  endpointId: string
): string {
  const ep = doc.endpoints.find((e) => e.id === endpointId);
  if (!ep) return "";

  const svc = doc.services.find((s) => s.id === ep.serviceId);
  const impact = computeImpactAnalysis(doc, { kind: "endpoint", id: ep.id });
  const trace = computeCallChainTrace(doc, ep.id);

  const upstreamEps = impact.upstreamEndpointIds
    .map((id) => doc.endpoints.find((e) => e.id === id))
    .filter((x): x is ApiEndpoint => Boolean(x));
  const downstreamEps = impact.downstreamEndpointIds
    .map((id) => doc.endpoints.find((e) => e.id === id))
    .filter((x): x is ApiEndpoint => Boolean(x));
  const affectedProjects = impact.affectedProjectIds
    .map((id) => doc.projects.find((p) => p.id === id))
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  const lines: string[] = [
    `## Breaking-Change & Migration Checklist: \`${ep.method} ${ep.path}\``,
    "",
    `- **Service:** ${svc?.name ?? ep.serviceId} (\`${svc?.baseUrl ?? "/"}\`)`,
    `- **Name:** ${ep.name}`,
    `- **Status:** \`${ep.status}\` · **Auth:** \`${ep.auth}\` · **Sync Chain Latency:** ~${trace.totalSyncLatencyMs}ms`,
    ep.summary ? `- **Purpose:** ${ep.summary}` : "",
    "",
    `### Affected Projects (${affectedProjects.length})`,
    "",
  ];

  if (affectedProjects.length === 0) {
    lines.push("- No client projects directly or indirectly depend on this endpoint.");
  } else {
    for (const prj of affectedProjects) {
      const isDirect = prj.endpointIds.includes(ep.id);
      lines.push(
        `- [ ] **${prj.name}** (\`${prj.type}\` · \`${prj.environment}\`) — ${
          isDirect ? "direct consumer" : "indirect via upstream caller"
        }`
      );
    }
  }

  lines.push("", `### Upstream Callers (${upstreamEps.length})`, "");
  if (upstreamEps.length === 0) {
    lines.push("- None.");
  } else {
    for (const u of upstreamEps) {
      lines.push(`- [ ] Update \`${u.method} ${u.path}\` (${u.name})`);
    }
  }

  lines.push("", `### Downstream Dependencies (${downstreamEps.length})`, "");
  if (downstreamEps.length === 0) {
    lines.push("- None.");
  } else {
    for (const d of downstreamEps) {
      lines.push(
        `- [ ] Verify contract with \`${d.method} ${d.path}\` (${d.name}${
          d.avgLatencyMs ? ` · ${d.avgLatencyMs}ms` : ""
        })`
      );
    }
  }

  lines.push(
    "",
    "### Rollout Steps",
    "",
    "- [ ] Publish deprecation notice & sunset date in API docs / changelog",
    "- [ ] Add telemetry/warnings for remaining legacy traffic",
    "- [ ] Confirm zero active calls from all affected projects before removal",
    "- [ ] Remove endpoint from OpenAPI spec and update ArboRoute topology"
  );

  return lines.filter((l, i) => !(l === "" && lines[i - 1] === "")).join("\n");
}

export interface ApiCoverageMetrics {
  totalEndpoints: number;
  linkedEndpoints: number;
  documentedEndpoints: number;
  projectCoveragePct: number;
  docsCompletenessPct: number;
  methodCounts: Record<string, number>;
  authCounts: Record<string, number>;
}

export function computeApiCoverageMetrics(
  doc: ApiTreeDocument
): ApiCoverageMetrics {
  const totalEndpoints = doc.endpoints.length;
  const linkedSet = new Set<string>();
  for (const prj of doc.projects) {
    for (const eid of prj.endpointIds) linkedSet.add(eid);
  }

  let linkedEndpoints = 0;
  let documentedEndpoints = 0;
  const methodCounts: Record<string, number> = {};
  const authCounts: Record<string, number> = {};

  for (const ep of doc.endpoints) {
    if (linkedSet.has(ep.id)) linkedEndpoints += 1;
    const hasSummary = Boolean(ep.summary?.trim());
    const hasMeta = Boolean(
      ep.rateLimit?.trim() ||
        ep.requestExample?.trim() ||
        ep.responseExample?.trim()
    );
    if (hasSummary && hasMeta) documentedEndpoints += 1;

    methodCounts[ep.method] = (methodCounts[ep.method] ?? 0) + 1;
    authCounts[ep.auth] = (authCounts[ep.auth] ?? 0) + 1;
  }

  return {
    totalEndpoints,
    linkedEndpoints,
    documentedEndpoints,
    projectCoveragePct:
      totalEndpoints > 0
        ? Math.round((linkedEndpoints / totalEndpoints) * 100)
        : 0,
    docsCompletenessPct:
      totalEndpoints > 0
        ? Math.round((documentedEndpoints / totalEndpoints) * 100)
        : 0,
    methodCounts,
    authCounts,
  };
}

export function exportAuditReportToMarkdown(
  doc: ApiTreeDocument,
  report: ArchitectureAuditReport
): string {
  const coverage = computeApiCoverageMetrics(doc);
  const lines: string[] = [
    `# Architecture Health Audit — ${doc.name}`,
    "",
    `- **Score:** \`${report.score}/100\` (**Grade ${report.grade}**)`,
    `- **Findings:** ${report.counts.critical} critical · ${report.counts.warning} warning · ${report.counts.info} info`,
    `- **Project Coverage:** ${coverage.projectCoveragePct}% (${coverage.linkedEndpoints}/${coverage.totalEndpoints})`,
    `- **Documentation Completeness:** ${coverage.docsCompletenessPct}% (${coverage.documentedEndpoints}/${coverage.totalEndpoints})`,
    `- **Version:** \`${doc.version}\` · **Updated:** \`${doc.updatedAt}\``,
    "",
  ];

  if (report.findings.length === 0) {
    lines.push("All architecture governance checks passed with no findings.");
    return lines.join("\n");
  }

  const groups: Array<[string, AuditFinding[]]> = [
    ["## Critical Findings", report.findings.filter((f) => f.severity === "critical")],
    ["## Warnings", report.findings.filter((f) => f.severity === "warning")],
    ["## Info", report.findings.filter((f) => f.severity === "info")],
  ];

  for (const [heading, list] of groups) {
    if (list.length === 0) continue;
    lines.push(heading, "");
    for (const f of list) {
      lines.push(`- **[${f.category}]** ${f.title}`);
      lines.push(`  - ${f.description}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}
