import {
  PROJECT_COLORS,
  SERVICE_COLORS,
  type ApiEndpoint,
  type ApiService,
  type ApiTreeDocument,
  type AuthType,
  type HttpMethod,
} from "../types/apitree.ts";

interface OpenApiSecurityScheme {
  type?: string;
  scheme?: string;
  in?: string;
}

interface OpenApiOperation {
  summary?: string;
  description?: string;
  operationId?: string;
  tags?: string[];
  deprecated?: boolean;
  security?: Array<Record<string, unknown>>;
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
    return op.tags[0].trim();
  }
  const seg = path
    .split("/")
    .find((part) => part && !part.startsWith("{") && !/^v\d+$/i.test(part));
  if (!seg) return "General";
  return seg.charAt(0).toUpperCase() + seg.slice(1);
}

export function isOpenApiSpec(input: unknown): boolean {
  if (!input || typeof input !== "object") return false;
  const obj = input as Record<string, unknown>;
  return (
    (typeof obj.openapi === "string" || typeof obj.swagger === "string") &&
    typeof obj.paths === "object" &&
    obj.paths !== null
  );
}

export function parseOpenApiToApiTree(
  rawSpec: unknown,
  fallbackName = "Imported API"
): ApiTreeDocument {
  if (!isOpenApiSpec(rawSpec)) {
    throw new Error(
      "Input is not a valid OpenAPI 3.x or Swagger 2.0 JSON document (missing openapi/swagger version or paths)."
    );
  }

  const doc = rawSpec as OpenApiDocument;
  const baseUrl =
    doc.servers?.[0]?.url ??
    (doc.host ? `https://${doc.host}${doc.basePath ?? ""}` : "https://api.example.com");

  const serviceByKey = new Map<string, ApiService>();
  const endpoints: ApiEndpoint[] = [];
  const pathEntries = Object.entries(doc.paths ?? {});

  for (const [path, pathItem] of pathEntries) {
    if (!pathItem || typeof pathItem !== "object") continue;
    for (const [rawMethod, op] of Object.entries(pathItem)) {
      const method = HTTP_METHOD_MAP[rawMethod.toLowerCase()];
      if (!method || !op || typeof op !== "object") continue;

      const tag = inferTag(path, op);
      const svcKey = makeSlug(tag);
      let service = serviceByKey.get(svcKey);
      if (!service) {
        const idx = serviceByKey.size;
        service = {
          id: `svc-${svcKey}`,
          name: tag,
          baseUrl,
          description: `Endpoints grouped under the "${tag}" tag.`,
          color: SERVICE_COLORS[idx % SERVICE_COLORS.length],
        };
        serviceByKey.set(svcKey, service);
      }

      const id = `ep-${makeSlug(op.operationId ?? `${method}-${path}-${endpoints.length}`)}`;
      endpoints.push({
        id,
        serviceId: service.id,
        parentId: null,
        method,
        path,
        name:
          op.summary?.trim() ||
          op.operationId?.trim() ||
          `${method} ${path}`,
        summary: op.description?.trim() || op.summary?.trim() || "",
        status: op.deprecated ? "deprecated" : "active",
        auth: detectAuth(op, doc),
        tags: op.tags,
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

  const name = doc.info?.title?.trim() || fallbackName;
  const version = doc.info?.version?.trim() || "1.0.0";
  const description =
    doc.info?.description?.trim() ||
    `Imported from OpenAPI ${doc.openapi ?? doc.swagger ?? "spec"}.`;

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
      },
      post: {
        tags: ["Shipments"],
        summary: "Create shipment",
        operationId: "createShipment",
        description: "Registers a new outbound shipment and assigns a tracking code.",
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
};
