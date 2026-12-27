export type HttpMethod =
  | "GET"
  | "POST"
  | "PUT"
  | "PATCH"
  | "DELETE"
  | "WS"
  | "WEBHOOK";

export type EndpointStatus = "active" | "beta" | "deprecated" | "planned";

export type AuthType =
  | "none"
  | "bearer"
  | "api-key"
  | "oauth2"
  | "webhook-sig"
  | "internal";

export type EdgeRelationType =
  | "calls"
  | "triggers"
  | "authenticates"
  | "reads-from"
  | "publishes";

export type ProjectType =
  | "web"
  | "mobile"
  | "service"
  | "cli"
  | "partner"
  | "cron";

export type Locale = "en" | "tr";
export type ThemeMode = "dark" | "light";
export type ViewMode = "graph" | "tree" | "matrix" | "audit" | "diff";

export type DiffSeverity = "breaking" | "warning" | "safe";

export type DiffChangeKind = "added" | "removed" | "modified";

export interface EndpointFieldChange {
  field: "status" | "auth" | "latency" | "rateLimit" | "name" | "summary";
  from: string;
  to: string;
  severity: DiffSeverity;
}

export interface EndpointDiffItem {
  key: string;
  kind: DiffChangeKind;
  severity: DiffSeverity;
  method: HttpMethod;
  path: string;
  name: string;
  baselineEndpointId?: string;
  currentEndpointId?: string;
  impactedProjectNames: string[];
  changes: EndpointFieldChange[];
}

export interface ApiTreeDiffReport {
  baselineName: string;
  currentName: string;
  breakingCount: number;
  warningCount: number;
  safeCount: number;
  addedCount: number;
  removedCount: number;
  modifiedCount: number;
  addedEdgesCount: number;
  removedEdgesCount: number;
  addedProjectsCount: number;
  removedProjectsCount: number;
  totalChanges: number;
  items: EndpointDiffItem[];
}

export type AuditSeverity = "critical" | "warning" | "info";

export type AuditCategory =
  | "deprecated-in-use"
  | "unauthenticated-mutation"
  | "circular-dependency"
  | "high-latency-chain"
  | "orphan-endpoint"
  | "missing-rate-limit";

export interface AuditFinding {
  id: string;
  severity: AuditSeverity;
  category: AuditCategory;
  title: string;
  description: string;
  endpointIds: string[];
  projectIds: string[];
  primaryTarget: SelectionTarget;
}

export interface ArchitectureAuditReport {
  score: number;
  grade: "A" | "B" | "C" | "D" | "F";
  counts: {
    critical: number;
    warning: number;
    info: number;
  };
  findings: AuditFinding[];
}

export interface CallChainHop {
  edgeId: string;
  fromEndpoint: ApiEndpoint;
  toEndpoint: ApiEndpoint;
  relation: EdgeRelationType;
  label?: string;
  async: boolean;
  hopDepth: number;
  latencyMs: number;
}

export interface CallChainTrace {
  rootEndpointId: string;
  rootLatencyMs: number;
  hops: CallChainHop[];
  totalSyncLatencyMs: number;
  asyncTriggeredCount: number;
}

export interface ApiService {
  id: string;
  name: string;
  baseUrl: string;
  description: string;
  color: string;
  owner?: string;
}

export interface ApiEndpoint {
  id: string;
  serviceId: string;
  parentId?: string | null;
  method: HttpMethod;
  path: string;
  name: string;
  summary: string;
  status: EndpointStatus;
  auth: AuthType;
  rateLimit?: string;
  avgLatencyMs?: number;
  tags?: string[];
  requestExample?: string;
  responseExample?: string;
  notes?: string;
}

export interface ApiEdge {
  id: string;
  fromEndpointId: string;
  toEndpointId: string;
  relation: EdgeRelationType;
  label?: string;
  async?: boolean;
}

export interface ConnectedProject {
  id: string;
  name: string;
  type: ProjectType;
  environment: string;
  description: string;
  repoUrl?: string;
  color: string;
  endpointIds: string[];
}

export interface ApiTreeDocument {
  id: string;
  name: string;
  version: string;
  description: string;
  updatedAt: string;
  services: ApiService[];
  endpoints: ApiEndpoint[];
  edges: ApiEdge[];
  projects: ConnectedProject[];
}

export type SelectionTarget =
  | { kind: "endpoint"; id: string }
  | { kind: "service"; id: string }
  | { kind: "project"; id: string }
  | null;

export interface ImpactAnalysis {
  highlightedEndpointIds: Set<string>;
  highlightedServiceIds: Set<string>;
  highlightedProjectIds: Set<string>;
  highlightedEdgeIds: Set<string>;
  upstreamEndpointIds: string[];
  downstreamEndpointIds: string[];
  affectedProjectIds: string[];
}

export interface CanvasFilters {
  search?: string;
  methods?: HttpMethod[];
  statuses?: EndpointStatus[];
  serviceId?: string | null;
  projectId?: string | null;
  tag?: string | null;
}

export interface LayoutNode<T> {
  id: string;
  data: T;
  x: number;
  y: number;
  width: number;
  height: number;
  depth?: number;
}

export interface LayoutCurve {
  id: string;
  path: string;
  kind: "service-branch" | "parent-branch" | "edge" | "project-link";
  color: string;
  serviceId?: string;
  fromEndpointId?: string;
  toEndpointId?: string;
  projectId?: string;
  relation?: EdgeRelationType;
  label?: string;
  labelX?: number;
  labelY?: number;
  async?: boolean;
}

export interface TreeLayout {
  width: number;
  height: number;
  columnHeaders: {
    servicesX: number;
    endpointsX: number;
    projectsX: number;
  };
  serviceNodes: LayoutNode<ApiService>[];
  endpointNodes: LayoutNode<ApiEndpoint>[];
  projectNodes: LayoutNode<ConnectedProject>[];
  serviceCurves: LayoutCurve[];
  parentCurves: LayoutCurve[];
  edgeCurves: LayoutCurve[];
  projectCurves: LayoutCurve[];
}

export const SERVICE_COLORS = [
  "#0ea5e9", // sky
  "#8b5cf6", // violet
  "#10b981", // emerald
  "#f59e0b", // amber
  "#f43f5e", // rose
  "#06b6d4", // cyan
  "#6366f1", // indigo
  "#ec4899", // pink
] as const;

export const PROJECT_COLORS = [
  "#38bdf8",
  "#a78bfa",
  "#34d399",
  "#fbbf24",
  "#fb7185",
  "#22d3ee",
  "#818cf8",
  "#f472b6",
] as const;
