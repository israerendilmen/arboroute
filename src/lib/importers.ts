import {
  PROJECT_COLORS,
  SERVICE_COLORS,
  type ApiEndpoint,
  type ApiService,
  type ApiTreeDocument,
  type AuthType,
  type HttpMethod,
} from "../types/apitree.ts";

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
  return path || "/";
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
        baseUrl: `${parsed.protocol}//${parsed.host}`,
        path: normalizePath(parsed.pathname),
      };
    } catch {
      return { baseUrl: "https://api.example.com", path: normalizePath(url) };
    }
  }
  const hostStr = Array.isArray(url.host) ? url.host.join(".") : url.host ?? "";
  const protocol = url.protocol || "https";
  const cleanHost = hostStr.replace(/\{\{[^}]+\}\}/g, "api.example.com");
  const baseUrl = cleanHost ? `${protocol}://${cleanHost}` : "https://api.example.com";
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
  if (typeof desc === "string") return desc.trim();
  return desc.content?.trim() ?? "";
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

  const getOrCreateService = (name: string, baseUrl: string, desc = ""): ApiService => {
    const key = makeSlug(name);
    let svc = serviceMap.get(key);
    if (!svc) {
      svc = {
        id: `svc-${key}`,
        name,
        baseUrl,
        description: desc || `Requests grouped under "${name}".`,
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
      const epId = `ep-${makeSlug(`${method}-${path}-${endpoints.length}`)}`;

      endpoints.push({
        id: epId,
        serviceId: svc.id,
        parentId: null,
        method,
        path,
        name: item.name?.trim() || `${method} ${path}`,
        summary: extractDescription(req.description),
        status: "active",
        auth: mapPostmanAuth(req, col.auth),
        requestExample: req.body?.raw?.trim() || undefined,
        responseExample: item.response?.[0]?.body?.trim() || undefined,
      });
    }
  };

  const colName = col.info?.name?.trim() || "Postman Collection";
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
  if (!isCurlInput(rawText)) {
    throw new Error("No cURL command detected in input.");
  }

  // Split into individual curl command blocks
  const joined = rawText.replace(/\\\r?\n/g, " ");
  const chunks = joined
    .split(/(?:^|\n)\s*(?=curl\s+)/i)
    .map((c) => c.trim())
    .filter((c) => /^curl\s+/i.test(c));

  const serviceByHost = new Map<string, ApiService>();
  const endpoints: ApiEndpoint[] = [];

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
      baseUrl = `${u.protocol}//${u.host}`;
      hostLabel = u.host;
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
        formattedBody = JSON.stringify(JSON.parse(body), null, 2);
      } catch {
        formattedBody = body;
      }
    }

    endpoints.push({
      id: `ep-${makeSlug(`${finalMethod}-${path}-${endpoints.length}`)}`,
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
    id: `curl-import-${Date.now()}`,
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
