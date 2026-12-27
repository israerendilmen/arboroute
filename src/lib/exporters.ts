import { exportApiTreeToMermaid } from "./graph.ts";
import type { ApiTreeDocument, AuthType } from "../types/apitree.ts";

const STANDARD_METHODS = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);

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
      ? { "x-apitree-realtime-endpoints": realtimeExtensions }
      : {}),
  };

  return JSON.stringify(spec, null, 2);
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
