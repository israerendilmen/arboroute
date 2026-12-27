import test from "node:test";
import assert from "node:assert/strict";
import {
  computeImpactAnalysis,
  computeTreeLayout,
  exportApiTreeToMermaid,
  validateApiTreeDocument,
} from "../src/lib/graph.ts";
import {
  computeCallChainTrace,
  generateMigrationChecklistMarkdown,
  runArchitectureAudit,
} from "../src/lib/audit.ts";
import {
  exportApiTreeToMarkdown,
  exportApiTreeToOpenApi,
} from "../src/lib/exporters.ts";
import {
  isCurlInput,
  isPostmanCollection,
  parseCurlCommandsToApiTree,
  parsePostmanToApiTree,
  SAMPLE_CURL_COMMANDS,
} from "../src/lib/importers.ts";
import {
  isOpenApiSpec,
  parseOpenApiToApiTree,
  SAMPLE_OPENAPI_SPEC,
} from "../src/lib/openapi.ts";
import { decodeTreeFromHash, encodeTreeToHash } from "../src/lib/share.ts";
import { ACME_COMMERCE_PRESET, PRESET_DOCUMENTS } from "../src/data/presets.ts";
import type { ApiTreeDocument } from "../src/types/apitree.ts";

test("computeImpactAnalysis traces upstream, downstream, and impacted projects", () => {
  const impact = computeImpactAnalysis(ACME_COMMERCE_PRESET, {
    kind: "endpoint",
    id: "ep-pay-capture",
  });

  assert.ok(impact.highlightedEndpointIds.has("ep-pay-capture"));
  // Orders create calls payment capture (upstream)
  assert.ok(impact.upstreamEndpointIds.includes("ep-orders-create"));
  // Payment capture reads wallet balance (downstream)
  assert.ok(impact.downstreamEndpointIds.includes("ep-wallet-balance"));
  // Storefront Web & Mobile App call POST /orders so they are impacted indirectly
  assert.ok(impact.affectedProjectIds.includes("prj-storefront"));
  assert.ok(impact.affectedProjectIds.includes("prj-mobile"));
  // Partner SDK only calls GET /orders and legacy lookup
  assert.ok(!impact.affectedProjectIds.includes("prj-partner-sdk"));
});

test("computeImpactAnalysis handles cyclic edges safely", () => {
  const cyclic: ApiTreeDocument = {
    id: "cyclic",
    name: "Cyclic",
    version: "1.0.0",
    description: "",
    updatedAt: "2026-12-27",
    services: [{ id: "s1", name: "S1", baseUrl: "/", description: "", color: "#000" }],
    endpoints: [
      { id: "a", serviceId: "s1", method: "GET", path: "/a", name: "A", summary: "", status: "active", auth: "none" },
      { id: "b", serviceId: "s1", method: "GET", path: "/b", name: "B", summary: "", status: "active", auth: "none" },
    ],
    edges: [
      { id: "e1", fromEndpointId: "a", toEndpointId: "b", relation: "calls" },
      { id: "e2", fromEndpointId: "b", toEndpointId: "a", relation: "calls" },
    ],
    projects: [],
  };
  const impact = computeImpactAnalysis(cyclic, { kind: "endpoint", id: "a" });
  assert.ok(impact.highlightedEndpointIds.has("a"));
  assert.ok(impact.highlightedEndpointIds.has("b"));
  assert.ok(impact.highlightedEdgeIds.has("e1"));
  assert.ok(impact.highlightedEdgeIds.has("e2"));
});

test("computeImpactAnalysis supports service and project selection", () => {
  const svcImpact = computeImpactAnalysis(ACME_COMMERCE_PRESET, {
    kind: "service",
    id: "svc-orders",
  });
  assert.ok(svcImpact.highlightedServiceIds.has("svc-orders"));
  assert.ok(svcImpact.affectedProjectIds.includes("prj-storefront"));
  assert.ok(svcImpact.affectedProjectIds.includes("prj-partner-sdk"));

  const prjImpact = computeImpactAnalysis(ACME_COMMERCE_PRESET, {
    kind: "project",
    id: "prj-partner-sdk",
  });
  assert.ok(prjImpact.highlightedProjectIds.has("prj-partner-sdk"));
  assert.ok(prjImpact.highlightedEndpointIds.has("ep-orders-legacy"));
  assert.ok(prjImpact.highlightedServiceIds.has("svc-orders"));
});

test("computeTreeLayout returns finite coordinates for all presets and empty documents", () => {
  for (const preset of PRESET_DOCUMENTS) {
    const layout = computeTreeLayout(preset);
    assert.ok(Number.isFinite(layout.width) && layout.width > 0);
    assert.ok(Number.isFinite(layout.height) && layout.height > 0);
    assert.equal(layout.serviceNodes.length, preset.services.length);
    assert.equal(layout.endpointNodes.length, preset.endpoints.length);
    assert.equal(layout.projectNodes.length, preset.projects.length);
    for (const n of layout.endpointNodes) {
      assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y));
    }
  }

  const empty: ApiTreeDocument = {
    id: "empty",
    name: "Empty",
    version: "0.1.0",
    description: "",
    updatedAt: "2026-12-27",
    services: [],
    endpoints: [],
    edges: [],
    projects: [],
  };
  const emptyLayout = computeTreeLayout(empty);
  assert.ok(Number.isFinite(emptyLayout.width) && emptyLayout.width > 0);
  assert.ok(Number.isFinite(emptyLayout.height) && emptyLayout.height > 0);
});

test("parseOpenApiToApiTree converts OpenAPI 3.1 spec with tags, hierarchy, and auth", () => {
  assert.equal(isOpenApiSpec(SAMPLE_OPENAPI_SPEC), true);
  assert.equal(isOpenApiSpec({ name: "not-openapi" }), false);

  const doc = parseOpenApiToApiTree(SAMPLE_OPENAPI_SPEC);
  assert.equal(doc.name, "TrackFlow Logistics API");
  assert.equal(doc.version, "2.1.0");
  assert.equal(doc.services.length, 3);
  assert.ok(doc.endpoints.length >= 6);

  const detail = doc.endpoints.find((e) => e.path === "/shipments/{id}");
  const label = doc.endpoints.find((e) => e.path === "/shipments/{id}/label");
  assert.ok(detail?.parentId, "Expected /shipments/{id} to infer parent /shipments");
  assert.equal(label?.parentId, detail?.id, "Expected /label to infer parent /shipments/{id}");

  const webhook = doc.endpoints.find((e) => e.path === "/webhooks");
  assert.equal(webhook?.auth, "api-key");

  const legacy = doc.endpoints.find((e) => e.path === "/legacy/rates");
  assert.equal(legacy?.status, "deprecated");
});

test("exportApiTreeToMermaid emits valid flowchart LR output", () => {
  const mermaid = exportApiTreeToMermaid(ACME_COMMERCE_PRESET);
  assert.ok(mermaid.startsWith("flowchart LR"));
  assert.ok(mermaid.includes('subgraph svc_svc_identity["Identity API"]'));
  assert.ok(mermaid.includes("Storefront Web"));
  assert.ok(mermaid.includes("-.->"));
});

test("validateApiTreeDocument validates native documents and rejects malformed input", () => {
  const valid = validateApiTreeDocument(ACME_COMMERCE_PRESET);
  assert.equal(valid.ok, true);

  const invalid1 = validateApiTreeDocument(null);
  assert.equal(invalid1.ok, false);

  const invalid2 = validateApiTreeDocument({ name: "Missing arrays" });
  assert.equal(invalid2.ok, false);
});

test("runArchitectureAudit detects deprecated-in-use, circular dependencies, and unauthenticated mutations", () => {
  const acmeAudit = runArchitectureAudit(ACME_COMMERCE_PRESET);
  assert.ok(acmeAudit.score >= 0 && acmeAudit.score <= 100);
  assert.ok(["A", "B", "C", "D", "F"].includes(acmeAudit.grade));
  assert.ok(
    acmeAudit.findings.some(
      (f) => f.category === "deprecated-in-use" && f.endpointIds.includes("ep-orders-legacy")
    ),
    "Expected deprecated legacy order lookup consumed by Partner SDK to be flagged"
  );

  const problematic: ApiTreeDocument = {
    id: "prob",
    name: "Problematic API",
    version: "1.0.0",
    description: "",
    updatedAt: "2026-12-27",
    services: [{ id: "s1", name: "S1", baseUrl: "/", description: "", color: "#0ea5e9" }],
    endpoints: [
      { id: "a", serviceId: "s1", method: "POST", path: "/items", name: "Create", summary: "", status: "active", auth: "none", avgLatencyMs: 250 },
      { id: "b", serviceId: "s1", method: "POST", path: "/sync", name: "Sync", summary: "", status: "active", auth: "internal", avgLatencyMs: 250 },
    ],
    edges: [
      { id: "e1", fromEndpointId: "a", toEndpointId: "b", relation: "calls" },
      { id: "e2", fromEndpointId: "b", toEndpointId: "a", relation: "calls" },
    ],
    projects: [],
  };
  const probAudit = runArchitectureAudit(problematic);
  assert.ok(probAudit.findings.some((f) => f.category === "circular-dependency"));
  assert.ok(probAudit.findings.some((f) => f.category === "unauthenticated-mutation"));
  assert.ok(probAudit.findings.some((f) => f.category === "high-latency-chain"));
});

test("computeCallChainTrace and generateMigrationChecklistMarkdown produce rich diagnostics", () => {
  const trace = computeCallChainTrace(ACME_COMMERCE_PRESET, "ep-orders-create");
  assert.ok(trace.hops.length >= 3);
  assert.ok(trace.totalSyncLatencyMs > 0);
  assert.ok(trace.asyncTriggeredCount >= 1);

  const md = generateMigrationChecklistMarkdown(ACME_COMMERCE_PRESET, "ep-orders-legacy");
  assert.ok(md.includes("Partner SDK"));
  assert.ok(md.includes("GET /v1/orders/lookup"));
  assert.ok(md.includes("- [ ]"));
});

test("parsePostmanToApiTree converts Postman v2.1 collections into ApiTree documents", () => {
  const samplePostman = {
    info: {
      name: "Demo Store Collection",
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: [
      {
        name: "Products",
        item: [
          {
            name: "List products",
            request: {
              method: "GET",
              url: "https://api.store.dev/v1/products",
              auth: { type: "bearer" },
            },
          },
          {
            name: "Get product",
            request: {
              method: "GET",
              url: "https://api.store.dev/v1/products/:id",
              auth: { type: "bearer" },
            },
          },
        ],
      },
    ],
  };

  assert.equal(isPostmanCollection(samplePostman), true);
  assert.equal(isPostmanCollection(SAMPLE_OPENAPI_SPEC), false);

  const doc = parsePostmanToApiTree(samplePostman);
  assert.equal(doc.name, "Demo Store Collection");
  assert.equal(doc.services.length, 1);
  assert.equal(doc.endpoints.length, 2);
  const detail = doc.endpoints.find((e) => e.path === "/v1/products/{id}");
  assert.ok(detail?.parentId, "Expected /v1/products/{id} to infer parent /v1/products");
  assert.equal(detail?.auth, "bearer");
});

test("parseCurlCommandsToApiTree parses multi-command cURL input", () => {
  assert.equal(isCurlInput(SAMPLE_CURL_COMMANDS), true);
  assert.equal(isCurlInput('{"openapi":"3.1.0"}'), false);

  const doc = parseCurlCommandsToApiTree(SAMPLE_CURL_COMMANDS);
  assert.equal(doc.services.length, 2);
  assert.equal(doc.endpoints.length, 4);
  assert.ok(doc.endpoints.some((e) => e.method === "POST" && e.auth === "api-key"));
  assert.ok(doc.endpoints.some((e) => e.requestExample?.includes("PRO-1")));
});

test("exportApiTreeToOpenApi round-trips cleanly and exportApiTreeToMarkdown includes diagram & tables", () => {
  const openApiJson = exportApiTreeToOpenApi(ACME_COMMERCE_PRESET);
  const parsed = JSON.parse(openApiJson);
  assert.equal(parsed.openapi, "3.1.0");
  assert.equal(isOpenApiSpec(parsed), true);

  const roundTripped = parseOpenApiToApiTree(parsed);
  assert.equal(roundTripped.name, ACME_COMMERCE_PRESET.name);
  assert.ok(roundTripped.endpoints.length >= 10);

  const md = exportApiTreeToMarkdown(ACME_COMMERCE_PRESET);
  assert.ok(md.includes("```mermaid"));
  assert.ok(md.includes("## Endpoint Catalog"));
  assert.ok(md.includes("Storefront Web"));
});

test("encodeTreeToHash and decodeTreeFromHash round-trip cleanly", async () => {
  const token = await encodeTreeToHash(ACME_COMMERCE_PRESET);
  assert.ok(token.startsWith("z.") || token.startsWith("u."));

  const decoded = await decodeTreeFromHash(`#tree=${token}`);
  assert.ok(decoded !== null);
  assert.equal(decoded!.id, ACME_COMMERCE_PRESET.id);
  assert.equal(decoded!.endpoints.length, ACME_COMMERCE_PRESET.endpoints.length);
  assert.equal(decoded!.edges.length, ACME_COMMERCE_PRESET.edges.length);

  const bad = await decodeTreeFromHash("z.invalid-garbage");
  assert.equal(bad, null);
});
