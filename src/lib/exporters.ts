import YAML from "yaml";
import { computeTreeLayout, exportApiTreeToMermaid } from "./graph.ts";
import { escapeXml, sanitizeHexColor } from "./security.ts";
import type { ApiTreeDocument, AuthType, HttpMethod } from "../types/apitree.ts";

const STANDARD_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

const SVG_METHOD_COLORS: Record<HttpMethod, { bg: string; fg: string }> = {
  GET: { bg: "#0284c7", fg: "#e0f2fe" },
  POST: { bg: "#059669", fg: "#d1fae5" },
  PUT: { bg: "#d97706", fg: "#fef3c7" },
  PATCH: { bg: "#7c3aed", fg: "#ede9fe" },
  DELETE: { bg: "#e11d48", fg: "#ffe4e6" },
  WS: { bg: "#0891b2", fg: "#cffafe" },
  WEBHOOK: { bg: "#ea580c", fg: "#ffedd5" },
};

function authToSecurityName(auth: AuthType): string | null {
  switch (auth) {
    case "bearer":
      return "bearerAuth";
    case "api-key":
      return "apiKeyAuth";
    case "oauth2":
      return "oauth2Auth";
    default:
      return null;
  }
}

export function exportApiTreeToSvg(
  doc: ApiTreeDocument,
  theme: "dark" | "light" = "dark"
): string {
  const layout = computeTreeLayout(doc);
  const w = Math.ceil(layout.width);
  const h = Math.ceil(layout.height);
  const isDark = theme === "dark";

  const bg = isDark ? "#070b14" : "#f8fafc";
  const dot = isDark ? "#1e293b" : "#cbd5e1";
  const cardBg = isDark ? "#0f172a" : "#ffffff";
  const cardBorder = isDark ? "#1e293b" : "#cbd5e1";
  const textPrimary = isDark ? "#f8fafc" : "#0f172a";
  const textMuted = isDark ? "#94a3b8" : "#475569";
  const headerText = isDark ? "#64748b" : "#64748b";

  const lines: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${escapeXml(doc.name)}">`,
    `  <defs>`,
    `    <pattern id="dotgrid" width="22" height="22" patternUnits="userSpaceOnUse">`,
    `      <circle cx="1.5" cy="1.5" r="1" fill="${dot}" opacity="0.65" />`,
    `    </pattern>`,
  ];

  for (const hex of ["#38bdf8", "#f59e0b", "#a78bfa", "#10b981", "#f43f5e"]) {
    lines.push(
      `    <marker id="arr-${hex.slice(1)}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse">`,
      `      <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill="${hex}" />`,
      `    </marker>`
    );
  }

  lines.push(
    `  </defs>`,
    `  <rect width="${w}" height="${h}" fill="${bg}" />`,
    `  <rect width="${w}" height="${h}" fill="url(#dotgrid)" />`,
    `  <g font-family="ui-sans-serif, system-ui, -apple-system, sans-serif">`,
    `    <text x="${layout.columnHeaders.servicesX}" y="42" font-size="11" font-weight="700" fill="${headerText}" letter-spacing="1.2">API SERVICES</text>`,
    `    <text x="${layout.columnHeaders.endpointsX}" y="42" font-size="11" font-weight="700" fill="${headerText}" letter-spacing="1.2">ENDPOINT BRANCHES</text>`,
    `    <text x="${layout.columnHeaders.projectsX}" y="42" font-size="11" font-weight="700" fill="${headerText}" letter-spacing="1.2">CONNECTED PROJECTS</text>`
  );

  // Service stems & parent branches
  for (const c of layout.serviceCurves) {
    lines.push(
      `    <path d="${escapeXml(c.path)}" fill="none" stroke="${sanitizeHexColor(c.color)}" stroke-width="1.75" stroke-opacity="0.48" />`
    );
  }
  for (const c of layout.parentCurves) {
    lines.push(
      `    <path d="${escapeXml(c.path)}" fill="none" stroke="${sanitizeHexColor(c.color)}" stroke-width="1.6" stroke-opacity="0.6" />`
    );
  }
  for (const c of layout.projectCurves) {
    lines.push(
      `    <path d="${escapeXml(c.path)}" fill="none" stroke="${sanitizeHexColor(c.color)}" stroke-width="1.25" stroke-opacity="0.28" />`
    );
  }
  for (const c of layout.edgeCurves) {
    const col = sanitizeHexColor(c.color);
    const dash = c.async ? ' stroke-dasharray="5 5"' : "";
    lines.push(
      `    <path d="${escapeXml(c.path)}" fill="none" stroke="${col}" stroke-width="1.9"${dash} marker-end="url(#arr-${col.slice(1)})" />`
    );
    if (c.label && c.labelX !== undefined && c.labelY !== undefined) {
      const lx = Math.round(c.labelX);
      const ly = Math.round(c.labelY);
      const lbl = escapeXml(c.label.slice(0, 22));
      const pillW = Math.max(46, lbl.length * 6.5 + 14);
      lines.push(
        `    <rect x="${lx - pillW / 2}" y="${ly - 9}" width="${pillW}" height="18" rx="9" fill="${cardBg}" stroke="${col}" stroke-opacity="0.55" />`,
        `    <text x="${lx}" y="${ly + 3.5}" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="10" fill="${textPrimary}">${lbl}</text>`
      );
    }
  }

  // Service cards
  for (const node of layout.serviceNodes) {
    const s = node.data;
    const col = sanitizeHexColor(s.color);
    lines.push(
      `    <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="14" fill="${cardBg}" stroke="${cardBorder}" />`,
      `    <rect x="${node.x}" y="${node.y}" width="6" height="${node.height}" rx="3" fill="${col}" />`,
      `    <text x="${node.x + 18}" y="${node.y + 32}" font-size="14" font-weight="700" fill="${textPrimary}">${escapeXml(s.name.slice(0, 26))}</text>`,
      `    <text x="${node.x + 18}" y="${node.y + 52}" font-family="ui-monospace, Menlo, monospace" font-size="10" fill="${textMuted}">${escapeXml(s.baseUrl.slice(0, 34))}</text>`,
      `    <text x="${node.x + 18}" y="${node.y + 78}" font-size="11" fill="${textMuted}">${escapeXml(s.description.slice(0, 34))}</text>`
    );
  }

  // Endpoint cards
  for (const node of layout.endpointNodes) {
    const ep = node.data;
    const badge = SVG_METHOD_COLORS[ep.method] ?? SVG_METHOD_COLORS.GET;
    const methodText = ep.method === "WEBHOOK" ? "HOOK" : ep.method;
    const badgeW = Math.max(40, methodText.length * 7 + 12);
    const borderCol = ep.status === "deprecated" ? "#f43f5e" : cardBorder;
    lines.push(
      `    <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="11" fill="${cardBg}" stroke="${borderCol}" />`,
      `    <rect x="${node.x + 12}" y="${node.y + 13}" width="${badgeW}" height="18" rx="4" fill="${badge.bg}" fill-opacity="0.22" stroke="${badge.bg}" stroke-opacity="0.5" />`,
      `    <text x="${node.x + 12 + badgeW / 2}" y="${node.y + 25.5}" text-anchor="middle" font-family="ui-monospace, Menlo, monospace" font-size="10" font-weight="700" fill="${isDark ? badge.fg : badge.bg}">${escapeXml(methodText)}</text>`,
      `    <text x="${node.x + 18 + badgeW}" y="${node.y + 26}" font-family="ui-monospace, Menlo, monospace" font-size="12" font-weight="600" fill="${textPrimary}">${escapeXml(ep.path.slice(0, 28))}</text>`,
      `    <text x="${node.x + 12}" y="${node.y + 52}" font-size="11" fill="${textMuted}">${escapeXml(ep.name.slice(0, 40))}</text>`
    );
  }

  // Project cards
  for (const node of layout.projectNodes) {
    const p = node.data;
    const col = sanitizeHexColor(p.color, "#38bdf8");
    lines.push(
      `    <rect x="${node.x}" y="${node.y}" width="${node.width}" height="${node.height}" rx="14" fill="${cardBg}" stroke="${cardBorder}" />`,
      `    <circle cx="${node.x + 22}" cy="${node.y + 30}" r="6" fill="${col}" />`,
      `    <text x="${node.x + 36}" y="${node.y + 34}" font-size="13.5" font-weight="700" fill="${textPrimary}">${escapeXml(p.name.slice(0, 22))}</text>`,
      `    <text x="${node.x + 16}" y="${node.y + 56}" font-size="10.5" fill="${textMuted}">${escapeXml(`${p.type} · ${p.environment}`)}</text>`,
      `    <text x="${node.x + 16}" y="${node.y + 76}" font-family="ui-monospace, Menlo, monospace" font-size="10" fill="${col}">${p.endpointIds.length} endpoints</text>`
    );
  }

  lines.push(`  </g>`, `</svg>`);
  return lines.join("\n");
}

export function exportApiTreeToOpenApi(doc: ApiTreeDocument): string {
  const paths: Record<string, Record<string, unknown>> = {};
  const realtimeExtensions: Array<{
    method: string;
    path: string;
    name: string;
    service: string;
    summary: string;
  }> = [];

  const serviceById = new Map(doc.services.map((s) => [s.id, s]));
  const primaryServer = doc.services[0]?.baseUrl || "https://api.example.com/v1";

  const usedSecurity = new Set<string>();

  for (const ep of doc.endpoints) {
    const svc = serviceById.get(ep.serviceId);
    const secName = authToSecurityName(ep.auth);
    if (secName) usedSecurity.add(secName);

    if (!STANDARD_METHODS.has(ep.method)) {
      realtimeExtensions.push({
        method: ep.method,
        path: ep.path,
        name: ep.name,
        service: svc?.name ?? ep.serviceId,
        summary: ep.summary,
      });
      continue;
    }

    if (!paths[ep.path]) paths[ep.path] = {};
    const lowerMethod = ep.method.toLowerCase();

    const operation: Record<string, unknown> = {
      operationId: ep.id.replace(/[^a-zA-Z0-9_]/g, "_"),
      summary: ep.name,
      description: ep.summary || undefined,
      tags: svc ? [svc.name] : ep.tags,
      deprecated: ep.status === "deprecated" ? true : undefined,
      security: secName ? [{ [secName]: [] }] : [],
      responses: {
        "200": {
          description: "Successful response",
          ...(ep.responseExample
            ? {
                content: {
                  "application/json": {
                    example: tryParseJson(ep.responseExample),
                  },
                },
              }
            : {}),
        },
      },
    };

    if (
      ep.requestExample &&
      (ep.method === "POST" || ep.method === "PUT" || ep.method === "PATCH")
    ) {
      operation.requestBody = {
        required: true,
        content: {
          "application/json": {
            example: tryParseJson(ep.requestExample),
          },
        },
      };
    }

    paths[ep.path][lowerMethod] = operation;
  }

  const securitySchemes: Record<string, unknown> = {};
  if (usedSecurity.has("bearerAuth")) {
    securitySchemes.bearerAuth = {
      type: "http",
      scheme: "bearer",
      bearerFormat: "JWT",
    };
  }
  if (usedSecurity.has("apiKeyAuth")) {
    securitySchemes.apiKeyAuth = {
      type: "apiKey",
      in: "header",
      name: "X-API-Key",
    };
  }
  if (usedSecurity.has("oauth2Auth")) {
    securitySchemes.oauth2Auth = {
      type: "oauth2",
      flows: {
        clientCredentials: {
          tokenUrl: `${primaryServer.replace(/\/+$/, "")}/oauth/token`,
          scopes: {},
        },
      },
    };
  }

  const spec: Record<string, unknown> = {
    openapi: "3.1.0",
    info: {
      title: doc.name,
      version: doc.version,
      description: doc.description || undefined,
    },
    servers: [{ url: primaryServer }],
    tags: doc.services.map((s) => ({
      name: s.name,
      description: s.description || undefined,
    })),
    ...(Object.keys(securitySchemes).length > 0
      ? { components: { securitySchemes } }
      : {}),
    paths,
    ...(realtimeExtensions.length > 0
      ? { "x-arboroute-realtime-endpoints": realtimeExtensions }
      : {}),
  };

  return JSON.stringify(spec, null, 2);
}

export function exportApiTreeToOpenApiYaml(doc: ApiTreeDocument): string {
  const spec = JSON.parse(exportApiTreeToOpenApi(doc)) as Record<string, unknown>;
  return YAML.stringify(spec, { lineWidth: 100 });
}

function tryParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export function exportApiTreeToMarkdown(doc: ApiTreeDocument): string {
  const lines: string[] = [
    `# ${doc.name} — API Architecture Catalog`,
    "",
    `> Version \`${doc.version}\` · Updated \`${doc.updatedAt}\``,
    "",
  ];

  if (doc.description) {
    lines.push(doc.description, "");
  }

  lines.push(
    `- **Services:** ${doc.services.length}`,
    `- **Endpoints:** ${doc.endpoints.length}`,
    `- **Dependencies:** ${doc.edges.length}`,
    `- **Connected Projects:** ${doc.projects.length}`,
    "",
    "## Topology Diagram",
    "",
    "```mermaid",
    exportApiTreeToMermaid(doc),
    "```",
    "",
    "## Services",
    "",
    "| Service | Base URL | Owner | Description |",
    "| :--- | :--- | :--- | :--- |"
  );

  for (const s of doc.services) {
    lines.push(
      `| **${s.name}** | \`${s.baseUrl}\` | ${s.owner ?? "—"} | ${s.description || "—"} |`
    );
  }

  lines.push("", "## Endpoint Catalog");

  for (const s of doc.services) {
    const eps = doc.endpoints.filter((e) => e.serviceId === s.id);
    if (eps.length === 0) continue;
    lines.push(
      "",
      `### ${s.name}`,
      "",
      "| Method | Path | Name | Status | Auth | Latency |",
      "| :--- | :--- | :--- | :--- | :--- | :--- |"
    );
    for (const ep of eps) {
      lines.push(
        `| \`${ep.method}\` | \`${ep.path}\` | ${ep.name} | \`${ep.status}\` | \`${ep.auth}\` | ${
          ep.avgLatencyMs ? `${ep.avgLatencyMs}ms` : "—"
        } |`
      );
    }
  }

  if (doc.edges.length > 0) {
    const epById = new Map(doc.endpoints.map((e) => [e.id, e]));
    lines.push(
      "",
      "## Inter-Endpoint Dependencies",
      "",
      "| Source | Relation | Target | Async |",
      "| :--- | :--- | :--- | :--- |"
    );
    for (const edge of doc.edges) {
      const from = epById.get(edge.fromEndpointId);
      const to = epById.get(edge.toEndpointId);
      if (!from || !to) continue;
      lines.push(
        `| \`${from.method} ${from.path}\` | ${edge.label || edge.relation} | \`${to.method} ${to.path}\` | ${
          edge.async ? "Yes" : "No"
        } |`
      );
    }
  }

  if (doc.projects.length > 0) {
    lines.push(
      "",
      "## Connected Projects",
      "",
      "| Project | Type | Environment | Consumed Endpoints |",
      "| :--- | :--- | :--- | :--- |"
    );
    const epById = new Map(doc.endpoints.map((e) => [e.id, e]));
    for (const prj of doc.projects) {
      const paths = prj.endpointIds
        .map((id) => {
          const ep = epById.get(id);
          return ep ? `\`${ep.method} ${ep.path}\`` : null;
        })
        .filter(Boolean)
        .join(", ");
      lines.push(
        `| **${prj.name}** | \`${prj.type}\` | \`${prj.environment}\` | ${paths || "—"} |`
      );
    }
  }

  return lines.join("\n");
}

function escapeCsvCell(raw: string | number | undefined): string {
  const str = raw === undefined || raw === null ? "" : String(raw);
  // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR)
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function exportProjectMatrixToCsv(doc: ApiTreeDocument): string {
  const serviceNameById = new Map(doc.services.map((s) => [s.id, s.name]));
  const headers = [
    "Service",
    "Method",
    "Path",
    "Name",
    "Status",
    "Auth",
    "AvgLatencyMs",
    "Tags",
    ...doc.projects.map((p) => p.name),
  ];

  const rows: string[] = [headers.map((h) => escapeCsvCell(h)).join(",")];
  for (const ep of doc.endpoints) {
    const cells: Array<string | number | undefined> = [
      serviceNameById.get(ep.serviceId) ?? ep.serviceId,
      ep.method,
      ep.path,
      ep.name,
      ep.status,
      ep.auth,
      ep.avgLatencyMs ?? "",
      (ep.tags ?? []).join("; "),
      ...doc.projects.map((p) => (p.endpointIds.includes(ep.id) ? "YES" : "NO")),
    ];
    rows.push(cells.map((c) => escapeCsvCell(c)).join(","));
  }
  return rows.join("\n");
}
