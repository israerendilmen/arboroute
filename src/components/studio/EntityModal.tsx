"use client";

import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import {
  createUniqueId,
  sanitizeBaseUrl,
  sanitizeExternalUrl,
  sanitizeText,
} from "@/lib/security";
import {
  PROJECT_COLORS,
  SERVICE_COLORS,
  type ApiEdge,
  type ApiEndpoint,
  type ApiService,
  type ApiTreeDocument,
  type AuthType,
  type ConnectedProject,
  type EdgeRelationType,
  type EndpointStatus,
  type HttpMethod,
  type ProjectType,
} from "@/types/apitree";

export type ModalRequest =
  | { kind: "service"; editing?: ApiService }
  | { kind: "endpoint"; editing?: ApiEndpoint; defaultServiceId?: string }
  | { kind: "edge"; editing?: ApiEdge; defaultFromId?: string }
  | { kind: "project"; editing?: ConnectedProject }
  | { kind: "workspace" };

interface EntityModalProps {
  request: ModalRequest;
  document: ApiTreeDocument;
  onClose: () => void;
  onSaveService: (svc: ApiService, isEdit: boolean) => void;
  onSaveEndpoint: (ep: ApiEndpoint, isEdit: boolean) => void;
  onSaveEdge: (edge: ApiEdge, isEdit: boolean) => void;
  onSaveProject: (prj: ConnectedProject, isEdit: boolean) => void;
  onSaveWorkspaceMeta?: (meta: {
    name: string;
    version: string;
    description: string;
  }) => void;
}

const METHODS: HttpMethod[] = [
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "WS",
  "WEBHOOK",
];
const STATUSES: EndpointStatus[] = ["active", "beta", "deprecated", "planned"];
const AUTHS: AuthType[] = [
  "none",
  "bearer",
  "api-key",
  "oauth2",
  "webhook-sig",
  "internal",
];
const RELATIONS: EdgeRelationType[] = [
  "calls",
  "triggers",
  "authenticates",
  "reads-from",
  "publishes",
];
const PROJECT_TYPES: ProjectType[] = [
  "web",
  "mobile",
  "service",
  "cli",
  "partner",
  "cron",
];

const inputCls =
  "w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100";

export function EntityModal({
  request,
  document: doc,
  onClose,
  onSaveService,
  onSaveEndpoint,
  onSaveEdge,
  onSaveProject,
  onSaveWorkspaceMeta,
}: EntityModalProps) {
  const { t } = useApp();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Service fields
  const [svcName, setSvcName] = useState(
    request.kind === "service" ? request.editing?.name ?? "" : ""
  );
  const [svcBaseUrl, setSvcBaseUrl] = useState(
    request.kind === "service"
      ? request.editing?.baseUrl ?? "https://api.example.com/v1"
      : "https://api.example.com/v1"
  );
  const [svcOwner, setSvcOwner] = useState(
    request.kind === "service" ? request.editing?.owner ?? "" : ""
  );
  const [svcDesc, setSvcDesc] = useState(
    request.kind === "service" ? request.editing?.description ?? "" : ""
  );
  const [svcColor, setSvcColor] = useState(
    request.kind === "service"
      ? request.editing?.color ?? SERVICE_COLORS[doc.services.length % SERVICE_COLORS.length]
      : SERVICE_COLORS[0]
  );

  // Endpoint fields
  const [epServiceId, setEpServiceId] = useState(
    request.kind === "endpoint"
      ? request.editing?.serviceId ?? request.defaultServiceId ?? doc.services[0]?.id ?? ""
      : doc.services[0]?.id ?? ""
  );
  const [epParentId, setEpParentId] = useState(
    request.kind === "endpoint" ? request.editing?.parentId ?? "" : ""
  );
  const [epMethod, setEpMethod] = useState<HttpMethod>(
    request.kind === "endpoint" ? request.editing?.method ?? "GET" : "GET"
  );
  const [epPath, setEpPath] = useState(
    request.kind === "endpoint" ? request.editing?.path ?? "/" : "/"
  );
  const [epName, setEpName] = useState(
    request.kind === "endpoint" ? request.editing?.name ?? "" : ""
  );
  const [epSummary, setEpSummary] = useState(
    request.kind === "endpoint" ? request.editing?.summary ?? "" : ""
  );
  const [epStatus, setEpStatus] = useState<EndpointStatus>(
    request.kind === "endpoint" ? request.editing?.status ?? "active" : "active"
  );
  const [epAuth, setEpAuth] = useState<AuthType>(
    request.kind === "endpoint" ? request.editing?.auth ?? "bearer" : "bearer"
  );
  const [epRateLimit, setEpRateLimit] = useState(
    request.kind === "endpoint" ? request.editing?.rateLimit ?? "" : ""
  );
  const [epLatency, setEpLatency] = useState(
    request.kind === "endpoint" && request.editing?.avgLatencyMs
      ? String(request.editing.avgLatencyMs)
      : ""
  );
  const [epNotes, setEpNotes] = useState(
    request.kind === "endpoint" ? request.editing?.notes ?? "" : ""
  );
  const [epTags, setEpTags] = useState(
    request.kind === "endpoint" ? (request.editing?.tags ?? []).join(", ") : ""
  );
  const [epReqExample, setEpReqExample] = useState(
    request.kind === "endpoint" ? request.editing?.requestExample ?? "" : ""
  );
  const [epResExample, setEpResExample] = useState(
    request.kind === "endpoint" ? request.editing?.responseExample ?? "" : ""
  );
  const [edgeError, setEdgeError] = useState<string | null>(null);

  const checkJson = (raw: string): "empty" | "valid" | "invalid" => {
    const trimmed = raw.trim();
    if (!trimmed) return "empty";
    try {
      JSON.parse(trimmed);
      return "valid";
    } catch {
      return "invalid";
    }
  };

  const formatJsonField = (
    raw: string,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    try {
      setter(JSON.stringify(JSON.parse(trimmed), null, 2));
    } catch {
      // leave invalid JSON untouched so user can fix it
    }
  };

  const reqJsonState = checkJson(epReqExample);
  const resJsonState = checkJson(epResExample);

  // Edge fields
  const [edgeFrom, setEdgeFrom] = useState(
    request.kind === "edge"
      ? request.editing?.fromEndpointId ?? request.defaultFromId ?? doc.endpoints[0]?.id ?? ""
      : ""
  );
  const [edgeTo, setEdgeTo] = useState(
    request.kind === "edge"
      ? request.editing?.toEndpointId ??
          doc.endpoints.find((e) => e.id !== request.defaultFromId)?.id ??
          doc.endpoints[0]?.id ??
          ""
      : ""
  );
  const [edgeRelation, setEdgeRelation] = useState<EdgeRelationType>(
    request.kind === "edge" ? request.editing?.relation ?? "calls" : "calls"
  );
  const [edgeLabel, setEdgeLabel] = useState(
    request.kind === "edge" ? request.editing?.label ?? "" : ""
  );
  const [edgeAsync, setEdgeAsync] = useState(
    request.kind === "edge" ? Boolean(request.editing?.async) : false
  );

  // Workspace metadata fields
  const [wsName, setWsName] = useState(doc.name);
  const [wsVersion, setWsVersion] = useState(doc.version);
  const [wsDesc, setWsDesc] = useState(doc.description);

  // Project fields
  const [prjName, setPrjName] = useState(
    request.kind === "project" ? request.editing?.name ?? "" : ""
  );
  const [prjType, setPrjType] = useState<ProjectType>(
    request.kind === "project" ? request.editing?.type ?? "web" : "web"
  );
  const [prjEnv, setPrjEnv] = useState(
    request.kind === "project"
      ? request.editing?.environment ?? "production"
      : "production"
  );
  const [prjDesc, setPrjDesc] = useState(
    request.kind === "project" ? request.editing?.description ?? "" : ""
  );
  const [prjRepo, setPrjRepo] = useState(
    request.kind === "project" ? request.editing?.repoUrl ?? "" : ""
  );
  const [prjColor, setPrjColor] = useState(
    request.kind === "project"
      ? request.editing?.color ?? PROJECT_COLORS[doc.projects.length % PROJECT_COLORS.length]
      : PROJECT_COLORS[0]
  );

  const title =
    request.kind === "workspace"
      ? t.studio.workspaceMeta.title
      : request.kind === "service"
        ? request.editing
          ? t.studio.modal.serviceTitleEdit
          : t.studio.modal.serviceTitleNew
        : request.kind === "endpoint"
          ? request.editing
            ? t.studio.modal.endpointTitleEdit
            : t.studio.modal.endpointTitleNew
          : request.kind === "edge"
            ? request.editing
              ? t.studio.modal.edgeTitleEdit
              : t.studio.modal.edgeTitleNew
            : request.editing
              ? t.studio.modal.projectTitleEdit
              : t.studio.modal.projectTitleNew;

  const isEditing =
    request.kind === "workspace" ||
    ((request.kind === "service" ||
      request.kind === "endpoint" ||
      request.kind === "edge" ||
      request.kind === "project") &&
      Boolean(request.editing));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (request.kind === "workspace") {
      if (!wsName.trim()) return;
      onSaveWorkspaceMeta?.({
        name: sanitizeText(wsName, 160) || doc.name,
        version: sanitizeText(wsVersion, 48) || "1.0.0",
        description: sanitizeText(wsDesc, 1000),
      });
    } else if (request.kind === "service") {
      if (!svcName.trim()) return;
      onSaveService(
        {
          id: request.editing?.id ?? createUniqueId("svc"),
          name: svcName.trim(),
          baseUrl: sanitizeBaseUrl(svcBaseUrl),
          owner: svcOwner.trim() || undefined,
          description: svcDesc.trim(),
          color: svcColor,
        },
        Boolean(request.editing)
      );
    } else if (request.kind === "endpoint") {
      if (!epPath.trim() || !epServiceId) return;
      const lat = epLatency.trim() ? Number(epLatency) : undefined;
      const seenTag = new Set<string>();
      const normalizedTags: string[] = [];
      for (const rawTag of epTags.split(",")) {
        const cleaned = sanitizeText(rawTag, 40);
        if (!cleaned) continue;
        const lower = cleaned.toLowerCase();
        if (seenTag.has(lower)) continue;
        seenTag.add(lower);
        normalizedTags.push(cleaned);
        if (normalizedTags.length >= 12) break;
      }
      onSaveEndpoint(
        {
          id: request.editing?.id ?? createUniqueId("ep"),
          serviceId: epServiceId,
          parentId: epParentId || null,
          method: epMethod,
          path: epPath.trim(),
          name: epName.trim() || `${epMethod} ${epPath.trim()}`,
          summary: epSummary.trim(),
          status: epStatus,
          auth: epAuth,
          rateLimit: epRateLimit.trim() || undefined,
          avgLatencyMs: lat && Number.isFinite(lat) ? lat : undefined,
          notes: epNotes.trim() || undefined,
          requestExample: epReqExample.trim() || undefined,
          responseExample: epResExample.trim() || undefined,
          tags: normalizedTags.length > 0 ? normalizedTags : undefined,
        },
        Boolean(request.editing)
      );
    } else if (request.kind === "edge") {
      if (!edgeFrom || !edgeTo || edgeFrom === edgeTo) return;
      const duplicate = doc.edges.some(
        (ed) =>
          ed.id !== request.editing?.id &&
          ed.fromEndpointId === edgeFrom &&
          ed.toEndpointId === edgeTo &&
          ed.relation === edgeRelation
      );
      if (duplicate) {
        setEdgeError(t.studio.modal.duplicateEdgeError);
        return;
      }
      setEdgeError(null);
      onSaveEdge(
        {
          id: request.editing?.id ?? createUniqueId("edge"),
          fromEndpointId: edgeFrom,
          toEndpointId: edgeTo,
          relation: edgeRelation,
          label: edgeLabel.trim() || undefined,
          async: edgeAsync,
        },
        Boolean(request.editing)
      );
    } else {
      if (!prjName.trim()) return;
      const safeRepo = sanitizeExternalUrl(prjRepo);
      onSaveProject(
        {
          id: request.editing?.id ?? createUniqueId("prj"),
          name: prjName.trim(),
          type: prjType,
          environment: prjEnv.trim() || "production",
          description: prjDesc.trim(),
          repoUrl: safeRepo || undefined,
          color: prjColor,
          endpointIds: request.editing?.endpointIds ?? [],
        },
        Boolean(request.editing)
      );
    }
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="max-h-[78vh] space-y-3.5 overflow-y-auto p-5 text-xs">
          {request.kind === "workspace" && (
            <>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.name} *
                </label>
                <input
                  required
                  value={wsName}
                  onChange={(e) => setWsName(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.workspaceMeta.version}
                </label>
                <input
                  value={wsVersion}
                  onChange={(e) => setWsVersion(e.target.value)}
                  placeholder="1.0.0"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.workspaceMeta.description}
                </label>
                <textarea
                  rows={3}
                  value={wsDesc}
                  onChange={(e) => setWsDesc(e.target.value)}
                  className={inputCls}
                />
              </div>
            </>
          )}

          {request.kind === "service" && (
            <>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.name} *
                </label>
                <input
                  required
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                  placeholder="Orders API"
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.baseUrl}
                  </label>
                  <input
                    value={svcBaseUrl}
                    onChange={(e) => setSvcBaseUrl(e.target.value)}
                    className={`${inputCls} font-mono text-xs`}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.owner}
                  </label>
                  <input
                    value={svcOwner}
                    onChange={(e) => setSvcOwner(e.target.value)}
                    placeholder="Core Team"
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.description}
                </label>
                <textarea
                  rows={2}
                  value={svcDesc}
                  onChange={(e) => setSvcDesc(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.color}
                </label>
                <div className="flex flex-wrap gap-2">
                  {SERVICE_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSvcColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-7 w-7 rounded-full transition ${
                        svcColor === c ? "ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900" : ""
                      }`}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          {request.kind === "endpoint" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.service} *
                  </label>
                  <select
                    value={epServiceId}
                    onChange={(e) => {
                      setEpServiceId(e.target.value);
                      setEpParentId("");
                    }}
                    className={inputCls}
                  >
                    {doc.services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.parentEndpoint}
                  </label>
                  <select
                    value={epParentId}
                    onChange={(e) => setEpParentId(e.target.value)}
                    className={inputCls}
                  >
                    <option value="">{t.studio.modal.none}</option>
                    {doc.endpoints
                      .filter(
                        (e) =>
                          e.serviceId === epServiceId &&
                          e.id !== request.editing?.id
                      )
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.method} {e.path}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.method}
                  </label>
                  <select
                    value={epMethod}
                    onChange={(e) => setEpMethod(e.target.value as HttpMethod)}
                    className={`${inputCls} font-mono`}
                  >
                    {METHODS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.path} *
                  </label>
                  <input
                    required
                    value={epPath}
                    onChange={(e) => setEpPath(e.target.value)}
                    placeholder="/orders/{id}"
                    className={`${inputCls} font-mono`}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.name}
                </label>
                <input
                  value={epName}
                  onChange={(e) => setEpName(e.target.value)}
                  placeholder="Get order details"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.summary}
                </label>
                <textarea
                  rows={2}
                  value={epSummary}
                  onChange={(e) => setEpSummary(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.status}
                  </label>
                  <select
                    value={epStatus}
                    onChange={(e) => setEpStatus(e.target.value as EndpointStatus)}
                    className={inputCls}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {t.enums.status[s]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.auth}
                  </label>
                  <select
                    value={epAuth}
                    onChange={(e) => setEpAuth(e.target.value as AuthType)}
                    className={inputCls}
                  >
                    {AUTHS.map((a) => (
                      <option key={a} value={a}>
                        {t.enums.auth[a]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.rateLimit}
                  </label>
                  <input
                    value={epRateLimit}
                    onChange={(e) => setEpRateLimit(e.target.value)}
                    placeholder="120 req/min"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.latencyMs}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={epLatency}
                    onChange={(e) => setEpLatency(e.target.value)}
                    placeholder="45"
                    className={inputCls}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.tags}
                </label>
                <input
                  value={epTags}
                  onChange={(e) => setEpTags(e.target.value)}
                  placeholder={t.studio.modal.tagsPlaceholder}
                  className={`${inputCls} font-mono text-xs`}
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.notes}
                </label>
                <textarea
                  rows={2}
                  value={epNotes}
                  onChange={(e) => setEpNotes(e.target.value)}
                  className={inputCls}
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                    <label className="whitespace-nowrap font-semibold text-slate-600 dark:text-slate-300">
                      {t.studio.modal.requestExample}
                    </label>
                    {reqJsonState !== "empty" && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
                            reqJsonState === "valid"
                              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                              : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {reqJsonState === "valid"
                            ? t.studio.modal.validJson
                            : t.studio.modal.invalidJson}
                        </span>
                        {reqJsonState === "valid" && (
                          <button
                            type="button"
                            onClick={() => formatJsonField(epReqExample, setEpReqExample)}
                            className="whitespace-nowrap text-[10px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
                          >
                            {t.studio.modal.formatJson}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={epReqExample}
                    onChange={(e) => setEpReqExample(e.target.value)}
                    placeholder='{ "id": "ord_123" }'
                    className={`${inputCls} font-mono text-[11px]`}
                  />
                </div>
                <div>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-1.5">
                    <label className="whitespace-nowrap font-semibold text-slate-600 dark:text-slate-300">
                      {t.studio.modal.responseExample}
                    </label>
                    {resJsonState !== "empty" && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`whitespace-nowrap rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${
                            resJsonState === "valid"
                              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                              : "bg-rose-500/12 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {resJsonState === "valid"
                            ? t.studio.modal.validJson
                            : t.studio.modal.invalidJson}
                        </span>
                        {resJsonState === "valid" && (
                          <button
                            type="button"
                            onClick={() => formatJsonField(epResExample, setEpResExample)}
                            className="whitespace-nowrap text-[10px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
                          >
                            {t.studio.modal.formatJson}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={epResExample}
                    onChange={(e) => setEpResExample(e.target.value)}
                    placeholder='{ "status": "ok" }'
                    className={`${inputCls} font-mono text-[11px]`}
                  />
                </div>
              </div>
            </>
          )}

          {request.kind === "edge" && (
            <>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.fromEndpoint}
                </label>
                <select
                  value={edgeFrom}
                  onChange={(e) => {
                    setEdgeFrom(e.target.value);
                    setEdgeError(null);
                  }}
                  className={`${inputCls} font-mono text-xs`}
                >
                  {doc.endpoints.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.method} {ep.path} — {ep.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.toEndpoint}
                </label>
                <select
                  value={edgeTo}
                  onChange={(e) => {
                    setEdgeTo(e.target.value);
                    setEdgeError(null);
                  }}
                  className={`${inputCls} font-mono text-xs`}
                >
                  {doc.endpoints.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.method} {ep.path} — {ep.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.relation}
                  </label>
                  <select
                    value={edgeRelation}
                    onChange={(e) => {
                      setEdgeRelation(e.target.value as EdgeRelationType);
                      setEdgeError(null);
                    }}
                    className={inputCls}
                  >
                    {RELATIONS.map((r) => (
                      <option key={r} value={r}>
                        {t.enums.relation[r]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.label}
                  </label>
                  <input
                    value={edgeLabel}
                    onChange={(e) => setEdgeLabel(e.target.value)}
                    placeholder="verify token"
                    className={inputCls}
                  />
                </div>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={edgeAsync}
                  onChange={(e) => setEdgeAsync(e.target.checked)}
                  className="h-4 w-4 rounded accent-sky-500"
                />
                {t.studio.modal.asyncEdge}
              </label>
              {edgeError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-300">
                  {edgeError}
                </div>
              )}
            </>
          )}

          {request.kind === "project" && (
            <>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.name} *
                </label>
                <input
                  required
                  value={prjName}
                  onChange={(e) => setPrjName(e.target.value)}
                  placeholder="Mobile App"
                  className={inputCls}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.projectType}
                  </label>
                  <select
                    value={prjType}
                    onChange={(e) => setPrjType(e.target.value as ProjectType)}
                    className={inputCls}
                  >
                    {PROJECT_TYPES.map((pt) => (
                      <option key={pt} value={pt}>
                        {t.enums.projectType[pt]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                    {t.studio.modal.environment}
                  </label>
                  <input
                    value={prjEnv}
                    onChange={(e) => setPrjEnv(e.target.value)}
                    placeholder="production"
                    className={inputCls}
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.repoUrl}
                </label>
                <input
                  value={prjRepo}
                  onChange={(e) => setPrjRepo(e.target.value)}
                  placeholder="https://github.com/org/app"
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.description}
                </label>
                <textarea
                  rows={2}
                  value={prjDesc}
                  onChange={(e) => setPrjDesc(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1.5 block font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.modal.color}
                </label>
                <div className="flex flex-wrap gap-2">
                  {PROJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPrjColor(c)}
                      style={{ backgroundColor: c }}
                      className={`h-7 w-7 rounded-full transition ${
                        prjColor === c ? "ring-2 ring-slate-900 ring-offset-2 dark:ring-white dark:ring-offset-slate-900" : ""
                      }`}
                    />
                  ))}
                </div>
              </div>
            </>
          )}

          <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {t.studio.modal.cancel}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              {isEditing ? t.studio.modal.save : t.studio.modal.create}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
