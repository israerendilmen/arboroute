import YAML from "yaml";
import {
  PROJECT_COLORS,
  SERVICE_COLORS,
  type ApiEndpoint,
  type ApiService,
  type ApiTreeDocument,
  type AuthType,
  type HttpMethod,
} from "../types/apitree.ts";
import {
  DOCUMENT_LIMITS,
  createUniqueId,
  sanitizeBaseUrl,
  sanitizeText,
} from "./security.ts";

interface PostmanAuth {
  type?: string;
}

interface PostmanHeader {
  key?: string;
  value?: string;
}

interface PostmanUrl {
  raw?: string;
  protocol?: string;
  host?: string | string[];
  path?: string | string[];
}

interface PostmanRequest {
  method?: string;
  url?: string | PostmanUrl;
  header?: PostmanHeader[];
  auth?: PostmanAuth;
  body?: {
    mode?: string;
    raw?: string;
  };
  description?: string | { content?: string };
}

interface PostmanResponse {
  body?: string;
}

interface PostmanItem {
  name?: string;
  request?: PostmanRequest;
  response?: PostmanResponse[];
  item?: PostmanItem[];
  description?: string;
}

interface PostmanCollection {
  info?: {
    name?: string;
    description?: string | { content?: string };
    schema?: string;
  };
  item?: PostmanItem[];
  auth?: PostmanAuth;
}

const VALID_HTTP = new Set<HttpMethod>([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
]);

function makeSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}

function inferParentHierarchy(endpoints: ApiEndpoint[]) {
  for (const ep of endpoints) {
    const cleanPath = ep.path.replace(/\/+$/, "");
    let bestParent: ApiEndpoint | null = null;
    for (const cand of endpoints) {
      if (cand.id === ep.id || cand.serviceId !== ep.serviceId) continue;
      const candPath = cand.path.replace(/\/+$/, "");
      if (
        candPath.length > 0 &&
        cleanPath.startsWith(`${candPath}/`) &&
        (!bestParent || candPath.length > bestParent.path.length)
      ) {
        bestParent = cand;
      }
    }
    if (bestParent) {
      ep.parentId = bestParent.id;
    }
  }
}

function normalizePath(rawPath: string): string {
  let path = rawPath.split("?")[0].split("#")[0].trim();
  path = path.replace(/\{\{[^}]+\}\}/g, "");
  path = path.replace(/\/:([a-zA-Z0-9_]+)/g, "/{$1}");
  if (!path.startsWith("/")) path = `/${path}`;
  path = path.replace(/\/{2,}/g, "/");
  return sanitizeText(path, 512) || "/";
}

function extractPostmanUrl(url?: string | PostmanUrl): {
  baseUrl: string;
  path: string;
} {
  if (!url) return { baseUrl: "https://api.example.com", path: "/" };
  if (typeof url === "string") {
    const clean = url.replace(/^\{\{([^}]+)\}\}/, "https://api.example.com");
    try {
      const parsed = new URL(clean);
      return {
        baseUrl: sanitizeBaseUrl(`${parsed.protocol}//${parsed.host}`),
        path: normalizePath(parsed.pathname),
      };
    } catch {
      return { baseUrl: "https://api.example.com", path: normalizePath(url) };
    }
  }
  const hostStr = Array.isArray(url.host) ? url.host.join(".") : url.host ?? "";
  const protocol = url.protocol === "http" ? "http" : "https";
  const cleanHost = hostStr.replace(/\{\{[^}]+\}\}/g, "api.example.com");
  const baseUrl = cleanHost
    ? sanitizeBaseUrl(`${protocol}://${cleanHost}`)
    : "https://api.example.com";
  const rawPath = Array.isArray(url.path) ? `/${url.path.join("/")}` : url.path ?? "/";
  if (!url.path && url.raw) {
    return extractPostmanUrl(url.raw);
  }
  return { baseUrl, path: normalizePath(rawPath) };
}

function mapPostmanAuth(
  req: PostmanRequest,
  collectionAuth?: PostmanAuth
): AuthType {
  const type = (req.auth?.type ?? collectionAuth?.type ?? "").toLowerCase();
  if (type === "bearer") return "bearer";
  if (type === "apikey") return "api-key";
  if (type === "oauth2") return "oauth2";
  if (type === "noauth") return "none";

  const headers = req.header ?? [];
  for (const h of headers) {
    const k = (h.key ?? "").toLowerCase();
    const v = (h.value ?? "").toLowerCase();
    if (k === "authorization" && v.includes("bearer")) return "bearer";
    if (k.includes("api-key") || k === "x-api-key") return "api-key";
  }
  return "none";
}

function extractDescription(
  desc?: string | { content?: string }
): string {
  if (!desc) return "";
  if (typeof desc === "string") return sanitizeText(desc, 1000);
  return sanitizeText(desc.content, 1000);
}

/**
 * Parse JSON or YAML spec text into an unknown JS value.
 * Fast-paths JSON and falls back to YAML.parse (with safe schema defaults).
 */
export function parseStructuredSpecText(text: string): unknown {
  if (text.length > DOCUMENT_LIMITS.maxJsonLength) {
    throw new Error("Input exceeds the 2 MB maximum allowed size.");
  }
  const trimmed = text.trim();
  if (!trimmed) {
    throw new Error("Input is empty.");
  }
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return JSON.parse(trimmed);
  }
  const parsed = YAML.parse(trimmed, { maxAliasCount: 50 });
  if (parsed === null || typeof parsed !== "object") {
    throw new Error("Expected a valid JSON or YAML object.");
  }
  return parsed;
}

export function isPostmanCollection(input: unknown): boolean {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  if (!Array.isArray(obj.item)) return false;
  const info = obj.info as Record<string, unknown> | undefined;
  const schema = typeof info?.schema === "string" ? info.schema : "";
  return schema.includes("getpostman.com/json/collection") || Boolean(info?.name && obj.item);
}

export function parsePostmanToApiTree(input: unknown): ApiTreeDocument {
  if (!isPostmanCollection(input)) {
    throw new Error("Input is not a valid Postman Collection v2.0/v2.1 JSON.");
  }
  const col = input as PostmanCollection;
  const services: ApiService[] = [];
  const serviceMap = new Map<string, ApiService>();
  const endpoints: ApiEndpoint[] = [];
  const usedIds = new Set<string>();

  const getOrCreateService = (name: string, baseUrl: string, desc = ""): ApiService => {
    const safeName = sanitizeText(name, 120) || "General";
    const key = makeSlug(safeName);
    let svc = serviceMap.get(key);
    if (!svc) {
      svc = {
        id: `svc-${key}`,
        name: safeName,
        baseUrl: sanitizeBaseUrl(baseUrl),
        description: sanitizeText(desc, 400) || `Requests grouped under "${safeName}".`,
        color: SERVICE_COLORS[services.length % SERVICE_COLORS.length],
      };
      serviceMap.set(key, svc);
      services.push(svc);
    }
    return svc;
  };

  const walkItems = (items: PostmanItem[], folderName: string, folderDesc = "") => {
    for (const item of items) {
      if (Array.isArray(item.item) && item.item.length > 0) {
        walkItems(item.item, item.name?.trim() || folderName, item.description ?? folderDesc);
        continue;
      }
      if (!item.request) continue;
      const req = item.request;
      const rawMethod = (req.method ?? "GET").toUpperCase() as HttpMethod;
      const method: HttpMethod = VALID_HTTP.has(rawMethod) ? rawMethod : "GET";
      const { baseUrl, path } = extractPostmanUrl(req.url);
      const svc = getOrCreateService(folderName, baseUrl, folderDesc);
      const epId = createUniqueId(`ep-${makeSlug(`${method}-${path}`)}`, usedIds);

      endpoints.push({
        id: epId,
        serviceId: svc.id,
        parentId: null,
        method,
        path,
        name: sanitizeText(item.name, 160) || `${method} ${path}`,
        summary: extractDescription(req.description),
        status: "active",
        auth: mapPostmanAuth(req, col.auth),
        requestExample: sanitizeText(req.body?.raw, 8000) || undefined,
        responseExample: sanitizeText(item.response?.[0]?.body, 8000) || undefined,
      });
    }
  };

  const colName = sanitizeText(col.info?.name, 160) || "Postman Collection";
  walkItems(col.item ?? [], "General");
  inferParentHierarchy(endpoints);

  return {
    id: `postman-${makeSlug(colName)}`,
    name: colName,
    version: "1.0.0",
    description:
      extractDescription(col.info?.description) ||
      "Imported from Postman Collection.",
    updatedAt: new Date().toISOString().slice(0, 10),
    services,
    endpoints,
    edges: [],
    projects:
      endpoints.length > 0
        ? [
            {
              id: "prj-postman-client",
              name: "API Client",
              type: "web",
              environment: "production",
              description: "Default consumer linked to imported Postman requests.",
              color: PROJECT_COLORS[0],
              endpointIds: endpoints.slice(0, 15).map((e) => e.id),
            },
          ]
        : [],
  };
}

// --- cURL Importer ---

export function isCurlInput(text: string): boolean {
  return /(?:^|\n)\s*curl\s+/i.test(text);
}

function tokenizeShell(cmd: string): string[] {
  const normalized = cmd.replace(/\\\r?\n/g, " ");
  const tokens: string[] = [];
  let current = "";
  let quote: "'" | '"' | null = null;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (quote) {
      if (ch === quote) {
        quote = null;
      } else if (quote === '"' && ch === "\\" && i + 1 < normalized.length) {
        current += normalized[++i];
      } else {
        current += ch;
      }
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

export function parseCurlCommandsToApiTree(rawText: string): ApiTreeDocument {
  if (rawText.length > DOCUMENT_LIMITS.maxJsonLength) {
    throw new Error("Input exceeds the 2 MB maximum allowed size.");
  }
  if (!isCurlInput(rawText)) {
    throw new Error("No cURL command detected in input.");
  }

  const joined = rawText.replace(/\\\r?\n/g, " ");
  const chunks = joined
    .split(/(?:^|\n)\s*(?=curl\s+)/i)
    .map((c) => c.trim())
    .filter((c) => /^curl\s+/i.test(c));

  const serviceByHost = new Map<string, ApiService>();
  const endpoints: ApiEndpoint[] = [];
  const usedIds = new Set<string>();

  for (const chunk of chunks) {
    const tokens = tokenizeShell(chunk);
    let method: HttpMethod | null = null;
    let urlStr = "";
    let body = "";
    let auth: AuthType = "none";

    for (let i = 1; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok === "-X" || tok === "--request") {
        const m = (tokens[++i] ?? "").toUpperCase() as HttpMethod;
        if (VALID_HTTP.has(m)) method = m;
      } else if (tok === "-I" || tok === "--head") {
        method = "GET";
      } else if (tok === "-H" || tok === "--header") {
        const hdr = tokens[++i] ?? "";
        const lower = hdr.toLowerCase();
        if (lower.startsWith("authorization:") && lower.includes("bearer")) {
          auth = "bearer";
        } else if (lower.includes("x-api-key") || lower.startsWith("api-key:")) {
          auth = "api-key";
        }
      } else if (
        tok === "-d" ||
        tok === "--data" ||
        tok === "--data-raw" ||
        tok === "--data-binary" ||
        tok === "--json"
      ) {
        body = tokens[++i] ?? "";
        if (!method) method = "POST";
      } else if (/^https?:\/\//i.test(tok)) {
        urlStr = tok;
      } else if (!tok.startsWith("-") && !urlStr && tok.includes("/")) {
        urlStr = tok.startsWith("http") ? tok : `https://${tok}`;
      }
    }

    if (!urlStr) continue;

    let baseUrl = "https://api.example.com";
    let hostLabel = "Imported Service";
    let path = "/";
    try {
      const u = new URL(urlStr);
      if (u.protocol !== "http:" && u.protocol !== "https:") continue;
      baseUrl = sanitizeBaseUrl(`${u.protocol}//${u.host}`);
      hostLabel = sanitizeText(u.host, 120) || "Imported Service";
      path = normalizePath(u.pathname);
    } catch {
      path = normalizePath(urlStr);
    }

    const svcKey = makeSlug(hostLabel);
    let svc = serviceByHost.get(svcKey);
    if (!svc) {
      svc = {
        id: `svc-${svcKey}`,
        name: hostLabel,
        baseUrl,
        description: `Endpoints imported from cURL commands targeting ${hostLabel}.`,
        color: SERVICE_COLORS[serviceByHost.size % SERVICE_COLORS.length],
      };
      serviceByHost.set(svcKey, svc);
    }

    const finalMethod: HttpMethod = method ?? "GET";
    let formattedBody: string | undefined;
    if (body) {
      try {
        formattedBody = sanitizeText(JSON.stringify(JSON.parse(body), null, 2), 8000);
      } catch {
        formattedBody = sanitizeText(body, 8000);
      }
    }

    endpoints.push({
      id: createUniqueId(`ep-${makeSlug(`${finalMethod}-${path}`)}`, usedIds),
      serviceId: svc.id,
      parentId: null,
      method: finalMethod,
      path,
      name: `${finalMethod} ${path}`,
      summary: `Imported from cURL targeting ${baseUrl}${path}.`,
      status: "active",
      auth,
      requestExample: formattedBody,
    });
  }

  if (endpoints.length === 0) {
    throw new Error("Could not extract any valid URL from the provided cURL command(s).");
  }

  inferParentHierarchy(endpoints);

  return {
    id: createUniqueId("curl-import"),
    name: "cURL Imported API",
    version: "1.0.0",
    description: `Generated from ${endpoints.length} cURL command(s).`,
    updatedAt: new Date().toISOString().slice(0, 10),
    services: [...serviceByHost.values()],
    endpoints,
    edges: [],
    projects: [
      {
        id: "prj-curl-client",
        name: "CLI / HTTP Client",
        type: "cli",
        environment: "development",
        description: "Client inferred from imported cURL commands.",
        color: PROJECT_COLORS[3],
        endpointIds: endpoints.map((e) => e.id),
      },
    ],
  };
}

// --- GraphQL SDL Importer ---

export function isGraphQlSdl(text: string): boolean {
  return /\btype\s+(?:Query|Mutation|Subscription)\s*\{/m.test(text);
}

interface ParsedGqlField {
  name: string;
  args: string;
  returnType: string;
  description: string;
}

function parseGraphQlBlockFields(blockBody: string): ParsedGqlField[] {
  const fields: ParsedGqlField[] = [];
  const lines = blockBody.split(/\r?\n/);
  let pendingDesc: string[] = [];
  let inBlockComment = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (line.startsWith('"""')) {
      const rest = line.slice(3);
      if (rest.includes('"""')) {
        const inline = rest.slice(0, rest.indexOf('"""')).trim();
        if (inline) pendingDesc.push(inline);
      } else {
        inBlockComment = !inBlockComment;
        if (rest.trim()) pendingDesc.push(rest.trim());
      }
      continue;
    }

    if (inBlockComment) {
      if (line.endsWith('"""')) {
        const content = line.slice(0, -3).trim();
        if (content) pendingDesc.push(content);
        inBlockComment = false;
      } else {
        pendingDesc.push(line);
      }
      continue;
    }

    if (line.startsWith("#")) {
      pendingDesc.push(line.slice(1).trim());
      continue;
    }

    const match = line.match(
      /^([_A-Za-z][_0-9A-Za-z]*)\s*(?:\(([^)]*)\))?\s*:\s*([^#\n]+)/
    );
    if (match) {
      const [, name, args = "", returnType] = match;
      fields.push({
        name,
        args: args.trim(),
        returnType: returnType.trim(),
        description: sanitizeText(pendingDesc.join(" "), 800),
      });
      pendingDesc = [];
    }
  }

  return fields;
}

function extractGraphQlTypeBlocks(
  sdl: string,
  typeName: "Query" | "Mutation" | "Subscription"
): string[] {
  const blocks: string[] = [];
  const headerRe = new RegExp(`\\btype\\s+${typeName}\\b[^{]*\\{`, "g");
  let match: RegExpExecArray | null;
  while ((match = headerRe.exec(sdl)) !== null) {
    const startIdx = match.index + match[0].length;
    let depth = 1;
    let i = startIdx;
    let inString = false;
    while (i < sdl.length && depth > 0) {
      const ch = sdl[i];
      if (ch === '"' && sdl[i + 1] === '"' && sdl[i + 2] === '"') {
        inString = !inString;
        i += 3;
        continue;
      }
      if (!inString) {
        if (ch === "#") {
          while (i < sdl.length && sdl[i] !== "\n") i += 1;
          continue;
        }
        if (ch === "{") depth += 1;
        else if (ch === "}") depth -= 1;
      }
      i += 1;
    }
    if (depth === 0) {
      blocks.push(sdl.slice(startIdx, i - 1));
    }
  }
  return blocks;
}

export function parseGraphQlSdlToApiTree(
  sdl: string,
  fallbackName = "GraphQL API"
): ApiTreeDocument {
  if (sdl.length > DOCUMENT_LIMITS.maxJsonLength) {
    throw new Error("Input exceeds the 2 MB maximum allowed size.");
  }
  if (!isGraphQlSdl(sdl)) {
    throw new Error(
      "Input does not contain GraphQL Query, Mutation, or Subscription type definitions."
    );
  }

  const rootSpecs: Array<{
    kind: "Query" | "Mutation" | "Subscription";
    serviceName: string;
    method: HttpMethod;
    color: string;
    description: string;
    opKeyword: string;
  }> = [
    {
      kind: "Query",
      serviceName: "GraphQL Queries",
      method: "GET",
      color: SERVICE_COLORS[0],
      description: "Read operations defined on the Query root type.",
      opKeyword: "query",
    },
    {
      kind: "Mutation",
      serviceName: "GraphQL Mutations",
      method: "POST",
      color: SERVICE_COLORS[2],
      description: "Write operations defined on the Mutation root type.",
      opKeyword: "mutation",
    },
    {
      kind: "Subscription",
      serviceName: "GraphQL Subscriptions",
      method: "WS",
      color: SERVICE_COLORS[5],
      description: "Realtime event streams defined on the Subscription root type.",
      opKeyword: "subscription",
    },
  ];

  const services: ApiService[] = [];
  const endpoints: ApiEndpoint[] = [];
  const usedIds = new Set<string>();

  for (const spec of rootSpecs) {
    const blocks = extractGraphQlTypeBlocks(sdl, spec.kind);
    const fields: ParsedGqlField[] = [];
    for (const body of blocks) {
      fields.push(...parseGraphQlBlockFields(body));
    }
    if (fields.length === 0) continue;

    const svcId = `svc-graphql-${spec.kind.toLowerCase()}`;
    services.push({
      id: svcId,
      name: spec.serviceName,
      baseUrl: "/graphql",
      description: spec.description,
      color: spec.color,
    });

    for (const f of fields) {
      const signature = f.args ? `(${f.args})` : "";
      const exampleOp = `${spec.opKeyword} {\n  ${f.name}${f.args ? "(...)" : ""} {\n    id\n  }\n}`;
      endpoints.push({
        id: createUniqueId(`ep-gql-${spec.kind.toLowerCase()}-${f.name}`, usedIds),
        serviceId: svcId,
        parentId: null,
        method: spec.method,
        path: `/graphql/${f.name}`,
        name: `${f.name}${signature}`,
        summary:
          f.description ||
          `${spec.kind} field returning ${f.returnType}.`,
        status: "active",
        auth: spec.kind === "Mutation" ? "bearer" : "none",
        tags: ["graphql", spec.kind.toLowerCase()],
        requestExample: exampleOp,
        responseExample: `// Returns: ${f.returnType}`,
      });
    }
  }

  if (endpoints.length === 0) {
    throw new Error("No GraphQL fields found inside Query, Mutation, or Subscription blocks.");
  }

  return {
    id: createUniqueId("graphql-import"),
    name: sanitizeText(fallbackName, 160) || "GraphQL API",
    version: "1.0.0",
    description: `Imported from GraphQL SDL (${endpoints.length} operations across ${services.length} root types).`,
    updatedAt: new Date().toISOString().slice(0, 10),
    services,
    endpoints,
    edges: [],
    projects: [
      {
        id: "prj-graphql-client",
        name: "GraphQL Client",
        type: "web",
        environment: "production",
        description: "Default consumer project linked to imported GraphQL operations.",
        color: PROJECT_COLORS[1],
        endpointIds: endpoints.slice(0, 15).map((e) => e.id),
      },
    ],
  };
}

export const SAMPLE_CURL_COMMANDS = `curl -X GET "https://api.acme-demo.dev/v1/users" \\
  -H "Authorization: Bearer eyJhbGciOi..."

curl -X GET "https://api.acme-demo.dev/v1/users/{id}" \\
  -H "Authorization: Bearer eyJhbGciOi..."

curl -X POST "https://api.acme-demo.dev/v1/orders" \\
  -H "Authorization: Bearer eyJhbGciOi..." \\
  -H "Content-Type: application/json" \\
  -d '{"sku":"PRO-1","qty":2}'

curl -X POST "https://hooks.acme-demo.dev/v1/events/notify" \\
  -H "x-api-key: demo_key" \\
  -d '{"event":"order.created"}'`;

export const SAMPLE_GRAPHQL_SDL = `type Query {
  # Fetch the currently authenticated user profile
  me: User!
  """List paginated workspace projects"""
  projects(limit: Int, cursor: String): [Project!]!
  project(id: ID!): Project
}

type Mutation {
  # Create a new API project workspace
  createProject(name: String!, visibility: String): Project!
  archiveProject(id: ID!): Boolean!
}

type Subscription {
  # Streams real-time deployment status updates
  deploymentUpdated(projectId: ID!): DeploymentEvent!
}`;
