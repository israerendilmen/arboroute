import type {
  ApiEndpoint,
  ApiTreeDiffReport,
  ApiTreeDocument,
  DiffSeverity,
  EndpointDiffItem,
  EndpointFieldChange,
} from "../types/apitree.ts";

function endpointKey(ep: ApiEndpoint): string {
  const trimmed = ep.path.trim().replace(/\/+$/, "");
  return `${ep.method} ${trimmed || "/"}`;
}

export function compareApiTrees(
  baseline: ApiTreeDocument,
  current: ApiTreeDocument
): ApiTreeDiffReport {
  const baseByKey = new Map<string, ApiEndpoint>();
  for (const ep of baseline.endpoints) {
    baseByKey.set(endpointKey(ep), ep);
  }
  const currByKey = new Map<string, ApiEndpoint>();
  for (const ep of current.endpoints) {
    currByKey.set(endpointKey(ep), ep);
  }

  const baseProjectsByEp = new Map<string, string[]>();
  for (const prj of baseline.projects) {
    for (const eid of prj.endpointIds) {
      if (!baseProjectsByEp.has(eid)) baseProjectsByEp.set(eid, []);
      baseProjectsByEp.get(eid)!.push(prj.name);
    }
  }

  const baseIncoming = new Map<string, number>();
  for (const edge of baseline.edges) {
    baseIncoming.set(
      edge.toEndpointId,
      (baseIncoming.get(edge.toEndpointId) ?? 0) + 1
    );
  }

  const currProjectsByEp = new Map<string, string[]>();
  for (const prj of current.projects) {
    for (const eid of prj.endpointIds) {
      if (!currProjectsByEp.has(eid)) currProjectsByEp.set(eid, []);
      currProjectsByEp.get(eid)!.push(prj.name);
    }
  }

  const items: EndpointDiffItem[] = [];

  // Removed & Modified
  for (const [key, baseEp] of baseByKey.entries()) {
    const currEp = currByKey.get(key);
    const impactedBase = baseProjectsByEp.get(baseEp.id) ?? [];
    if (!currEp) {
      const hasCallers = (baseIncoming.get(baseEp.id) ?? 0) > 0;
      const severity: DiffSeverity =
        impactedBase.length > 0 || hasCallers ? "breaking" : "warning";
      items.push({
        key,
        kind: "removed",
        severity,
        method: baseEp.method,
        path: baseEp.path,
        name: baseEp.name,
        baselineEndpointId: baseEp.id,
        impactedProjectNames: impactedBase,
        changes: [],
      });
      continue;
    }

    const changes: EndpointFieldChange[] = [];

    if (baseEp.status !== currEp.status) {
      const severity: DiffSeverity =
        currEp.status === "deprecated" || currEp.status === "planned"
          ? "warning"
          : "safe";
      changes.push({
        field: "status",
        from: baseEp.status,
        to: currEp.status,
        severity,
      });
    }

    if (baseEp.auth !== currEp.auth) {
      const tightened = baseEp.auth === "none" && currEp.auth !== "none";
      changes.push({
        field: "auth",
        from: baseEp.auth,
        to: currEp.auth,
        severity: tightened ? "breaking" : "warning",
      });
    }

    const baseLat = baseEp.avgLatencyMs ?? 0;
    const currLat = currEp.avgLatencyMs ?? 0;
    if (baseEp.avgLatencyMs !== undefined && currEp.avgLatencyMs !== undefined && baseLat !== currLat) {
      const delta = currLat - baseLat;
      changes.push({
        field: "latency",
        from: `${baseLat}ms`,
        to: `${currLat}ms`,
        severity: delta >= 100 ? "warning" : "safe",
      });
    }

    if ((baseEp.rateLimit ?? "") !== (currEp.rateLimit ?? "")) {
      changes.push({
        field: "rateLimit",
        from: baseEp.rateLimit || "none",
        to: currEp.rateLimit || "none",
        severity: "safe",
      });
    }

    if (baseEp.name !== currEp.name) {
      changes.push({
        field: "name",
        from: baseEp.name,
        to: currEp.name,
        severity: "safe",
      });
    }

    if (baseEp.summary !== currEp.summary) {
      changes.push({
        field: "summary",
        from: baseEp.summary || "—",
        to: currEp.summary || "—",
        severity: "safe",
      });
    }

    if (changes.length > 0) {
      const hasBreaking = changes.some((c) => c.severity === "breaking");
      const hasWarning = changes.some((c) => c.severity === "warning");
      const severity: DiffSeverity = hasBreaking
        ? "breaking"
        : hasWarning
          ? "warning"
          : "safe";
      items.push({
        key,
        kind: "modified",
        severity,
        method: currEp.method,
        path: currEp.path,
        name: currEp.name,
        baselineEndpointId: baseEp.id,
        currentEndpointId: currEp.id,
        impactedProjectNames: currProjectsByEp.get(currEp.id) ?? impactedBase,
        changes,
      });
    }
  }

  // Added
  for (const [key, currEp] of currByKey.entries()) {
    if (baseByKey.has(key)) continue;
    items.push({
      key,
      kind: "added",
      severity: "safe",
      method: currEp.method,
      path: currEp.path,
      name: currEp.name,
      currentEndpointId: currEp.id,
      impactedProjectNames: currProjectsByEp.get(currEp.id) ?? [],
      changes: [],
    });
  }

  // Sort: breaking -> warning -> safe, then removed -> modified -> added
  const sevOrder: Record<DiffSeverity, number> = {
    breaking: 0,
    warning: 1,
    safe: 2,
  };
  const kindOrder = { removed: 0, modified: 1, added: 2 };
  items.sort(
    (a, b) =>
      sevOrder[a.severity] - sevOrder[b.severity] ||
      kindOrder[a.kind] - kindOrder[b.kind] ||
      a.path.localeCompare(b.path)
  );

  // Edge deltas (by resolved endpoint key pair + relation)
  const baseEpKeyById = new Map(baseline.endpoints.map((e) => [e.id, endpointKey(e)]));
  const currEpKeyById = new Map(current.endpoints.map((e) => [e.id, endpointKey(e)]));

  const baseEdgeSet = new Set(
    baseline.edges
      .map((ed) => {
        const f = baseEpKeyById.get(ed.fromEndpointId);
        const t = baseEpKeyById.get(ed.toEndpointId);
        return f && t ? `${f}->${ed.relation}->${t}` : null;
      })
      .filter((x): x is string => Boolean(x))
  );
  const currEdgeSet = new Set(
    current.edges
      .map((ed) => {
        const f = currEpKeyById.get(ed.fromEndpointId);
        const t = currEpKeyById.get(ed.toEndpointId);
        return f && t ? `${f}->${ed.relation}->${t}` : null;
      })
      .filter((x): x is string => Boolean(x))
  );

  let addedEdgesCount = 0;
  for (const k of currEdgeSet) if (!baseEdgeSet.has(k)) addedEdgesCount += 1;
  let removedEdgesCount = 0;
  for (const k of baseEdgeSet) if (!currEdgeSet.has(k)) removedEdgesCount += 1;

  // Project deltas
  const basePrjNames = new Set(baseline.projects.map((p) => p.name.toLowerCase()));
  const currPrjNames = new Set(current.projects.map((p) => p.name.toLowerCase()));
  let addedProjectsCount = 0;
  for (const n of currPrjNames) if (!basePrjNames.has(n)) addedProjectsCount += 1;
  let removedProjectsCount = 0;
  for (const n of basePrjNames) if (!currPrjNames.has(n)) removedProjectsCount += 1;

  const breakingCount = items.filter((i) => i.severity === "breaking").length;
  const warningCount = items.filter((i) => i.severity === "warning").length;
  const safeCount = items.filter((i) => i.severity === "safe").length;

  return {
    baselineName: baseline.name,
    currentName: current.name,
    breakingCount,
    warningCount,
    safeCount,
    addedCount: items.filter((i) => i.kind === "added").length,
    removedCount: items.filter((i) => i.kind === "removed").length,
    modifiedCount: items.filter((i) => i.kind === "modified").length,
    addedEdgesCount,
    removedEdgesCount,
    addedProjectsCount,
    removedProjectsCount,
    totalChanges: items.length,
    items,
  };
}

export function exportDiffToMarkdown(report: ApiTreeDiffReport): string {
  const lines: string[] = [
    `## API Topology Diff Report`,
    "",
    `- **Baseline:** ${report.baselineName}`,
    `- **Current:** ${report.currentName}`,
    `- **Summary:** ${report.breakingCount} breaking · ${report.warningCount} warning · ${report.addedCount} added · ${report.modifiedCount} modified · ${report.removedCount} removed`,
    `- **Links:** +${report.addedEdgesCount} / -${report.removedEdgesCount} · **Projects:** +${report.addedProjectsCount} / -${report.removedProjectsCount}`,
    "",
  ];

  if (report.items.length === 0) {
    lines.push("No endpoint differences detected.");
    return lines.join("\n");
  }

  const sections: Array<[string, EndpointDiffItem[]]> = [
    ["### Breaking Changes", report.items.filter((i) => i.severity === "breaking")],
    ["### Warnings", report.items.filter((i) => i.severity === "warning")],
    ["### Additions & Safe Changes", report.items.filter((i) => i.severity === "safe")],
  ];

  for (const [heading, list] of sections) {
    if (list.length === 0) continue;
    lines.push(heading, "");
    for (const item of list) {
      const impacted =
        item.impactedProjectNames.length > 0
          ? ` — impacted: ${item.impactedProjectNames.join(", ")}`
          : "";
      if (item.kind === "added") {
        lines.push(`- [ADDED] \`${item.method} ${item.path}\` (${item.name})${impacted}`);
      } else if (item.kind === "removed") {
        lines.push(`- [REMOVED] \`${item.method} ${item.path}\` (${item.name})${impacted}`);
      } else {
        const details = item.changes
          .map((c) => `${c.field}: \`${c.from}\` -> \`${c.to}\``)
          .join(", ");
        lines.push(`- [MODIFIED] \`${item.method} ${item.path}\` (${details})${impacted}`);
      }
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}
