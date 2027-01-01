import type {
  ApiEndpoint,
  ApiService,
  ApiTreeDocument,
  AuthType,
} from "../types/apitree.ts";

export type SnippetFormat = "curl" | "fetch" | "axios" | "python" | "go";

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH"]);

function stripControlChars(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}

export function escapeShellSingleQuoted(value: string): string {
  return stripControlChars(value).replace(/'/g, "'\\''");
}

function escapeJsString(value: string): string {
  return stripControlChars(value)
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"');
}

function buildFullUrl(
  endpoint: ApiEndpoint,
  service?: ApiService
): string {
  const base = (service?.baseUrl || "https://api.example.com").replace(/\/+$/, "");
  const path = endpoint.path.startsWith("/") ? endpoint.path : `/${endpoint.path}`;
  return stripControlChars(`${base}${path}`);
}

function authHeaderFor(auth: AuthType): [string, string] | null {
  switch (auth) {
    case "bearer":
    case "oauth2":
      return ["Authorization", "Bearer <TOKEN>"];
    case "api-key":
      return ["X-API-Key", "<API_KEY>"];
    case "webhook-sig":
      return ["X-Webhook-Signature", "<HMAC_SIGNATURE>"];
    case "internal":
      return ["X-Internal-Service", "<SERVICE_TOKEN>"];
    default:
      return null;
  }
}

export function generateEndpointSnippet(
  endpoint: ApiEndpoint,
  service: ApiService | undefined,
  format: SnippetFormat
): string {
  const fullUrl = buildFullUrl(endpoint, service);
  const method = endpoint.method === "WEBHOOK" ? "POST" : endpoint.method;
  const authHeader = authHeaderFor(endpoint.auth);
  const hasBody =
    WRITE_METHODS.has(method) && Boolean(endpoint.requestExample?.trim());
  const rawBody = endpoint.requestExample?.trim() ?? "";

  if (endpoint.method === "WS") {
    const wsUrl = fullUrl.replace(/^http/i, "ws");
    if (format === "python") {
      return `# pip install websockets\nimport asyncio, websockets\n\nasync def connect():\n    async with websockets.connect("${escapeJsString(wsUrl)}") as ws:\n        print(await ws.recv())\n\nasyncio.run(connect())`;
    }
    if (format === "go") {
      return `// go get github.com/gorilla/websocket\npackage main\n\nimport (\n\t"log"\n\t"github.com/gorilla/websocket"\n)\n\nfunc main() {\n\tconn, _, err := websocket.DefaultDialer.Dial("${escapeJsString(wsUrl)}", nil)\n\tif err != nil {\n\t\tlog.Fatal(err)\n\t}\n\tdefer conn.Close()\n\t_, msg, err := conn.ReadMessage()\n\tif err != nil {\n\t\tlog.Fatal(err)\n\t}\n\tlog.Printf("event: %s", msg)\n}`;
    }
    return `const ws = new WebSocket("${escapeJsString(wsUrl)}");\nws.onmessage = (event) => {\n  console.log("event:", JSON.parse(event.data));\n};`;
  }

  if (format === "curl") {
    const lines: string[] = [
      `curl -X ${method} '${escapeShellSingleQuoted(fullUrl)}'`,
    ];
    if (authHeader) {
      lines.push(
        `  -H '${escapeShellSingleQuoted(`${authHeader[0]}: ${authHeader[1]}`)}'`
      );
    }
    if (hasBody) {
      lines.push(`  -H 'Content-Type: application/json'`);
      lines.push(`  -d '${escapeShellSingleQuoted(rawBody)}'`);
    }
    return lines.join(" \\\n");
  }

  if (format === "fetch") {
    const headers: string[] = [];
    if (authHeader) {
      headers.push(`    "${authHeader[0]}": "${escapeJsString(authHeader[1])}",`);
    }
    if (hasBody) {
      headers.push(`    "Content-Type": "application/json",`);
    }
    const parts = [
      `const response = await fetch("${escapeJsString(fullUrl)}", {`,
      `  method: "${method}",`,
    ];
    if (headers.length > 0) {
      parts.push(`  headers: {`, ...headers, `  },`);
    }
    if (hasBody) {
      parts.push(`  body: JSON.stringify(${indentJson(rawBody, 2)}),`);
    }
    parts.push(`});`, ``, `if (!response.ok) throw new Error(\`HTTP \${response.status}\`);`, `const data = await response.json();`);
    return parts.join("\n");
  }

  if (format === "axios") {
    const headers: string[] = [];
    if (authHeader) {
      headers.push(`    "${authHeader[0]}": "${escapeJsString(authHeader[1])}",`);
    }
    const parts = [
      `import axios from "axios";`,
      ``,
      `const { data } = await axios.request({`,
      `  method: "${method}",`,
      `  url: "${escapeJsString(fullUrl)}",`,
    ];
    if (headers.length > 0) {
      parts.push(`  headers: {`, ...headers, `  },`);
    }
    if (hasBody) {
      parts.push(`  data: ${indentJson(rawBody, 2)},`);
    }
    parts.push(`});`);
    return parts.join("\n");
  }

  if (format === "go") {
    const goLines: string[] = [
      `package main`,
      ``,
      `import (`,
      ...(hasBody ? [`\t"bytes"`] : []),
      `\t"fmt"`,
      `\t"io"`,
      `\t"net/http"`,
      `)`,
      ``,
      `func main() {`,
      hasBody
        ? `\tpayload := bytes.NewBufferString(${JSON.stringify(stripControlChars(rawBody))})`
        : ``,
      hasBody
        ? `\treq, err := http.NewRequest("${method}", "${escapeJsString(fullUrl)}", payload)`
        : `\treq, err := http.NewRequest("${method}", "${escapeJsString(fullUrl)}", nil)`,
      `\tif err != nil {`,
      `\t\tpanic(err)`,
      `\t}`,
      ...(authHeader
        ? [
            `\treq.Header.Set("${escapeJsString(authHeader[0])}", "${escapeJsString(authHeader[1])}")`,
          ]
        : []),
      ...(hasBody ? [`\treq.Header.Set("Content-Type", "application/json")`] : []),
      `\tresp, err := http.DefaultClient.Do(req)`,
      `\tif err != nil {`,
      `\t\tpanic(err)`,
      `\t}`,
      `\tdefer resp.Body.Close()`,
      `\tbody, _ := io.ReadAll(resp.Body)`,
      `\tfmt.Println(resp.Status, string(body))`,
      `}`,
    ];
    return goLines.filter((line, idx) => !(line === "" && idx > 0 && !hasBody && idx === 10)).join("\n");
  }

  // Python requests
  const pyHeaders: string[] = [];
  if (authHeader) {
    pyHeaders.push(`    "${authHeader[0]}": "${escapeJsString(authHeader[1])}",`);
  }
  const pyParts = [`import requests`, ``, `response = requests.request(`, `    "${method}",`, `    "${escapeJsString(fullUrl)}",`];
  if (pyHeaders.length > 0) {
    pyParts.push(`    headers={`, ...pyHeaders, `    },`);
  }
  if (hasBody) {
    pyParts.push(`    json=${formatPythonJson(rawBody, 4)},`);
  }
  pyParts.push(`    timeout=15,`, `)`, `response.raise_for_status()`, `data = response.json()`);
  return pyParts.join("\n");
}

function toPythonLiteral(value: unknown, depth: number, baseIndent: number): string {
  if (value === null || value === undefined) return "None";
  if (typeof value === "boolean") return value ? "True" : "False";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "None";
  if (typeof value === "string") return JSON.stringify(value);
  const pad = " ".repeat(baseIndent + (depth + 1) * 2);
  const closePad = " ".repeat(baseIndent + depth * 2);
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]";
    const items = value.map((v) => `${pad}${toPythonLiteral(v, depth + 1, baseIndent)}`);
    return `[\n${items.join(",\n")},\n${closePad}]`;
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "{}";
    const pairs = entries.map(
      ([k, v]) => `${pad}${JSON.stringify(k)}: ${toPythonLiteral(v, depth + 1, baseIndent)}`
    );
    return `{\n${pairs.join(",\n")},\n${closePad}}`;
  }
  return "None";
}

function formatPythonJson(raw: string, baseIndent: number): string {
  try {
    return toPythonLiteral(JSON.parse(raw), 0, baseIndent);
  } catch {
    return JSON.stringify(raw);
  }
}

function indentJson(raw: string, spaces: number): string {
  try {
    const pretty = JSON.stringify(JSON.parse(raw), null, 2);
    const pad = " ".repeat(spaces);
    return pretty
      .split("\n")
      .map((line, idx) => (idx === 0 ? line : `${pad}${line}`))
      .join("\n");
  } catch {
    return JSON.stringify(raw);
  }
}

export function generateTypeScriptTypes(doc: ApiTreeDocument): string {
  const quote = (v: string) => JSON.stringify(stripControlChars(v));
  const serviceUnion =
    doc.services.length > 0
      ? doc.services.map((s) => quote(s.id)).join(" | ")
      : "never";
  const projectUnion =
    doc.projects.length > 0
      ? doc.projects.map((p) => quote(p.name)).join(" | ")
      : "never";
  const methodUnion = Array.from(
    new Set(doc.endpoints.map((e) => e.method))
  )
    .map((m) => quote(m))
    .join(" | ") || "never";

  const lines: string[] = [
    `// Generated by ArboRoute for "${stripControlChars(doc.name)}" (v${stripControlChars(doc.version)})`,
    `// Updated: ${stripControlChars(doc.updatedAt)}`,
    ``,
    `export type ApiServiceId = ${serviceUnion};`,
    `export type ConnectedProjectName = ${projectUnion};`,
    `export type ApiMethod = ${methodUnion};`,
    ``,
    `export interface ApiEndpointMetadata {`,
    `  id: string;`,
    `  serviceId: ApiServiceId;`,
    `  method: ApiMethod;`,
    `  path: string;`,
    `  name: string;`,
    `  status: "active" | "beta" | "deprecated" | "planned";`,
    `  auth: "none" | "bearer" | "api-key" | "oauth2" | "webhook-sig" | "internal";`,
    `  projects: ConnectedProjectName[];`,
    `}`,
    ``,
    `export interface ApiRouteCatalog {`,
  ];

  const projectsByEp = new Map<string, string[]>();
  for (const prj of doc.projects) {
    for (const eid of prj.endpointIds) {
      if (!projectsByEp.has(eid)) projectsByEp.set(eid, []);
      projectsByEp.get(eid)!.push(prj.name);
    }
  }

  for (const ep of doc.endpoints) {
    const key = quote(`${ep.method} ${ep.path}`);
    const prjs = (projectsByEp.get(ep.id) ?? []).map((n) => quote(n)).join(", ");
    lines.push(
      `  ${key}: {`,
      `    id: ${quote(ep.id)};`,
      `    serviceId: ${quote(ep.serviceId)};`,
      `    method: ${quote(ep.method)};`,
      `    path: ${quote(ep.path)};`,
      `    status: ${quote(ep.status)};`,
      `    auth: ${quote(ep.auth)};`,
      `    projects: [${prjs}];`,
      `  };`
    );
  }

  lines.push(`}`, ``, `export type ApiRouteKey = keyof ApiRouteCatalog;`);
  return lines.join("\n");
}
