import test from "node:test";
import assert from "node:assert/strict";
import {
  computeImpactAnalysis,
  computeTreeLayout,
  exportApiTreeToMermaid,
  validateApiTreeDocument,
} from "../src/lib/graph.ts";
import {
  isOpenApiSpec,
  parseOpenApiToApiTree,
  SAMPLE_OPENAPI_SPEC,
} from "../src/lib/openapi.ts";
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
