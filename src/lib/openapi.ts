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

interface OpenApiSecurityScheme {
  type?: string;
  scheme?: string;
  in?: string;
}

interface OpenApiMediaContent {
  example?: unknown;
  examples?: Record<string, { value?: unknown }>;
}

interface OpenApiOperation {
  summary?: string;
  description?: string;
  operationId?: string;
  tags?: string[];
  deprecated?: boolean;
  security?: Array<Record<string, unknown>>;
  requestBody?: {
    content?: Record<string, OpenApiMediaContent>;
  };
  responses?: Record<
    string,
    {
      description?: string;
      content?: Record<string, OpenApiMediaContent>;
    }
  >;
}

interface OpenApiDocument {
  openapi?: string;
  swagger?: string;
  info?: {
    title?: string;
    version?: string;
    description?: string;
  };
  servers?: Array<{ url?: string }>;
  host?: string;
  basePath?: string;
  security?: Array<Record<string, unknown>>;
  components?: {
    securitySchemes?: Record<string, OpenApiSecurityScheme>;
  };
  securityDefinitions?: Record<string, OpenApiSecurityScheme>;
  paths?: Record<string, Record<string, OpenApiOperation>>;
  webhooks?: Record<string, Record<string, OpenApiOperation>>;
}

const HTTP_METHOD_MAP: Record<string, HttpMethod> = {
  get: "GET",
  post: "POST",
  put: "PUT",
  patch: "PATCH",
  delete: "DELETE",
};

function makeSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "default"
  );
}

function formatExample(content?: Record<string, OpenApiMediaContent>): string | undefined {
  if (!content || typeof content !== "object") return undefined;
  const media = content["application/json"] ?? Object.values(content)[0];
  if (!media || typeof media !== "object") return undefined;
  let val = media.example;
  if (val === undefined && media.examples && typeof media.examples === "object") {
    const first = Object.values(media.examples)[0];
    val = first?.value;
  }
  if (val === undefined) return undefined;
  try {
    const str = typeof val === "string" ? val : JSON.stringify(val, null, 2);
    return sanitizeText(str, 8000) || undefined;
  } catch {
    return undefined;
  }
}

function detectAuth(
  op: OpenApiOperation,
  doc: OpenApiDocument
): AuthType {
  const reqs = op.security ?? doc.security;
  if (!reqs || reqs.length === 0) return "none";
  const schemes =
    doc.components?.securitySchemes ?? doc.securityDefinitions ?? {};
  for (const req of reqs) {
    const keys = Object.keys(req);
    if (keys.length === 0) return "none";
    for (const key of keys) {
      const scheme = schemes[key];
      const lowerKey = key.toLowerCase();
      if (!scheme) {
        if (lowerKey.includes("oauth")) return "oauth2";
        if (lowerKey.includes("key")) return "api-key";
        return "bearer";
      }
      const type = (scheme.type ?? "").toLowerCase();
      if (type === "oauth2" || type === "openidconnect") return "oauth2";
      if (type === "apikey") return "api-key";
      if (type === "http" && (scheme.scheme ?? "").toLowerCase() === "bearer") {
        return "bearer";
      }
    }
  }
  return "bearer";
}

function inferTag(path: string, op: OpenApiOperation): string {
  if (op.tags && op.tags.length > 0 && op.tags[0].trim()) {
    return sanitizeText(op.tags[0], 80) || "General";
  }
  const seg = path
    .split("/")
    .find((part) => part && !part.startsWith("{") && !/^v\d+$/i.test(part));
  if (!seg) return "General";
  return sanitizeText(seg.charAt(0).toUpperCase() + seg.slice(1), 80) || "General";
}

export function isOpenApiSpec(input: unknown): boolean {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  return (
    (typeof obj.openapi === "string" || typeof obj.swagger === "string") &&
    ((typeof obj.paths === "object" && obj.paths !== null) ||
      (typeof obj.webhooks === "object" && obj.webhooks !== null))
  );
}

export function parseOpenApiToApiTree(
  rawSpec: unknown,
  fallbackName = "Imported API"
): ApiTreeDocument {
  if (!isOpenApiSpec(rawSpec)) {
    throw new Error(
      "Input is not a valid OpenAPI 3.x or Swagger 2.0 document (missing openapi/swagger version or paths)."
    );
  }

  const doc = rawSpec as OpenApiDocument;
  const rawBaseUrl =
    doc.servers?.[0]?.url ??
    (doc.host ? `https://${doc.host}${doc.basePath ?? ""}` : "https://api.example.com");
  const baseUrl = sanitizeBaseUrl(rawBaseUrl);

  const serviceByKey = new Map<string, ApiService>();
  const endpoints: ApiEndpoint[] = [];
  const usedIds = new Set<string>();

  const ensureService = (tag: string, desc?: string): ApiService => {
    const svcKey = makeSlug(tag);
    let service = serviceByKey.get(svcKey);
    if (!service) {
      if (serviceByKey.size >= DOCUMENT_LIMITS.maxServices) {
        const first = serviceByKey.values().next().value;
        if (first) return first;
      }
      const idx = serviceByKey.size;
      service = {
        id: `svc-${svcKey}`,
        name: sanitizeText(tag, 120) || "General",
        baseUrl,
        description: sanitizeText(
          desc ?? `Endpoints grouped under the "${tag}" tag.`,
          400
        ),
        color: SERVICE_COLORS[idx % SERVICE_COLORS.length],
      };
      serviceByKey.set(svcKey, service);
    }
    return service;
  };

  const makeUniqueEpId = (base: string): string => {
    const candidate = `ep-${makeSlug(base)}`;
    if (!usedIds.has(candidate)) {
      usedIds.add(candidate);
      return candidate;
    }
    return createUniqueId(candidate, usedIds);
  };

  for (const [path, pathItem] of Object.entries(doc.paths ?? {})) {
    if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
    if (!pathItem || typeof pathItem !== "object") continue;
    const safePath = sanitizeText(path, 512) || "/";
    for (const [rawMethod, op] of Object.entries(pathItem)) {
      if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
      const method = HTTP_METHOD_MAP[rawMethod.toLowerCase()];
      if (!method || !op || typeof op !== "object") continue;

      const tag = inferTag(safePath, op);
      const service = ensureService(tag);
      const reqExample = formatExample(op.requestBody?.content);
      const resExample =
        formatExample(op.responses?.["200"]?.content) ??
        formatExample(op.responses?.["201"]?.content);

      endpoints.push({
        id: makeUniqueEpId(op.operationId ?? `${method}-${safePath}-${endpoints.length}`),
        serviceId: service.id,
        parentId: null,
        method,
        path: safePath,
        name:
          sanitizeText(op.summary, 160) ||
          sanitizeText(op.operationId, 160) ||
          `${method} ${safePath}`,
        summary: sanitizeText(op.description, 1000) || sanitizeText(op.summary, 500),
        status: op.deprecated ? "deprecated" : "active",
        auth: detectAuth(op, doc),
        tags: Array.isArray(op.tags)
          ? op.tags.filter((t): t is string => typeof t === "string").slice(0, 12)
          : undefined,
        requestExample: reqExample,
        responseExample: resExample,
      });
    }
  }

  // OpenAPI 3.1 top-level webhooks
  for (const [hookName, hookItem] of Object.entries(doc.webhooks ?? {})) {
    if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
    if (!hookItem || typeof hookItem !== "object") continue;
    for (const [, op] of Object.entries(hookItem)) {
      if (endpoints.length >= DOCUMENT_LIMITS.maxEndpoints) break;
      if (!op || typeof op !== "object") continue;
      const service = ensureService(
        "Webhooks",
        "Event-driven callbacks defined in OpenAPI webhooks."
      );
      const hookPath = `/webhooks/${makeSlug(hookName)}`;
      endpoints.push({
        id: makeUniqueEpId(op.operationId ?? `webhook-${hookName}`),
        serviceId: service.id,
        parentId: null,
        method: "WEBHOOK",
        path: hookPath,
        name: sanitizeText(op.summary, 160) || sanitizeText(hookName, 160),
        summary: sanitizeText(op.description, 1000) || sanitizeText(op.summary, 500),
        status: op.deprecated ? "deprecated" : "active",
        auth: "webhook-sig",
        requestExample: formatExample(op.requestBody?.content),
      });
    }
  }

  // Infer parent-child branch hierarchy inside each service based on path prefixes
  for (const ep of endpoints) {
    const cleanPath = ep.path.replace(/\/+$/, "");
    let bestParent: ApiEndpoint | null = null;
    for (const candidate of endpoints) {
      if (candidate.id === ep.id || candidate.serviceId !== ep.serviceId) {
        continue;
      }
      const candPath = candidate.path.replace(/\/+$/, "");
      if (
        candPath.length > 0 &&
        cleanPath.startsWith(`${candPath}/`) &&
        (!bestParent || candPath.length > bestParent.path.length)
      ) {
        bestParent = candidate;
      }
    }
    if (bestParent) {
      ep.parentId = bestParent.id;
    }
  }

  const name = sanitizeText(doc.info?.title, 160) || fallbackName;
  const version = sanitizeText(doc.info?.version, 48) || "1.0.0";
  const description =
    sanitizeText(doc.info?.description, 1000) ||
    `Imported from OpenAPI ${sanitizeText(doc.openapi ?? doc.swagger, 24) || "spec"}.`;

  return {
    id: `openapi-${makeSlug(name)}`,
    name,
    version,
    description,
    updatedAt: new Date().toISOString().slice(0, 10),
    services: [...serviceByKey.values()],
    endpoints,
    edges: [],
    projects:
      endpoints.length > 0
        ? [
            {
              id: "prj-api-consumer",
              name: "API Consumer",
              type: "web",
              environment: "production",
              description:
                "Default consumer project linked to imported endpoints. Rename or add your own projects in Studio.",
              color: PROJECT_COLORS[0],
              endpointIds: endpoints.slice(0, 12).map((e) => e.id),
            },
          ]
        : [],
  };
}

export const SAMPLE_OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "TrackFlow Logistics API",
    version: "2.1.0",
    description: "Shipment tracking, warehouses, and webhook subscriptions.",
  },
  servers: [{ url: "https://api.trackflow.dev/v2" }],
  components: {
    securitySchemes: {
      bearerAuth: { type: "http", scheme: "bearer" },
      apiKeyAuth: { type: "apiKey", in: "header" },
    },
  },
  security: [{ bearerAuth: [] }],
  paths: {
    "/shipments": {
      get: {
        tags: ["Shipments"],
        summary: "List shipments",
        operationId: "listShipments",
        description: "Returns paginated shipments with current status.",
        responses: {
          "200": {
            description: "OK",
            content: {
              "application/json": {
                example: { items: [{ id: "shp_1", status: "in_transit" }] },
              },
            },
          },
        },
      },
      post: {
        tags: ["Shipments"],
        summary: "Create shipment",
        operationId: "createShipment",
        description: "Registers a new outbound shipment and assigns a tracking code.",
        requestBody: {
          content: {
            "application/json": {
              example: { origin: "IST", destination: "BER", weightKg: 4.2 },
            },
          },
        },
      },
    },
    "/shipments/{id}": {
      get: {
        tags: ["Shipments"],
        summary: "Get shipment details",
        operationId: "getShipment",
        description: "Fetches carrier milestones and ETA for a single shipment.",
      },
    },
    "/shipments/{id}/label": {
      post: {
        tags: ["Shipments"],
        summary: "Generate shipping label",
        operationId: "createLabel",
        description: "Creates a printable PDF shipping label for the shipment.",
      },
    },
    "/warehouses": {
      get: {
        tags: ["Warehouses"],
        summary: "List warehouses",
        operationId: "listWarehouses",
        description: "Lists regional fulfillment centers and capacities.",
      },
    },
    "/webhooks": {
      post: {
        tags: ["Webhooks"],
        summary: "Subscribe webhook",
        operationId: "subscribeWebhook",
        security: [{ apiKeyAuth: [] }],
        description: "Registers an HTTPS endpoint for delivery status callbacks.",
      },
    },
    "/legacy/rates": {
      get: {
        tags: ["Shipments"],
        summary: "Legacy rate estimator",
        operationId: "getLegacyRates",
        deprecated: true,
        description: "Deprecated estimator replaced by /shipments quotes.",
      },
    },
  },
  webhooks: {
    shipmentDelivered: {
      post: {
        summary: "Shipment delivered callback",
        operationId: "onShipmentDelivered",
        description: "Triggered when the carrier confirms delivery.",
      },
    },
  },
};
