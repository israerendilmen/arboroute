import {
  DOCUMENT_LIMITS,
  createUniqueId,
  sanitizeBaseUrl,
  sanitizeExternalUrl,
  sanitizeHexColor,
  sanitizeText,
} from "./security.ts";
import type {
  ApiEdge,
  ApiEndpoint,
  ApiService,
  ApiTreeDocument,
  AuthType,
  CanvasFilters,
  ConnectedProject,
  EdgeRelationType,
  EndpointStatus,
  HttpMethod,
  ImpactAnalysis,
  LayoutCurve,
  LayoutNode,
  ProjectType,
  SelectionTarget,
  TreeLayout,
} from "../types/apitree.ts";

const VALID_METHODS = new Set<HttpMethod>([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "WS",
  "WEBHOOK",
]);

const VALID_STATUSES = new Set<EndpointStatus>([
  "active",
  "beta",
  "deprecated",
  "planned",
]);

const VALID_AUTH = new Set<AuthType>([
  "none",
  "bearer",
  "api-key",
  "oauth2",
  "webhook-sig",
  "internal",
]);

const VALID_RELATIONS = new Set<EdgeRelationType>([
  "calls",
  "triggers",
  "authenticates",
  "reads-from",
  "publishes",
]);

const VALID_PROJECT_TYPES = new Set<ProjectType>([
  "web",
  "mobile",
  "service",
  "cli",
  "partner",
  "cron",
]);

export function getEdgeColor(relation: EdgeRelationType): string {
  switch (relation) {
    case "calls":
      return "#38bdf8";
    case "triggers":
      return "#f59e0b";
    case "authenticates":
      return "#a78bfa";
    case "reads-from":
      return "#10b981";
    case "publishes":
      return "#f43f5e";
  }
}

export function collectUniqueTags(doc: ApiTreeDocument): string[] {
  const map = new Map<string, string>();
  for (const ep of doc.endpoints) {
    for (const raw of ep.tags ?? []) {
      const trimmed = raw.trim();
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (!map.has(lower)) map.set(lower, trimmed);
    }
  }
  return [...map.values()].sort((a, b) => a.localeCompare(b));
}

export function filterEndpoints(
  doc: ApiTreeDocument,
  filters?: CanvasFilters
): ApiEndpoint[] {
  if (!filters) return doc.endpoints;
  const q = (filters.search ?? "").trim().toLowerCase();
  const tagFilter = (filters.tag ?? "").trim().toLowerCase();
  const methodSet =
    filters.methods && filters.methods.length > 0
      ? new Set(filters.methods)
      : null;
  const statusSet =
    filters.statuses && filters.statuses.length > 0
      ? new Set(filters.statuses)
      : null;
  const projectEndpointSet = filters.projectId
    ? new Set(
        doc.projects.find((p) => p.id === filters.projectId)?.endpointIds ?? []
      )
    : null;

  const serviceNameMap = new Map(doc.services.map((s) => [s.id, s.name.toLowerCase()]));

  return doc.endpoints.filter((ep) => {
    if (filters.serviceId && ep.serviceId !== filters.serviceId) return false;
    if (methodSet && !methodSet.has(ep.method)) return false;
    if (statusSet && !statusSet.has(ep.status)) return false;
    if (projectEndpointSet && !projectEndpointSet.has(ep.id)) return false;
    if (
      tagFilter &&
      !(ep.tags ?? []).some((t) => t.trim().toLowerCase() === tagFilter)
    ) {
      return false;
    }
    if (q) {
      const hay = [
        ep.method,
        ep.path,
        ep.name,
        ep.summary,
        ep.notes ?? "",
        (ep.tags ?? []).join(" "),
        serviceNameMap.get(ep.serviceId) ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

export function computeImpactAnalysis(
  doc: ApiTreeDocument,
  target: SelectionTarget
): ImpactAnalysis {
  const highlightedEndpointIds = new Set<string>();
  const highlightedServiceIds = new Set<string>();
  const highlightedProjectIds = new Set<string>();
  const highlightedEdgeIds = new Set<string>();
  const upstreamSet = new Set<string>();
  const downstreamSet = new Set<string>();
  const affectedProjectSet = new Set<string>();

  if (!target) {
    return {
      highlightedEndpointIds,
      highlightedServiceIds,
      highlightedProjectIds,
      highlightedEdgeIds,
      upstreamEndpointIds: [],
      downstreamEndpointIds: [],
      affectedProjectIds: [],
    };
  }

  const endpointById = new Map(doc.endpoints.map((ep) => [ep.id, ep]));
  const outgoing = new Map<string, ApiEdge[]>();
  const incoming = new Map<string, ApiEdge[]>();

  for (const edge of doc.edges) {
    if (!endpointById.has(edge.fromEndpointId) || !endpointById.has(edge.toEndpointId)) {
      continue;
    }
    if (!outgoing.has(edge.fromEndpointId)) outgoing.set(edge.fromEndpointId, []);
    outgoing.get(edge.fromEndpointId)!.push(edge);
    if (!incoming.has(edge.toEndpointId)) incoming.set(edge.toEndpointId, []);
    incoming.get(edge.toEndpointId)!.push(edge);
  }

  const traverseUpstream = (seeds: string[]) => {
    const visited = new Set<string>(seeds);
    const queue = [...seeds];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const edges = incoming.get(current) ?? [];
      for (const edge of edges) {
        highlightedEdgeIds.add(edge.id);
        if (!visited.has(edge.fromEndpointId)) {
          visited.add(edge.fromEndpointId);
          upstreamSet.add(edge.fromEndpointId);
          highlightedEndpointIds.add(edge.fromEndpointId);
          const ep = endpointById.get(edge.fromEndpointId);
          if (ep) highlightedServiceIds.add(ep.serviceId);
          queue.push(edge.fromEndpointId);
        }
      }
    }
  };

  const traverseDownstream = (seeds: string[]) => {
    const visited = new Set<string>(seeds);
    const queue = [...seeds];
    while (queue.length > 0) {
      const current = queue.shift()!;
      const edges = outgoing.get(current) ?? [];
      for (const edge of edges) {
        highlightedEdgeIds.add(edge.id);
        if (!visited.has(edge.toEndpointId)) {
          visited.add(edge.toEndpointId);
          downstreamSet.add(edge.toEndpointId);
          highlightedEndpointIds.add(edge.toEndpointId);
          const ep = endpointById.get(edge.toEndpointId);
          if (ep) highlightedServiceIds.add(ep.serviceId);
          queue.push(edge.toEndpointId);
        }
      }
    }
  };

  if (target.kind === "endpoint") {
    const ep = endpointById.get(target.id);
    if (ep) {
      highlightedEndpointIds.add(ep.id);
      highlightedServiceIds.add(ep.serviceId);
      if (ep.parentId && endpointById.has(ep.parentId)) {
        highlightedEndpointIds.add(ep.parentId);
      }
      traverseUpstream([ep.id]);
      traverseDownstream([ep.id]);
      // Any project consuming this endpoint OR its direct/transitive upstream callers is impacted
      for (const project of doc.projects) {
        const usesAffected = project.endpointIds.some(
          (eid) => eid === ep.id || upstreamSet.has(eid)
        );
        if (usesAffected) {
          affectedProjectSet.add(project.id);
          highlightedProjectIds.add(project.id);
        }
      }
    }
  } else if (target.kind === "service") {
    highlightedServiceIds.add(target.id);
    const serviceEps = doc.endpoints.filter((ep) => ep.serviceId === target.id);
    const seedIds = serviceEps.map((ep) => ep.id);
    for (const id of seedIds) highlightedEndpointIds.add(id);
    traverseUpstream(seedIds);
    traverseDownstream(seedIds);
    for (const project of doc.projects) {
      if (
        project.endpointIds.some(
          (eid) => seedIds.includes(eid) || upstreamSet.has(eid)
        )
      ) {
        affectedProjectSet.add(project.id);
        highlightedProjectIds.add(project.id);
      }
    }
  } else if (target.kind === "project") {
    const project = doc.projects.find((p) => p.id === target.id);
    if (project) {
      highlightedProjectIds.add(project.id);
      affectedProjectSet.add(project.id);
      const seedIds = project.endpointIds.filter((id) => endpointById.has(id));
      for (const id of seedIds) {
        highlightedEndpointIds.add(id);
        const ep = endpointById.get(id);
        if (ep) highlightedServiceIds.add(ep.serviceId);
      }
      traverseDownstream(seedIds);
    }
  }

  return {
    highlightedEndpointIds,
    highlightedServiceIds,
    highlightedProjectIds,
    highlightedEdgeIds,
    upstreamEndpointIds: [...upstreamSet].filter(
      (id) => !(target.kind === "endpoint" && id === target.id)
    ),
    downstreamEndpointIds: [...downstreamSet].filter(
      (id) => !(target.kind === "endpoint" && id === target.id)
    ),
    affectedProjectIds: [...affectedProjectSet],
  };
}

interface OrderedEndpoint {
  endpoint: ApiEndpoint;
  depth: number;
}

function orderServiceEndpoints(endpoints: ApiEndpoint[]): OrderedEndpoint[] {
  const byId = new Map(endpoints.map((e) => [e.id, e]));
  const childrenMap = new Map<string, ApiEndpoint[]>();
  const roots: ApiEndpoint[] = [];

  for (const ep of endpoints) {
    if (ep.parentId && byId.has(ep.parentId) && ep.parentId !== ep.id) {
      if (!childrenMap.has(ep.parentId)) childrenMap.set(ep.parentId, []);
      childrenMap.get(ep.parentId)!.push(ep);
    } else {
      roots.push(ep);
    }
  }

  const ordered: OrderedEndpoint[] = [];
  const visited = new Set<string>();

  const walk = (ep: ApiEndpoint, depth: number) => {
    if (visited.has(ep.id)) return;
    visited.add(ep.id);
    ordered.push({ endpoint: ep, depth: Math.min(depth, 3) });
    const kids = childrenMap.get(ep.id) ?? [];
    for (const kid of kids) walk(kid, depth + 1);
  };

  for (const root of roots) walk(root, 0);
  // Cycle safety: append any unvisited nodes
  for (const ep of endpoints) walk(ep, 0);

  return ordered;
}

export function computeTreeLayout(
  doc: ApiTreeDocument,
  filters?: CanvasFilters
): TreeLayout {
  const visibleEndpoints = filterEndpoints(doc, filters);
  const visibleEndpointIds = new Set(visibleEndpoints.map((e) => e.id));
  const endpointsByService = new Map<string, ApiEndpoint[]>();

  for (const ep of visibleEndpoints) {
    if (!endpointsByService.has(ep.serviceId)) {
      endpointsByService.set(ep.serviceId, []);
    }
    endpointsByService.get(ep.serviceId)!.push(ep);
  }

  const hasFilter = Boolean(
    filters?.search?.trim() ||
      filters?.tag?.trim() ||
      (filters?.methods && filters.methods.length > 0) ||
      (filters?.statuses && filters.statuses.length > 0) ||
      filters?.serviceId ||
      filters?.projectId
  );

  const visibleServices = doc.services.filter((s) => {
    if (filters?.serviceId && s.id !== filters.serviceId) return false;
    if (!hasFilter) return true;
    return (endpointsByService.get(s.id)?.length ?? 0) > 0;
  });

  const visibleProjects = doc.projects.filter((p) => {
    if (filters?.projectId && p.id !== filters.projectId) return false;
    if (!hasFilter) return true;
    return p.endpointIds.some((id) => visibleEndpointIds.has(id));
  });

  // Layout geometry constants
  const padX = 48;
  const topY = 92;
  const serviceW = 244;
  const serviceH = 104;
  const endpointBaseX = padX + serviceW + 148;
  const endpointW = 316;
  const endpointH = 72;
  const indentStep = 28;
  const rowGap = 16;
  const serviceGap = 44;

  // Extra horizontal gutter between endpoints & projects for inter-endpoint dependency arcs
  const visibleEdges = doc.edges.filter(
    (e) =>
      visibleEndpointIds.has(e.fromEndpointId) &&
      visibleEndpointIds.has(e.toEndpointId)
  );
  const edgeGutter = Math.max(150, Math.min(260, 120 + visibleEdges.length * 10));
  const maxIndent = 2 * indentStep;
  const projectsX = endpointBaseX + maxIndent + endpointW + edgeGutter;
  const projectW = 236;
  const projectH = 92;
  const projectGap = 24;

  const serviceNodes: LayoutNode<ApiService>[] = [];
  const endpointNodes: LayoutNode<ApiEndpoint>[] = [];
  const endpointNodeMap = new Map<string, LayoutNode<ApiEndpoint>>();
  const serviceCurves: LayoutCurve[] = [];
  const parentCurves: LayoutCurve[] = [];

  let cursorY = topY;

  for (const service of visibleServices) {
    const rawEps = endpointsByService.get(service.id) ?? [];
    const ordered = orderServiceEndpoints(rawEps);

    const groupStartY = cursorY;
    const groupEndpointNodes: LayoutNode<ApiEndpoint>[] = [];

    if (ordered.length === 0) {
      const sy = groupStartY;
      serviceNodes.push({
        id: service.id,
        data: service,
        x: padX,
        y: sy,
        width: serviceW,
        height: serviceH,
      });
      cursorY += serviceH + serviceGap;
      continue;
    }

    for (const { endpoint, depth } of ordered) {
      const node: LayoutNode<ApiEndpoint> = {
        id: endpoint.id,
        data: endpoint,
        x: endpointBaseX + depth * indentStep,
        y: cursorY,
        width: endpointW,
        height: endpointH,
        depth,
      };
      endpointNodes.push(node);
      endpointNodeMap.set(endpoint.id, node);
      groupEndpointNodes.push(node);
      cursorY += endpointH + rowGap;
    }

    const groupEndY = cursorY - rowGap;
    const groupCenterY = (groupStartY + groupEndY) / 2;
    const serviceY = Math.max(groupStartY, groupCenterY - serviceH / 2);

    const serviceNode: LayoutNode<ApiService> = {
      id: service.id,
      data: service,
      x: padX,
      y: serviceY,
      width: serviceW,
      height: serviceH,
    };
    serviceNodes.push(serviceNode);

    const sx = serviceNode.x + serviceNode.width;
    const sy = serviceNode.y + serviceNode.height / 2;

    for (const epNode of groupEndpointNodes) {
      const parentId = epNode.data.parentId;
      const parentNode =
        parentId && parentId !== epNode.id ? endpointNodeMap.get(parentId) : undefined;

      if (parentNode && parentNode.data.serviceId === service.id) {
        const px = parentNode.x + 18;
        const py = parentNode.y + parentNode.height;
        const tx = epNode.x;
        const ty = epNode.y + epNode.height / 2;
        parentCurves.push({
          id: `parent-${parentNode.id}-${epNode.id}`,
          kind: "parent-branch",
          serviceId: service.id,
          fromEndpointId: parentNode.id,
          toEndpointId: epNode.id,
          color: service.color,
          path: `M ${px} ${py} C ${px} ${ty}, ${px + 8} ${ty}, ${tx} ${ty}`,
        });
      } else {
        const tx = epNode.x;
        const ty = epNode.y + epNode.height / 2;
        const midX = sx + (tx - sx) * 0.52;
        serviceCurves.push({
          id: `svc-${service.id}-${epNode.id}`,
          kind: "service-branch",
          serviceId: service.id,
          toEndpointId: epNode.id,
          color: service.color,
          path: `M ${sx} ${sy} C ${midX} ${sy}, ${midX} ${ty}, ${tx} ${ty}`,
        });
      }
    }

    cursorY = Math.max(groupEndY, serviceY + serviceH) + serviceGap;
  }

  const contentBottom = Math.max(
    topY + 260,
    cursorY - serviceGap + 48
  );

  // Center project column vertically relative to endpoint column
  const totalProjectHeight =
    visibleProjects.length > 0
      ? visibleProjects.length * projectH +
        (visibleProjects.length - 1) * projectGap
      : 0;
  const endpointSpanCenter = (topY + (contentBottom - 48)) / 2;
  let projY =
    visibleProjects.length > 0
      ? Math.max(topY, endpointSpanCenter - totalProjectHeight / 2)
      : topY;

  const projectNodes: LayoutNode<ConnectedProject>[] = [];
  const projectNodeMap = new Map<string, LayoutNode<ConnectedProject>>();

  for (const project of visibleProjects) {
    const pNode: LayoutNode<ConnectedProject> = {
      id: project.id,
      data: project,
      x: projectsX,
      y: projY,
      width: projectW,
      height: projectH,
    };
    projectNodes.push(pNode);
    projectNodeMap.set(project.id, pNode);
    projY += projectH + projectGap;
  }

  // Inter-endpoint dependency arcs (routed cleanly in the right gutter of the endpoint column)
  const sortedEdges = [...visibleEdges].sort((a, b) => {
    const ay = Math.abs(
      (endpointNodeMap.get(a.fromEndpointId)?.y ?? 0) -
        (endpointNodeMap.get(a.toEndpointId)?.y ?? 0)
    );
    const by = Math.abs(
      (endpointNodeMap.get(b.fromEndpointId)?.y ?? 0) -
        (endpointNodeMap.get(b.toEndpointId)?.y ?? 0)
    );
    return ay - by;
  });

  const edgeCurves: LayoutCurve[] = [];
  const gutterStart = endpointBaseX + maxIndent + endpointW;
  const laneCount = Math.max(1, sortedEdges.length);

  sortedEdges.forEach((edge, idx) => {
    const fromNode = endpointNodeMap.get(edge.fromEndpointId);
    const toNode = endpointNodeMap.get(edge.toEndpointId);
    if (!fromNode || !toNode) return;

    const laneFraction = (idx + 0.8) / (laneCount + 0.6);
    const arcX = gutterStart + 28 + laneFraction * Math.max(60, edgeGutter - 72);
    const fx = fromNode.x + fromNode.width;
    const fy = fromNode.y + fromNode.height * 0.42;
    const tx = toNode.x + toNode.width;
    const ty = toNode.y + toNode.height * 0.62;

    const color = getEdgeColor(edge.relation);
    const path = `M ${fx} ${fy} C ${arcX} ${fy}, ${arcX} ${ty}, ${tx} ${ty}`;
    // Approximate midpoint on cubic Bézier at t = 0.5
    const labelX = 0.125 * fx + 0.375 * arcX + 0.375 * arcX + 0.125 * tx;
    const labelY = 0.5 * (fy + ty);

    edgeCurves.push({
      id: edge.id,
      kind: "edge",
      fromEndpointId: edge.fromEndpointId,
      toEndpointId: edge.toEndpointId,
      relation: edge.relation,
      label: edge.label || edge.relation,
      color,
      path,
      labelX,
      labelY,
      async: edge.async,
    });
  });

  // Endpoint -> Connected Project ribbons
  const projectCurves: LayoutCurve[] = [];
  for (const project of visibleProjects) {
    const pNode = projectNodeMap.get(project.id);
    if (!pNode) continue;
    const px = pNode.x;
    const py = pNode.y + pNode.height / 2;

    for (const eid of project.endpointIds) {
      const epNode = endpointNodeMap.get(eid);
      if (!epNode) continue;
      const ex = epNode.x + epNode.width;
      const ey = epNode.y + epNode.height * 0.5;
      const midX = ex + (px - ex) * 0.58;
      projectCurves.push({
        id: `proj-${project.id}-${epNode.id}`,
        kind: "project-link",
        projectId: project.id,
        fromEndpointId: epNode.id,
        color: project.color,
        path: `M ${ex} ${ey} C ${midX} ${ey}, ${midX} ${py}, ${px} ${py}`,
      });
    }
  }

  const totalWidth = projectsX + projectW + padX;
  const totalHeight = Math.max(contentBottom, projY + 48);

  return {
    width: Number.isFinite(totalWidth) ? totalWidth : 1200,
    height: Number.isFinite(totalHeight) ? totalHeight : 600,
    columnHeaders: {
      servicesX: padX,
      endpointsX: endpointBaseX,
      projectsX,
    },
    serviceNodes,
    endpointNodes,
    projectNodes,
    serviceCurves,
    parentCurves,
    edgeCurves,
    projectCurves,
  };
}

function safeMermaidId(prefix: string, raw: string): string {
  return `${prefix}_${raw.replace(/[^a-zA-Z0-9_]/g, "_")}`;
}

function safeMermaidText(raw: string): string {
  return raw.replace(/"/g, "'").replace(/[\r\n]+/g, " ").trim();
}

export function exportApiTreeToMermaid(doc: ApiTreeDocument): string {
  const lines: string[] = ["flowchart LR"];

  for (const service of doc.services) {
    const svcId = safeMermaidId("svc", service.id);
    lines.push(`  subgraph ${svcId}["${safeMermaidText(service.name)}"]`);
    const eps = doc.endpoints.filter((e) => e.serviceId === service.id);
    for (const ep of eps) {
      const epId = safeMermaidId("ep", ep.id);
      lines.push(
        `    ${epId}["${ep.method} ${safeMermaidText(ep.path)} — ${safeMermaidText(ep.name)}"]`
      );
    }
    lines.push("  end");
  }

  const endpointIds = new Set(doc.endpoints.map((e) => e.id));

  for (const edge of doc.edges) {
    if (!endpointIds.has(edge.fromEndpointId) || !endpointIds.has(edge.toEndpointId)) {
      continue;
    }
    const from = safeMermaidId("ep", edge.fromEndpointId);
    const to = safeMermaidId("ep", edge.toEndpointId);
    const arrow = edge.async ? "-.->" : "-->";
    const lbl = safeMermaidText(edge.label || edge.relation);
    lines.push(`  ${from} ${arrow}|"${lbl}"| ${to}`);
  }

  for (const project of doc.projects) {
    const prjId = safeMermaidId("prj", project.id);
    lines.push(
      `  ${prjId}(["${safeMermaidText(project.name)} (${project.type})"])`
    );
    for (const eid of project.endpointIds) {
      if (!endpointIds.has(eid)) continue;
      lines.push(`  ${prjId} --> ${safeMermaidId("ep", eid)}`);
    }
  }

  return lines.join("\n");
}

export function validateApiTreeDocument(
  input: unknown
): { ok: true; document: ApiTreeDocument } | { ok: false; error: string } {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Document must be a JSON object." };
  }
  const obj = input as Record<string, unknown>;
  const docName = sanitizeText(obj.name, 160);
  if (!docName) {
    return { ok: false, error: "Missing required string field: name." };
  }
  if (!Array.isArray(obj.services) || !Array.isArray(obj.endpoints)) {
    return {
      ok: false,
      error: "Document must contain services and endpoints arrays.",
    };
  }
  if (obj.services.length > DOCUMENT_LIMITS.maxServices) {
    return { ok: false, error: `Too many services (max ${DOCUMENT_LIMITS.maxServices}).` };
  }
  if (obj.endpoints.length > DOCUMENT_LIMITS.maxEndpoints) {
    return { ok: false, error: `Too many endpoints (max ${DOCUMENT_LIMITS.maxEndpoints}).` };
  }

  const seenServiceIds = new Set<string>();
  const serviceIdRemap = new Map<string, string>();
  const services: ApiService[] = [];
  for (const s of obj.services) {
    if (!s || typeof s !== "object") {
      return { ok: false, error: "Each service must be an object." };
    }
    const sr = s as Record<string, unknown>;
    const rawId = sanitizeText(sr.id, 128);
    const svcName = sanitizeText(sr.name, 140);
    if (!rawId || !svcName) {
      return { ok: false, error: "Each service requires string id and name." };
    }
    const id = seenServiceIds.has(rawId)
      ? createUniqueId("svc", seenServiceIds)
      : rawId;
    seenServiceIds.add(id);
    if (!serviceIdRemap.has(rawId)) serviceIdRemap.set(rawId, id);

    services.push({
      id,
      name: svcName,
      baseUrl: sanitizeBaseUrl(sr.baseUrl),
      description: sanitizeText(sr.description, 800),
      color: sanitizeHexColor(sr.color, "#0ea5e9"),
      owner: sanitizeText(sr.owner, 120) || undefined,
    });
  }

  const seenEndpointIds = new Set<string>();
  const endpoints: ApiEndpoint[] = [];
  for (const e of obj.endpoints) {
    if (!e || typeof e !== "object") {
      return { ok: false, error: "Each endpoint must be an object." };
    }
    const er = e as Record<string, unknown>;
    const rawId = sanitizeText(er.id, 160);
    const rawServiceId = sanitizeText(er.serviceId, 128);
    const epPath = sanitizeText(er.path, 512);
    const rawMethod = sanitizeText(er.method, 16);
    if (!rawId || !rawServiceId || !epPath || !rawMethod) {
      return {
        ok: false,
        error: "Each endpoint requires string id, serviceId, method, and path.",
      };
    }
    const id = seenEndpointIds.has(rawId)
      ? createUniqueId("ep", seenEndpointIds)
      : rawId;
    seenEndpointIds.add(id);

    const upperMethod = rawMethod.toUpperCase() as HttpMethod;
    const method = VALID_METHODS.has(upperMethod) ? upperMethod : "GET";
    const status =
      typeof er.status === "string" && VALID_STATUSES.has(er.status as EndpointStatus)
        ? (er.status as EndpointStatus)
        : "active";
    const auth =
      typeof er.auth === "string" && VALID_AUTH.has(er.auth as AuthType)
        ? (er.auth as AuthType)
        : "bearer";
    const rawParentId = sanitizeText(er.parentId, 160);

    endpoints.push({
      id,
      serviceId: serviceIdRemap.get(rawServiceId) ?? rawServiceId,
      parentId: rawParentId && rawParentId !== id ? rawParentId : null,
      method,
      path: epPath,
      name: sanitizeText(er.name, 180) || epPath,
      summary: sanitizeText(er.summary, 1200),
      status,
      auth,
      rateLimit: sanitizeText(er.rateLimit, 80) || undefined,
      avgLatencyMs:
        typeof er.avgLatencyMs === "number" &&
        Number.isFinite(er.avgLatencyMs) &&
        er.avgLatencyMs >= 0
          ? Math.min(er.avgLatencyMs, 120_000)
          : undefined,
      tags: Array.isArray(er.tags)
        ? er.tags
            .filter((t): t is string => typeof t === "string")
            .slice(0, 20)
            .map((t) => sanitizeText(t, 48))
            .filter(Boolean)
        : undefined,
      requestExample: sanitizeText(er.requestExample, 8000) || undefined,
      responseExample: sanitizeText(er.responseExample, 8000) || undefined,
      notes: sanitizeText(er.notes, 2000) || undefined,
    });
  }

  // Drop dangling self/unknown parent references and repair dangling serviceId references
  for (const ep of endpoints) {
    if (!seenServiceIds.has(ep.serviceId)) {
      if (services.length === 0) {
        const fallbackSvc: ApiService = {
          id: createUniqueId("svc-default", seenServiceIds),
          name: "Default API",
          baseUrl: "/",
          description: "Auto-created fallback service for unmapped endpoints.",
          color: "#0ea5e9",
        };
        services.push(fallbackSvc);
      }
      ep.serviceId = services[0].id;
    }
    if (ep.parentId && (!seenEndpointIds.has(ep.parentId) || ep.parentId === ep.id)) {
      ep.parentId = null;
    }
  }

  const rawEdges = Array.isArray(obj.edges) ? obj.edges.slice(0, DOCUMENT_LIMITS.maxEdges) : [];
  const seenEdgeIds = new Set<string>();
  const edges: ApiEdge[] = [];
  for (const ed of rawEdges) {
    if (!ed || typeof ed !== "object") continue;
    const edr = ed as Record<string, unknown>;
    const rawId = sanitizeText(edr.id, 160);
    const fromEndpointId = sanitizeText(edr.fromEndpointId, 160);
    const toEndpointId = sanitizeText(edr.toEndpointId, 160);
    if (
      !rawId ||
      !fromEndpointId ||
      !toEndpointId ||
      fromEndpointId === toEndpointId ||
      !seenEndpointIds.has(fromEndpointId) ||
      !seenEndpointIds.has(toEndpointId)
    ) {
      continue;
    }
    const id = seenEdgeIds.has(rawId)
      ? createUniqueId("edge", seenEdgeIds)
      : rawId;
    seenEdgeIds.add(id);

    const relation =
      typeof edr.relation === "string" &&
      VALID_RELATIONS.has(edr.relation as EdgeRelationType)
        ? (edr.relation as EdgeRelationType)
        : "calls";
    edges.push({
      id,
      fromEndpointId,
      toEndpointId,
      relation,
      label: sanitizeText(edr.label, 80) || undefined,
      async: Boolean(edr.async),
    });
  }

  const rawProjects = Array.isArray(obj.projects)
    ? obj.projects.slice(0, DOCUMENT_LIMITS.maxProjects)
    : [];
  const seenProjectIds = new Set<string>();
  const projects: ConnectedProject[] = [];
  for (const p of rawProjects) {
    if (!p || typeof p !== "object") continue;
    const pr = p as Record<string, unknown>;
    const rawId = sanitizeText(pr.id, 128);
    const prjName = sanitizeText(pr.name, 140);
    if (!rawId || !prjName) continue;
    const id = seenProjectIds.has(rawId)
      ? createUniqueId("prj", seenProjectIds)
      : rawId;
    seenProjectIds.add(id);

    const type =
      typeof pr.type === "string" &&
      VALID_PROJECT_TYPES.has(pr.type as ProjectType)
        ? (pr.type as ProjectType)
        : "web";
    projects.push({
      id,
      name: prjName,
      type,
      environment: sanitizeText(pr.environment, 64) || "production",
      description: sanitizeText(pr.description, 800),
      repoUrl: sanitizeExternalUrl(pr.repoUrl),
      color: sanitizeHexColor(pr.color, "#38bdf8"),
      endpointIds: Array.isArray(pr.endpointIds)
        ? [...new Set(
            pr.endpointIds.filter(
              (eid): eid is string => typeof eid === "string" && seenEndpointIds.has(eid)
            )
          )]
        : [],
    });
  }

  return {
    ok: true,
    document: {
      id: sanitizeText(obj.id, 128) || createUniqueId("doc"),
      name: docName,
      version: sanitizeText(obj.version, 48) || "1.0.0",
      description: sanitizeText(obj.description, 1000),
      updatedAt:
        sanitizeText(obj.updatedAt, 32) || new Date().toISOString().slice(0, 10),
      services,
      endpoints,
      edges,
      projects,
    },
  };
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "workspace";
}
