import YAML from "yaml";
import {
  PROJECT_COLORS,
  SERVICE_COLORS,
  type ApiEdge,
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
      if (services.length >= DOCUMENT_LIMITS.maxServices) {
        return services[0];
      }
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

  const MAX_FOLDER_DEPTH = 16;
  const walkItems = (
    items: PostmanItem[],
    folderName: string,
    folderDesc = "",
    depth = 0
  ) => {
    if (depth > MAX_FOLDER_DEPTH) return;
    for (const item of items) {
      if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) return;
      if (Array.isArray(item.item) && item.item.length > 0) {
        walkItems(
          item.item,
          item.name?.trim() || folderName,
          item.description ?? folderDesc,
          depth + 1
        );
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
    if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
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
      if (serviceByHost.size >= DOCUMENT_LIMITS.maxServices) {
        svc = serviceByHost.values().next().value!;
      } else {
        svc = {
          id: `svc-${svcKey}`,
          name: hostLabel,
          baseUrl,
          description: `Endpoints imported from cURL commands targeting ${hostLabel}.`,
          color: SERVICE_COLORS[serviceByHost.size % SERVICE_COLORS.length],
        };
        serviceByHost.set(svcKey, svc);
      }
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
      if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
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

// --- AsyncAPI 2.x / 3.0 Importer ---

interface AsyncApiMessage {
  summary?: string;
  description?: string;
  payload?: {
    examples?: unknown[];
    example?: unknown;
  };
  examples?: Array<{ payload?: unknown }>;
}

interface AsyncApiOperation {
  action?: string;
  summary?: string;
  description?: string;
  operationId?: string;
  channel?: { $ref?: string } | string;
  messages?: Array<{ $ref?: string } | AsyncApiMessage>;
  message?: AsyncApiMessage;
  tags?: Array<{ name?: string } | string>;
}

interface AsyncApiChannel {
  address?: string;
  description?: string;
  summary?: string;
  publish?: AsyncApiOperation;
  subscribe?: AsyncApiOperation;
  messages?: Record<string, AsyncApiMessage>;
}

interface AsyncApiDocument {
  asyncapi?: string;
  info?: {
    title?: string;
    version?: string;
    description?: string;
  };
  servers?: Record<string, { url?: string; host?: string; protocol?: string }>;
  channels?: Record<string, AsyncApiChannel>;
  operations?: Record<string, AsyncApiOperation>;
}

function extractAsyncExample(msg?: AsyncApiMessage): string | undefined {
  if (!msg || typeof msg !== "object") return undefined;
  const candidate =
    msg.examples?.[0]?.payload ??
    msg.payload?.example ??
    msg.payload?.examples?.[0];
  if (candidate === undefined) return undefined;
  try {
    const raw =
      typeof candidate === "string"
        ? candidate
        : JSON.stringify(candidate, null, 2);
    return sanitizeText(raw, 8000) || undefined;
  } catch {
    return undefined;
  }
}

export function isAsyncApiSpec(input: unknown): boolean {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  if (typeof obj.asyncapi !== "string") return false;
  return Boolean(
    (obj.channels && typeof obj.channels === "object") ||
      (obj.operations && typeof obj.operations === "object")
  );
}

export function parseAsyncApiToApiTree(
  input: unknown,
  fallbackName = "AsyncAPI Event Topology"
): ApiTreeDocument {
  if (!isAsyncApiSpec(input)) {
    throw new Error(
      "Input is not a valid AsyncAPI 2.x/3.0 specification (missing asyncapi version or channels)."
    );
  }
  const spec = input as AsyncApiDocument;
  const firstServer = spec.servers ? Object.values(spec.servers)[0] : undefined;
  const rawBase =
    firstServer?.url ??
    (firstServer?.host
      ? `${firstServer.protocol || "wss"}://${firstServer.host}`
      : "/events");
  const baseUrl =
    /^wss?:\/\//i.test(rawBase) || /^amqp/i.test(rawBase) || /^kafka/i.test(rawBase)
      ? sanitizeText(rawBase, 512)
      : sanitizeBaseUrl(rawBase);

  const serviceByKey = new Map<string, ApiService>();
  const endpoints: ApiEndpoint[] = [];
  const edges: ApiEdge[] = [];
  const usedIds = new Set<string>();
  const publishersByChannel = new Map<string, string[]>();
  const subscribersByChannel = new Map<string, string[]>();

  const ensureService = (groupName: string): ApiService => {
    const safe = sanitizeText(groupName, 120) || "Events";
    const key = makeSlug(safe);
    let svc = serviceByKey.get(key);
    if (!svc) {
      if (serviceByKey.size >= DOCUMENT_LIMITS.maxServices) {
        return serviceByKey.values().next().value!;
      }
      svc = {
        id: `svc-async-${key}`,
        name: safe,
        baseUrl,
        description: `Event-driven channels grouped under "${safe}".`,
        color: SERVICE_COLORS[(serviceByKey.size + 1) % SERVICE_COLORS.length],
      };
      serviceByKey.set(key, svc);
    }
    return svc;
  };

  const inferChannelGroup = (channelName: string): string => {
    const seg = channelName
      .split(/[/.:]+/)
      .find((part) => part && !part.startsWith("{"));
    if (!seg) return "Events";
    return seg.charAt(0).toUpperCase() + seg.slice(1);
  };

  const channelEntries = Object.entries(spec.channels ?? {});
  const isV3 = /^3\./.test(spec.asyncapi ?? "") || Boolean(spec.operations);

  if (isV3 && spec.operations && typeof spec.operations === "object") {
    for (const [opName, op] of Object.entries(spec.operations)) {
      if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
      if (!op || typeof op !== "object") continue;
      let channelKey = "";
      if (typeof op.channel === "string") {
        channelKey = op.channel;
      } else if (op.channel && typeof op.channel.$ref === "string") {
        const refParts = op.channel.$ref.split("/");
        channelKey = decodeURIComponent(refParts[refParts.length - 1] ?? "").replace(
          /~1/g,
          "/"
        );
      }
      const ch = spec.channels?.[channelKey];
      const address = sanitizeText(ch?.address ?? channelKey ?? opName, 256) || opName;
      const group = inferChannelGroup(address);
      const svc = ensureService(group);
      const isSend = (op.action ?? "").toLowerCase() === "send";
      const method: HttpMethod = isSend ? "WEBHOOK" : "WS";
      const epId = createUniqueId(`ep-async-${makeSlug(opName)}`, usedIds);
      const firstMsg =
        ch?.messages && typeof ch.messages === "object"
          ? Object.values(ch.messages)[0]
          : undefined;
      const path = address.startsWith("/") ? address : `/${address}`;

      endpoints.push({
        id: epId,
        serviceId: svc.id,
        parentId: null,
        method,
        path: sanitizeText(path, 512),
        name: sanitizeText(op.summary ?? opName, 160) || opName,
        summary: sanitizeText(
          op.description ?? ch?.description ?? ch?.summary ?? "",
          1000
        ),
        status: "active",
        auth: isSend ? "webhook-sig" : "bearer",
        tags: ["asyncapi", isSend ? "publish" : "subscribe"],
        requestExample: extractAsyncExample(firstMsg),
      });

      const listMap = isSend ? publishersByChannel : subscribersByChannel;
      if (!listMap.has(address)) listMap.set(address, []);
      listMap.get(address)!.push(epId);
    }
  } else {
    for (const [channelName, ch] of channelEntries) {
      if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
      if (!ch || typeof ch !== "object") continue;
      const address = sanitizeText(ch.address ?? channelName, 256) || channelName;
      const group = inferChannelGroup(address);
      const svc = ensureService(group);
      const path = address.startsWith("/") ? address : `/${address}`;

      const ops: Array<{ dir: "publish" | "subscribe"; op: AsyncApiOperation }> = [];
      if (ch.publish && typeof ch.publish === "object") {
        ops.push({ dir: "publish", op: ch.publish });
      }
      if (ch.subscribe && typeof ch.subscribe === "object") {
        ops.push({ dir: "subscribe", op: ch.subscribe });
      }
      if (ops.length === 0) {
        ops.push({ dir: "publish", op: { summary: ch.summary ?? ch.description } });
      }

      for (const { dir, op } of ops) {
        if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
        const isPub = dir === "publish";
        const method: HttpMethod = isPub ? "WEBHOOK" : "WS";
        const epId = createUniqueId(
          `ep-async-${makeSlug(`${dir}-${op.operationId ?? address}`)}`,
          usedIds
        );
        endpoints.push({
          id: epId,
          serviceId: svc.id,
          parentId: null,
          method,
          path: sanitizeText(path, 512),
          name:
            sanitizeText(op.summary ?? op.operationId ?? `${dir} ${address}`, 160),
          summary: sanitizeText(op.description ?? ch.description ?? "", 1000),
          status: "active",
          auth: isPub ? "webhook-sig" : "bearer",
          tags: ["asyncapi", dir],
          requestExample: extractAsyncExample(op.message),
        });
        const listMap = isPub ? publishersByChannel : subscribersByChannel;
        if (!listMap.has(address)) listMap.set(address, []);
        listMap.get(address)!.push(epId);
      }
    }
  }

  // Link matching publishers -> subscribers on the same channel with async edges
  for (const [channel, pubIds] of publishersByChannel.entries()) {
    const subIds = subscribersByChannel.get(channel) ?? [];
    for (const fromId of pubIds) {
      for (const toId of subIds) {
        if (fromId === toId || edges.length >= DOCUMENT_LIMITS.maxEdges) continue;
        edges.push({
          id: createUniqueId("edge-async", usedIds),
          fromEndpointId: fromId,
          toEndpointId: toId,
          relation: "publishes",
          label: sanitizeText(channel, 48),
          async: true,
        });
      }
    }
  }

  if (endpoints.length === 0) {
    throw new Error("No channels or operations found in AsyncAPI document.");
  }

  const name = sanitizeText(spec.info?.title, 160) || fallbackName;
  const version = sanitizeText(spec.info?.version, 48) || "1.0.0";

  return {
    id: `asyncapi-${makeSlug(name)}`,
    name,
    version,
    description:
      sanitizeText(spec.info?.description, 1000) ||
      `Imported from AsyncAPI ${sanitizeText(spec.asyncapi, 24) || "spec"}.`,
    updatedAt: new Date().toISOString().slice(0, 10),
    services: [...serviceByKey.values()],
    endpoints,
    edges,
    projects: [
      {
        id: "prj-async-consumer",
        name: "Event Consumer",
        type: "service",
        environment: "production",
        description: "Default subscriber service linked to imported AsyncAPI channels.",
        color: PROJECT_COLORS[2],
        endpointIds: endpoints.slice(0, 15).map((e) => e.id),
      },
    ],
  };
}

export const SAMPLE_ASYNCAPI_YAML = `asyncapi: "3.0.0"
info:
  title: "PulseEvents Streaming API"
  version: "1.4.0"
  description: "Event-driven order and notification channels."
servers:
  production:
    host: broker.pulse-demo.dev
    protocol: wss
channels:
  ordersCreated:
    address: orders/created
    description: "Published whenever a checkout order completes."
    messages:
      OrderCreated:
        examples:
          - payload:
              orderId: "ord_901"
              total: 149.9
  notificationsEmail:
    address: notifications/email
    description: "Transactional email dispatch channel."
operations:
  publishOrderCreated:
    action: send
    channel:
      $ref: "#/channels/ordersCreated"
    summary: "Emit order.created event"
  consumeOrderCreated:
    action: receive
    channel:
      $ref: "#/channels/ordersCreated"
    summary: "Process order fulfillment"
  sendEmailNotification:
    action: send
    channel:
      $ref: "#/channels/notificationsEmail"
    summary: "Dispatch confirmation email"`;

// --- HAR (HTTP Archive) Traffic Importer ---

interface HarHeader {
  name?: string;
  value?: string;
}

interface HarEntry {
  time?: number;
  request?: {
    method?: string;
    url?: string;
    headers?: HarHeader[];
    postData?: {
      mimeType?: string;
      text?: string;
    };
  };
  response?: {
    status?: number;
    content?: {
      mimeType?: string;
      text?: string;
    };
  };
}

interface HarArchive {
  log?: {
    creator?: { name?: string };
    entries?: HarEntry[];
  };
}

const STATIC_ASSET_RE =
  /\.(?:js|mjs|css|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|otf|mp4|webm|pdf)(?:$|\?)/i;
const UUID_SEG_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NUMERIC_ID_RE = /^\d{2,}$/;
const HEX_ID_RE = /^[0-9a-f]{12,}$/i;

function normalizeDynamicPath(pathname: string): string {
  const parts = pathname
    .split("?")[0]
    .split("#")[0]
    .split("/")
    .map((seg) => {
      if (!seg) return seg;
      if (UUID_SEG_RE.test(seg)) return "{uuid}";
      if (NUMERIC_ID_RE.test(seg) || HEX_ID_RE.test(seg)) return "{id}";
      return seg;
    });
  return normalizePath(parts.join("/"));
}

function detectHarAuth(headers?: HarHeader[]): AuthType {
  for (const h of headers ?? []) {
    const name = (h.name ?? "").toLowerCase();
    const val = (h.value ?? "").toLowerCase();
    // Never store raw auth token values — only classify scheme
    if (name === "authorization" && val.startsWith("bearer")) return "bearer";
    if (name === "x-api-key" || name === "api-key") return "api-key";
  }
  return "none";
}

function extractSafeJsonSnippet(text?: string, mimeType?: string): string | undefined {
  if (!text) return undefined;
  const trimmed = text.trim();
  if (!trimmed) return undefined;
  const looksJson =
    (mimeType ?? "").toLowerCase().includes("json") ||
    trimmed.startsWith("{") ||
    trimmed.startsWith("[");
  if (!looksJson) return undefined;
  try {
    return sanitizeText(JSON.stringify(JSON.parse(trimmed), null, 2), 8000) || undefined;
  } catch {
    return sanitizeText(trimmed, 4000) || undefined;
  }
}

export function isHarArchive(input: unknown): boolean {
  if (!input || typeof input !== "object") return false;
  const log = (input as Record<string, unknown>).log;
  if (!log || typeof log !== "object") return false;
  return Array.isArray((log as Record<string, unknown>).entries);
}

export function parseHarToApiTree(
  input: unknown,
  fallbackName = "HAR Traffic Capture"
): ApiTreeDocument {
  if (!isHarArchive(input)) {
    throw new Error("Input is not a valid HTTP Archive (.har) JSON file.");
  }
  const har = input as HarArchive;
  const entries = har.log?.entries ?? [];

  const serviceByHost = new Map<string, ApiService>();
  const aggregated = new Map<
    string,
    {
      serviceId: string;
      method: HttpMethod;
      path: string;
      auth: AuthType;
      latencies: number[];
      requestExample?: string;
      responseExample?: string;
    }
  >();

  for (const entry of entries) {
    const req = entry?.request;
    if (!req?.url || typeof req.url !== "string") continue;
    if (/^(?:data|blob|chrome-extension|ws):/i.test(req.url)) continue;
    if (STATIC_ASSET_RE.test(req.url)) continue;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(req.url);
    } catch {
      continue;
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      continue;
    }

    const rawMethod = (req.method ?? "GET").toUpperCase() as HttpMethod;
    if (!VALID_HTTP.has(rawMethod)) continue;

    const host = sanitizeText(parsedUrl.host, 120) || "api.example.com";
    const baseUrl = sanitizeBaseUrl(`${parsedUrl.protocol}//${parsedUrl.host}`);
    const normPath = normalizeDynamicPath(parsedUrl.pathname);

    const svcKey = makeSlug(host);
    let svc = serviceByHost.get(svcKey);
    if (!svc) {
      if (serviceByHost.size >= DOCUMENT_LIMITS.maxServices) {
        svc = serviceByHost.values().next().value!;
      } else {
        svc = {
          id: `svc-har-${svcKey}`,
          name: host,
          baseUrl,
          description: `Observed HTTP/XHR API calls targeting ${host}.`,
          color: SERVICE_COLORS[serviceByHost.size % SERVICE_COLORS.length],
        };
        serviceByHost.set(svcKey, svc);
      }
    }

    const key = `${svc.id}|${rawMethod}|${normPath}`;
    let bucket = aggregated.get(key);
    if (!bucket) {
      if (aggregated.size >= DOCUMENT_LIMITS.maxEndpoints) continue;
      bucket = {
        serviceId: svc.id,
        method: rawMethod,
        path: normPath,
        auth: detectHarAuth(req.headers),
        latencies: [],
        requestExample: extractSafeJsonSnippet(
          req.postData?.text,
          req.postData?.mimeType
        ),
        responseExample: extractSafeJsonSnippet(
          entry.response?.content?.text,
          entry.response?.content?.mimeType
        ),
      };
      aggregated.set(key, bucket);
    } else if (bucket.auth === "none") {
      const detected = detectHarAuth(req.headers);
      if (detected !== "none") bucket.auth = detected;
    }

    if (typeof entry.time === "number" && Number.isFinite(entry.time) && entry.time >= 0) {
      bucket.latencies.push(entry.time);
    }
  }

  if (aggregated.size === 0) {
    throw new Error("No API or XHR HTTP requests found in HAR capture (static assets are skipped).");
  }

  const usedIds = new Set<string>();
  const endpoints: ApiEndpoint[] = [];
  for (const item of aggregated.values()) {
    const avgLatencyMs =
      item.latencies.length > 0
        ? Math.round(
            item.latencies.reduce((acc, v) => acc + v, 0) / item.latencies.length
          )
        : undefined;
    endpoints.push({
      id: createUniqueId(
        `ep-har-${makeSlug(`${item.method}-${item.path}`)}`,
        usedIds
      ),
      serviceId: item.serviceId,
      parentId: null,
      method: item.method,
      path: item.path,
      name: `${item.method} ${item.path}`,
      summary: `Captured from HAR (${item.latencies.length} call${item.latencies.length === 1 ? "" : "s"}).`,
      status: "active",
      auth: item.auth,
      avgLatencyMs,
      tags: ["har-capture"],
      requestExample: item.requestExample,
      responseExample: item.responseExample,
    });
  }

  inferParentHierarchy(endpoints);

  return {
    id: createUniqueId("har-import"),
    name: sanitizeText(fallbackName, 160) || "HAR Traffic Capture",
    version: "1.0.0",
    description: `Deduplicated from ${entries.length} HAR network entries (${endpoints.length} unique API routes).`,
    updatedAt: new Date().toISOString().slice(0, 10),
    services: [...serviceByHost.values()],
    endpoints,
    edges: [],
    projects: [
      {
        id: "prj-har-browser",
        name: "Browser Network Capture",
        type: "web",
        environment: "staging",
        description: "Client inferred from recorded DevTools HAR traffic.",
        color: PROJECT_COLORS[4],
        endpointIds: endpoints.slice(0, 20).map((e) => e.id),
      },
    ],
  };
}

export const SAMPLE_HAR_ARCHIVE = {
  log: {
    version: "1.2",
    creator: { name: "DevTools Sample" },
    entries: [
      {
        time: 42,
        request: {
          method: "GET",
          url: "https://api.shop-demo.dev/v1/products",
          headers: [{ name: "Accept", value: "application/json" }],
        },
        response: {
          status: 200,
          content: {
            mimeType: "application/json",
            text: '{"items":[{"id":101,"name":"Keyboard"}]}',
          },
        },
      },
      {
        time: 68,
        request: {
          method: "GET",
          url: "https://api.shop-demo.dev/v1/products/101",
          headers: [{ name: "Authorization", value: "Bearer REDACTED" }],
        },
        response: {
          status: 200,
          content: {
            mimeType: "application/json",
            text: '{"id":101,"stock":12}',
          },
        },
      },
      {
        time: 94,
        request: {
          method: "GET",
          url: "https://api.shop-demo.dev/v1/products/204",
          headers: [{ name: "Authorization", value: "Bearer REDACTED" }],
        },
        response: { status: 200, content: { mimeType: "application/json" } },
      },
      {
        time: 120,
        request: {
          method: "POST",
          url: "https://api.shop-demo.dev/v1/cart/items",
          headers: [{ name: "Authorization", value: "Bearer REDACTED" }],
          postData: {
            mimeType: "application/json",
            text: '{"productId":101,"qty":1}',
          },
        },
        response: {
          status: 201,
          content: {
            mimeType: "application/json",
            text: '{"cartId":"c_1","ok":true}',
          },
        },
      },
      {
        time: 15,
        request: {
          method: "GET",
          url: "https://cdn.shop-demo.dev/assets/app.bundle.js",
        },
        response: { status: 200 },
      },
    ],
  },
};
