import test from "node:test";
import assert from "node:assert/strict";
import {
  collectUniqueTags,
  computeImpactAnalysis,
  computeTreeLayout,
  exportApiTreeToMermaid,
  filterEndpoints,
  validateApiTreeDocument,
} from "../src/lib/graph.ts";
import { sanitizeDownloadFilename } from "../src/lib/download.ts";
import {
  computeApiCoverageMetrics,
  computeCallChainTrace,
  exportAuditReportToMarkdown,
  generateMigrationChecklistMarkdown,
  runArchitectureAudit,
} from "../src/lib/audit.ts";
import {
  exportApiTreeToMarkdown,
  exportApiTreeToOpenApi,
  exportApiTreeToOpenApiYaml,
  exportApiTreeToSvg,
  exportProjectMatrixToCsv,
} from "../src/lib/exporters.ts";
import { compareApiTrees, exportDiffToMarkdown } from "../src/lib/diff.ts";
import {
  isAsyncApiSpec,
  isCurlInput,
  isGraphQlSdl,
  isHarArchive,
  isPostmanCollection,
  parseAsyncApiToApiTree,
  parseCurlCommandsToApiTree,
  parseGraphQlSdlToApiTree,
  parseHarToApiTree,
  parsePostmanToApiTree,
  parseStructuredSpecText,
  SAMPLE_ASYNCAPI_YAML,
  SAMPLE_CURL_COMMANDS,
  SAMPLE_GRAPHQL_SDL,
  SAMPLE_HAR_ARCHIVE,
} from "../src/lib/importers.ts";
import {
  escapeXml,
  sanitizeExternalUrl,
  sanitizeHexColor,
} from "../src/lib/security.ts";
import {
  isOpenApiSpec,
  parseOpenApiToApiTree,
  SAMPLE_OPENAPI_SPEC,
} from "../src/lib/openapi.ts";
import {
  decodeTreeFromHash,
  encodeTreeToHash,
  generateReadmeBadgeMarkdown,
} from "../src/lib/share.ts";
import {
  escapeShellSingleQuoted,
  generateEndpointSnippet,
  generateTypeScriptTypes,
} from "../src/lib/snippets.ts";
import {
  ACME_COMMERCE_PRESET,
  FINBANK_OPEN_BANKING_PRESET,
  PRESET_DOCUMENTS,
} from "../src/data/presets.ts";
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

test("security helpers block dangerous URLs, CSS injections, and XML payloads", () => {
  assert.equal(sanitizeExternalUrl("javascript:alert(1)"), undefined);
  assert.equal(sanitizeExternalUrl("data:text/html,<script>alert(1)</script>"), undefined);
  assert.equal(sanitizeExternalUrl("vbscript:msgbox(1)"), undefined);
  assert.equal(sanitizeExternalUrl("https://github.com/org/repo"), "https://github.com/org/repo");

  assert.equal(sanitizeHexColor("red; background:url(x)"), "#0ea5e9");
  assert.equal(sanitizeHexColor("#10b981"), "#10b981");

  assert.equal(escapeXml('<script>"x"&\'y\'</script>'), "&lt;script&gt;&quot;x&quot;&amp;&apos;y&apos;&lt;/script&gt;");

  const hostile: Record<string, unknown> = {
    name: "Hostile",
    services: [
      { id: "s1", name: "S1", baseUrl: "javascript:alert(1)", color: "url(evil)" },
      { id: "s1", name: "S1 Dup", baseUrl: "//evil.com", color: "#fff" },
    ],
    endpoints: [
      { id: "e1", serviceId: "s1", method: "GET", path: "/ok", parentId: "e1" },
    ],
    edges: [
      { id: "ed1", fromEndpointId: "e1", toEndpointId: "e1", relation: "calls" },
      { id: "ed2", fromEndpointId: "e1", toEndpointId: "missing", relation: "calls" },
    ],
    projects: [
      { id: "p1", name: "App", repoUrl: "javascript:alert(1)", endpointIds: ["e1", "ghost"] },
    ],
  };
  const validated = validateApiTreeDocument(hostile);
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.equal(validated.document.services[0].baseUrl, "/");
    assert.equal(validated.document.services[0].color, "#0ea5e9");
    assert.notEqual(validated.document.services[0].id, validated.document.services[1].id);
    assert.equal(validated.document.services[1].baseUrl, "/");
    assert.equal(validated.document.endpoints[0].parentId, null);
    assert.equal(validated.document.edges.length, 0);
    assert.equal(validated.document.projects[0].repoUrl, undefined);
    assert.deepEqual(validated.document.projects[0].endpointIds, ["e1"]);
  }
});

test("parseStructuredSpecText parses OpenAPI YAML and preserves webhooks and examples", () => {
  const yamlSpec = `
openapi: "3.1.0"
info:
  title: "YAML Demo API"
  version: "1.2.0"
servers:
  - url: https://api.yaml-demo.dev/v1
paths:
  /items:
    post:
      tags: [Items]
      operationId: createItem
      summary: Create item
      requestBody:
        content:
          application/json:
            example:
              name: Widget
      responses:
        "201":
          description: Created
          content:
            application/json:
              example:
                id: itm_1
webhooks:
  itemCreated:
    post:
      summary: Item created webhook
`;
  const parsed = parseStructuredSpecText(yamlSpec);
  assert.equal(isOpenApiSpec(parsed), true);
  const doc = parseOpenApiToApiTree(parsed);
  assert.equal(doc.name, "YAML Demo API");
  const createOp = doc.endpoints.find((e) => e.path === "/items");
  assert.ok(createOp?.requestExample?.includes("Widget"));
  assert.ok(createOp?.responseExample?.includes("itm_1"));
  assert.ok(doc.endpoints.some((e) => e.method === "WEBHOOK"));
});

test("parseGraphQlSdlToApiTree converts Query, Mutation, and Subscription root types", () => {
  assert.equal(isGraphQlSdl(SAMPLE_GRAPHQL_SDL), true);
  assert.equal(isGraphQlSdl('{"openapi":"3.1.0"}'), false);

  const doc = parseGraphQlSdlToApiTree(SAMPLE_GRAPHQL_SDL, "Demo GraphQL");
  assert.equal(doc.name, "Demo GraphQL");
  assert.equal(doc.services.length, 3);
  assert.ok(doc.endpoints.some((e) => e.method === "GET" && e.path === "/graphql/me"));
  assert.ok(doc.endpoints.some((e) => e.method === "POST" && e.path === "/graphql/createProject"));
  assert.ok(doc.endpoints.some((e) => e.method === "WS" && e.path === "/graphql/deploymentUpdated"));
});

test("exportApiTreeToSvg emits valid standalone SVG and escapes XSS strings", () => {
  const doc: ApiTreeDocument = {
    id: "svg-test",
    name: '<script>alert("xss")</script>',
    version: "1.0.0",
    description: "",
    updatedAt: "2026-12-27",
    services: [{ id: "s1", name: "Core & <Auth>", baseUrl: "https://api.example.com", description: "desc", color: "#0ea5e9" }],
    endpoints: [{ id: "e1", serviceId: "s1", method: "GET", path: "/health", name: "Health <check>", summary: "", status: "active", auth: "none" }],
    edges: [],
    projects: [{ id: "p1", name: "Web", type: "web", environment: "prod", description: "", color: "#38bdf8", endpointIds: ["e1"] }],
  };
  const svg = exportApiTreeToSvg(doc, "dark");
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.endsWith("</svg>"));
  assert.ok(!svg.includes("<script>"));
  assert.ok(svg.includes("&lt;script&gt;"));
});

test("compareApiTrees detects breaking removals, auth tightening, and exports Markdown PR report", () => {
  const baseline = structuredClone(ACME_COMMERCE_PRESET);
  const current = structuredClone(ACME_COMMERCE_PRESET);
  // Remove an endpoint consumed by Storefront Web (breaking)
  current.endpoints = current.endpoints.filter((e) => e.id !== "ep-orders-list");
  // Tighten auth on /auth/login from none -> bearer (breaking)
  const login = current.endpoints.find((e) => e.id === "ep-auth-login");
  if (login) login.auth = "bearer";
  // Deprecate /users/me (warning)
  const me = current.endpoints.find((e) => e.id === "ep-users-me");
  if (me) me.status = "deprecated";
  // Add a new endpoint (safe)
  current.endpoints.push({
    id: "ep-new-stats",
    serviceId: "svc-orders",
    method: "GET",
    path: "/orders/stats",
    name: "Order stats",
    summary: "",
    status: "active",
    auth: "bearer",
  });

  const report = compareApiTrees(baseline, current);
  assert.equal(report.removedCount, 1);
  assert.equal(report.addedCount, 1);
  assert.ok(report.breakingCount >= 2);
  assert.ok(report.warningCount >= 1);

  const md = exportDiffToMarkdown(report);
  assert.ok(md.includes("### Breaking Changes"));
  assert.ok(md.includes("/orders"));
  assert.ok(md.includes("Storefront Web"));
});

test("generateEndpointSnippet escapes shell payloads and supports cURL, Fetch, Axios, Python", () => {
  assert.equal(escapeShellSingleQuoted("foo'bar\n$(evil)"), "foo'\\''bar$(evil)");

  const ep = ACME_COMMERCE_PRESET.endpoints.find((e) => e.id === "ep-orders-create")!;
  const svc = ACME_COMMERCE_PRESET.services.find((s) => s.id === ep.serviceId);

  const curl = generateEndpointSnippet(ep, svc, "curl");
  assert.ok(curl.startsWith("curl -X POST 'https://orders.acme.dev/v2/orders'"));
  assert.ok(curl.includes("Authorization: Bearer <TOKEN>"));

  const fetchCode = generateEndpointSnippet(ep, svc, "fetch");
  assert.ok(fetchCode.includes("await fetch("));
  assert.ok(fetchCode.includes("JSON.stringify("));

  const axiosCode = generateEndpointSnippet(ep, svc, "axios");
  assert.ok(axiosCode.includes("axios.request("));

  const pyCode = generateEndpointSnippet(ep, svc, "python");
  assert.ok(pyCode.includes("requests.request("));

  const wsEp = ACME_COMMERCE_PRESET.endpoints.find((e) => e.method === "WS")!;
  const wsFetch = generateEndpointSnippet(wsEp, svc, "fetch");
  assert.ok(wsFetch.includes("new WebSocket(\"wss://"));
});

test("generateTypeScriptTypes exports valid route catalog types", () => {
  const ts = generateTypeScriptTypes(FINBANK_OPEN_BANKING_PRESET);
  assert.ok(ts.includes("export type ApiServiceId ="));
  assert.ok(ts.includes("export type ConnectedProjectName ="));
  assert.ok(ts.includes("export interface ApiRouteCatalog"));
  assert.ok(ts.includes('"POST /payments/sepa-instant"'));
  assert.ok(ts.includes('"Retail Banking Web"'));
});

test("computeApiCoverageMetrics computes bounded percentages and counts", () => {
  const metrics = computeApiCoverageMetrics(FINBANK_OPEN_BANKING_PRESET);
  assert.equal(metrics.totalEndpoints, FINBANK_OPEN_BANKING_PRESET.endpoints.length);
  assert.ok(metrics.projectCoveragePct >= 0 && metrics.projectCoveragePct <= 100);
  assert.ok(metrics.docsCompletenessPct >= 0 && metrics.docsCompletenessPct <= 100);
  assert.ok((metrics.methodCounts.GET ?? 0) >= 1);
  assert.ok((metrics.authCounts.oauth2 ?? 0) >= 1);
});

test("FINBANK_OPEN_BANKING_PRESET validates cleanly and GraphQL parser handles nested braces", () => {
  const valid = validateApiTreeDocument(FINBANK_OPEN_BANKING_PRESET);
  assert.equal(valid.ok, true);
  assert.equal(PRESET_DOCUMENTS.length, 4);

  const nestedGql = `
type Query {
  # Returns user info
  viewer(filter: { role: ADMIN }): User!
}
type Mutation {
  """Update profile settings"""
  updateProfile(input: ProfileInput!): User!
}
`;
  const doc = parseGraphQlSdlToApiTree(nestedGql, "Nested GQL");
  assert.equal(doc.services.length, 2);
  assert.equal(doc.endpoints.length, 2);

  assert.throws(() => parseStructuredSpecText("a".repeat(2_000_005)));
});

test("filterEndpoints filters case-insensitively by tag and collectUniqueTags deduplicates", () => {
  const doc: ApiTreeDocument = {
    id: "tag-test",
    name: "Tag Test",
    version: "1.0.0",
    description: "",
    updatedAt: "2026-12-27",
    services: [{ id: "s1", name: "Core", baseUrl: "https://api.test", description: "", color: "#0ea5e9" }],
    endpoints: [
      { id: "e1", serviceId: "s1", method: "GET", path: "/a", name: "A", summary: "", status: "active", auth: "bearer", tags: ["PCI", "critical"] },
      { id: "e2", serviceId: "s1", method: "POST", path: "/b", name: "B", summary: "", status: "active", auth: "bearer", tags: ["pci", "public"] },
      { id: "e3", serviceId: "s1", method: "GET", path: "/c", name: "C", summary: "", status: "active", auth: "none" },
    ],
    edges: [],
    projects: [],
  };
  const tags = collectUniqueTags(doc);
  assert.deepEqual(tags, ["critical", "PCI", "public"]);

  const filtered = filterEndpoints(doc, { tag: "pci" });
  assert.equal(filtered.length, 2);

  const combined = filterEndpoints(doc, { tag: "CRITICAL", search: "/a" });
  assert.equal(combined.length, 1);
  assert.equal(combined[0].id, "e1");
});

test("exportApiTreeToOpenApiYaml round-trips cleanly via parseStructuredSpecText", () => {
  const yamlOut = exportApiTreeToOpenApiYaml(ACME_COMMERCE_PRESET);
  assert.ok(yamlOut.includes("openapi: 3.1.0"));
  assert.ok(yamlOut.includes("paths:"));

  const parsed = parseStructuredSpecText(yamlOut);
  assert.equal(isOpenApiSpec(parsed), true);
  const roundTripped = parseOpenApiToApiTree(parsed);
  assert.equal(roundTripped.name, ACME_COMMERCE_PRESET.name);
  assert.ok(roundTripped.endpoints.length >= 10);
});

test("sanitizeDownloadFilename strips path traversal, slashes, and control characters", () => {
  assert.equal(sanitizeDownloadFilename("../../etc/passwd"), "etc-passwd");
  assert.equal(sanitizeDownloadFilename("arboroute:my/diagram?.png"), "arboroute-my-diagram-.png");
  assert.equal(sanitizeDownloadFilename("bad\u0000name\n.svg"), "badname.svg");
  assert.equal(sanitizeDownloadFilename("///..."), "arboroute-export");
  assert.equal(sanitizeDownloadFilename("clean-name_v0.9.yaml"), "clean-name_v0.9.yaml");
});

test("generateReadmeBadgeMarkdown escapes Shields.io tokens and blocks unsafe links", () => {
  const badge = generateReadmeBadgeMarkdown(
    "Acme-API v2 [prod] (main)",
    "https://arboroute.vercel.app/studio#tree=z.abc)"
  );
  assert.ok(badge.startsWith("[![View Acme-API v2 prod main in ArboRoute]("));
  assert.ok(badge.includes("https://img.shields.io/badge/ArboRoute-Acme--API"));
  assert.ok(badge.includes("https://arboroute.vercel.app/studio#tree=z.abc%29)"));

  const fallback = generateReadmeBadgeMarkdown("", "javascript:alert(1)");
  assert.ok(fallback.includes("View API Topology in ArboRoute"));
  assert.ok(fallback.endsWith("](https://arboroute.vercel.app/studio)"));
});

test("parseAsyncApiToApiTree parses AsyncAPI 3.0 YAML and infers async pub/sub edges", () => {
  const parsed = parseStructuredSpecText(SAMPLE_ASYNCAPI_YAML);
  assert.equal(isAsyncApiSpec(parsed), true);
  assert.equal(isAsyncApiSpec(SAMPLE_OPENAPI_SPEC), false);

  const doc = parseAsyncApiToApiTree(parsed);
  assert.equal(doc.name, "PulseEvents Streaming API");
  assert.equal(doc.endpoints.length, 3);
  assert.ok(doc.edges.length >= 1);
  assert.equal(doc.edges[0].async, true);
  assert.equal(doc.edges[0].relation, "publishes");
  assert.ok(doc.endpoints.some((e) => e.requestExample?.includes("ord_901")));
});

test("parseHarToApiTree skips static assets, normalizes dynamic IDs, and averages latency", () => {
  assert.equal(isHarArchive(SAMPLE_HAR_ARCHIVE), true);
  assert.equal(isHarArchive(SAMPLE_OPENAPI_SPEC), false);

  const doc = parseHarToApiTree(SAMPLE_HAR_ARCHIVE, "Shop Capture");
  assert.equal(doc.services.length, 1);
  // /products, /products/{id} (deduped 101 & 204), /cart/items — app.bundle.js skipped
  assert.equal(doc.endpoints.length, 3);
  const detail = doc.endpoints.find((e) => e.path === "/v1/products/{id}");
  assert.ok(detail);
  assert.equal(detail!.avgLatencyMs, 81);
  assert.equal(detail!.auth, "bearer");
  assert.ok(detail!.parentId, "Expected /v1/products/{id} to infer parent /v1/products");
});

test("generateEndpointSnippet emits valid Python literals and Go net/http code", () => {
  const ep = {
    id: "ep-py-go",
    serviceId: "svc-test",
    method: "POST" as const,
    path: "/flags",
    name: "Update flag",
    summary: "",
    status: "active" as const,
    auth: "bearer" as const,
    requestExample: '{"enabled":true,"deleted":false,"note":null}',
  };
  const svc = {
    id: "svc-test",
    name: "Flags",
    baseUrl: "https://flags.example.com/v1",
    description: "",
    color: "#0ea5e9",
  };

  const py = generateEndpointSnippet(ep, svc, "python");
  assert.ok(py.includes('"enabled": True'));
  assert.ok(py.includes('"deleted": False'));
  assert.ok(py.includes('"note": None'));
  assert.ok(!py.includes(": true"));

  const go = generateEndpointSnippet(ep, svc, "go");
  assert.ok(go.includes('http.NewRequest("POST", "https://flags.example.com/v1/flags"'));
  assert.ok(go.includes("defer resp.Body.Close()"));
  assert.ok(go.includes("Authorization"));
});

test("exportProjectMatrixToCsv quotes fields and neutralizes formula injection", () => {
  const doc: ApiTreeDocument = {
    id: "csv-test",
    name: "CSV Test",
    version: "1.0.0",
    description: "",
    updatedAt: "2027-01-01",
    services: [{ id: "s1", name: "=CMD|'/C calc'!A0", baseUrl: "/", description: "", color: "#0ea5e9" }],
    endpoints: [
      { id: "e1", serviceId: "s1", method: "GET", path: "/a", name: 'Hello, "World"', summary: "", status: "active", auth: "bearer", avgLatencyMs: 25 },
    ],
    edges: [],
    projects: [
      { id: "p1", name: "Web App", type: "web", environment: "prod", description: "", color: "#38bdf8", endpointIds: ["e1"] },
    ],
  };
  const csv = exportProjectMatrixToCsv(doc);
  assert.ok(csv.includes("'=CMD|'/C calc'!A0"));
  assert.ok(csv.includes('"Hello, ""World"""'));
  assert.ok(csv.endsWith(",YES"));
});

test("exportAuditReportToMarkdown produces structured governance summary", () => {
  const report = runArchitectureAudit(ACME_COMMERCE_PRESET);
  const md = exportAuditReportToMarkdown(ACME_COMMERCE_PRESET, report);
  assert.ok(md.includes("# Architecture Health Audit — Acme Commerce Cloud"));
  assert.ok(md.includes(`Grade ${report.grade}`));
  assert.ok(md.includes("Project Coverage:"));
});

test("validateApiTreeDocument repairs dangling serviceId and diff normalizes trailing slashes", () => {
  const raw = {
    name: "Dangling Svc",
    services: [],
    endpoints: [
      { id: "e1", serviceId: "missing-svc", method: "GET", path: "/items/" },
    ],
    edges: [],
    projects: [],
  };
  const res = validateApiTreeDocument(raw);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.document.services.length, 1);
    assert.equal(res.document.endpoints[0].serviceId, res.document.services[0].id);

    const other: ApiTreeDocument = {
      ...structuredClone(res.document),
      endpoints: [{ ...res.document.endpoints[0], path: "/items" }],
    };
    const diff = compareApiTrees(res.document, other);
    assert.equal(diff.removedCount, 0);
    assert.equal(diff.addedCount, 0);
  }
});

test("parsePostmanToApiTree stops gracefully on deeply nested folder chains", () => {
  let node: Record<string, unknown> = {
    name: "Deep leaf",
    request: { method: "GET", url: "https://api.test.dev/leaf" },
  };
  for (let i = 0; i < 30; i++) {
    node = { name: `Level ${i}`, item: [node] };
  }
  const collection = {
    info: {
      name: "Deeply Nested",
      schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
    },
    item: [node],
  };
  const doc = parsePostmanToApiTree(collection);
  assert.equal(doc.endpoints.length, 0);
});
