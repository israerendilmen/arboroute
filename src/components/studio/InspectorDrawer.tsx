"use client";

import React, { useState } from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  Code2,
  Copy,
  ExternalLink,
  Link2,
  Pencil,
  Play,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { MethodBadge, StatusBadge } from "@/components/ui/MethodBadge";
import {
  computeCallChainTrace,
  generateMigrationChecklistMarkdown,
} from "@/lib/audit";
import { computeImpactAnalysis, getEdgeColor } from "@/lib/graph";
import { sanitizeExternalUrl } from "@/lib/security";
import {
  generateEndpointSnippet,
  type SnippetFormat,
} from "@/lib/snippets";
import type {
  ApiEdge,
  ApiEndpoint,
  ApiService,
  ApiTreeDocument,
  ConnectedProject,
  SelectionTarget,
} from "@/types/apitree";

interface InspectorDrawerProps {
  document: ApiTreeDocument;
  selection: SelectionTarget;
  onSelect: (target: SelectionTarget) => void;
  onClose: () => void;
  onEditService: (svc: ApiService) => void;
  onDeleteService: (id: string) => void;
  onEditEndpoint: (ep: ApiEndpoint) => void;
  onDeleteEndpoint: (id: string) => void;
  onEditProject: (prj: ConnectedProject) => void;
  onDeleteProject: (id: string) => void;
  onAddEdgeFrom: (endpointId: string) => void;
  onEditEdge?: (edge: ApiEdge) => void;
  onDeleteEdge: (edgeId: string) => void;
  onToggleProjectEndpoint: (projectId: string, endpointId: string) => void;
  onSelectTag?: (tag: string) => void;
  onStartFlowTrace?: (endpointId: string) => void;
}

export function InspectorDrawer({
  document: doc,
  selection,
  onSelect,
  onClose,
  onEditService,
  onDeleteService,
  onEditEndpoint,
  onDeleteEndpoint,
  onEditProject,
  onDeleteProject,
  onAddEdgeFrom,
  onEditEdge,
  onDeleteEdge,
  onToggleProjectEndpoint,
  onSelectTag,
  onStartFlowTrace,
}: InspectorDrawerProps) {
  const { t } = useApp();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [snippetFormat, setSnippetFormat] = useState<SnippetFormat>("curl");

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  };

  if (!selection) {
    return (
      <aside className="flex h-full flex-col items-center justify-center p-6 text-center">
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-900">
          <Link2 className="h-5 w-5" />
        </div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          {t.studio.inspector.emptyTitle}
        </h3>
        <p className="mt-1.5 max-w-[240px] text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {t.studio.inspector.emptyBody}
        </p>
      </aside>
    );
  }

  const impact = computeImpactAnalysis(doc, selection);

  if (selection.kind === "endpoint") {
    const ep = doc.endpoints.find((e) => e.id === selection.id);
    if (!ep) return null;
    const svc = doc.services.find((s) => s.id === ep.serviceId);
    const incomingEdges = doc.edges.filter((e) => e.toEndpointId === ep.id);
    const outgoingEdges = doc.edges.filter((e) => e.fromEndpointId === ep.id);
    const trace = computeCallChainTrace(doc, ep.id);
    const migrationMd = generateMigrationChecklistMarkdown(doc, ep.id);
    const snippetCode = generateEndpointSnippet(ep, svc, snippetFormat);

    return (
      <aside className="flex h-full flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <MethodBadge method={ep.method} size="sm" />
              <StatusBadge status={ep.status} label={t.enums.status[ep.status]} />
            </div>
            <h2 className="mt-2 break-all font-mono text-sm font-bold text-slate-900 dark:text-white">
              {ep.path}
            </h2>
            <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              {ep.name}
            </p>
            {svc && (
              <button
                type="button"
                onClick={() => onSelect({ kind: "service", id: svc.id })}
                className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-400"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: svc.color }}
                />
                {svc.name}
              </button>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEditEndpoint(ep)}
              title={t.studio.inspector.edit}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteEndpoint(ep.id)}
              title={t.studio.inspector.delete}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              title={t.studio.inspector.close}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
          {/* Summary */}
          {ep.summary && (
            <section>
              <h4 className="mb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                {t.studio.inspector.summary}
              </h4>
              <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                {ep.summary}
              </p>
            </section>
          )}

          {/* Metadata grid */}
          <section className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-400">{t.studio.inspector.auth}</div>
              <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                {t.enums.auth[ep.auth]}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-400">{t.studio.inspector.latency}</div>
              <div className="mt-0.5 font-mono font-semibold text-slate-800 dark:text-slate-200">
                {ep.avgLatencyMs ? `${ep.avgLatencyMs} ms` : "—"}
              </div>
            </div>
            {ep.rateLimit && (
              <div className="col-span-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="text-[10px] text-slate-400">
                  {t.studio.inspector.rateLimit}
                </div>
                <div className="mt-0.5 font-mono font-semibold text-slate-800 dark:text-slate-200">
                  {ep.rateLimit}
                </div>
              </div>
            )}
          </section>

            {ep.notes && (
            <section className="rounded-xl border border-amber-500/25 bg-amber-500/8 p-3 text-amber-800 dark:text-amber-200">
              <h4 className="mb-1 text-[10px] font-bold tracking-wider uppercase opacity-80">
                {t.studio.inspector.notes}
              </h4>
              <p className="leading-relaxed">{ep.notes}</p>
            </section>
          )}

          {ep.tags && ep.tags.length > 0 && (
            <section>
              <h4 className="mb-1.5 flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                <Tag className="h-3 w-3" />
                {t.studio.inspector.tags}
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {ep.tags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => onSelectTag?.(tag)}
                    className="rounded-full border border-sky-500/25 bg-sky-500/8 px-2 py-0.5 font-mono text-[10.5px] font-medium text-sky-700 transition hover:bg-sky-500/18 dark:text-sky-300"
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Connected Projects checklist */}
          <section>
            <h4 className="mb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              {t.studio.inspector.connectedProjects} (
              {doc.projects.filter((p) => p.endpointIds.includes(ep.id)).length})
            </h4>
            <div className="space-y-1.5">
              {doc.projects.map((prj) => {
                const checked = prj.endpointIds.includes(ep.id);
                const indirect =
                  !checked && impact.affectedProjectIds.includes(prj.id);
                return (
                  <div
                    key={prj.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <label className="flex min-w-0 cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleProjectEndpoint(prj.id, ep.id)}
                        className="h-3.5 w-3.5 rounded accent-sky-500"
                      />
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: prj.color }}
                      />
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {prj.name}
                      </span>
                      {indirect && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-600 dark:text-amber-300">
                          {t.studio.inspector.viaCaller}
                        </span>
                      )}
                    </label>
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: "project", id: prj.id })}
                      className="text-[10px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
                    >
                      →
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Dependencies */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="flex items-center gap-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                <ArrowUpRight className="h-3 w-3 text-amber-500" />
                {t.studio.inspector.downstream} ({outgoingEdges.length})
              </h4>
              <button
                type="button"
                onClick={() => onAddEdgeFrom(ep.id)}
                className="text-[11px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
              >
                + {t.studio.inspector.addConnection}
              </button>
            </div>
            {outgoingEdges.length === 0 ? (
              <p className="text-slate-400">{t.studio.inspector.noDeps}</p>
            ) : (
              <div className="space-y-1.5">
                {outgoingEdges.map((edge) => {
                  const target = doc.endpoints.find((e) => e.id === edge.toEndpointId);
                  if (!target) return null;
                  return (
                    <div
                      key={edge.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900/50"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onSelect({ kind: "endpoint", id: target.id })
                        }
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="rounded px-1.5 py-0.5 font-mono text-[9px] font-semibold"
                            style={{
                              backgroundColor: `${getEdgeColor(edge.relation)}22`,
                              color: getEdgeColor(edge.relation),
                            }}
                          >
                            {edge.label || t.enums.relation[edge.relation]}
                          </span>
                          <MethodBadge method={target.method} size="xs" />
                        </div>
                        <div className="mt-1 truncate font-mono text-[11px] text-slate-700 dark:text-slate-200">
                          {target.path}
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {onEditEdge && (
                          <button
                            type="button"
                            onClick={() => onEditEdge(edge)}
                            title={t.studio.inspector.edit}
                            aria-label={t.studio.inspector.edit}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteEdge(edge.id)}
                          aria-label={t.studio.inspector.delete}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <h4 className="flex items-center gap-1 pt-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              <ArrowDownLeft className="h-3 w-3 text-sky-500" />
              {t.studio.inspector.upstream} ({incomingEdges.length})
            </h4>
            {incomingEdges.length === 0 ? (
              <p className="text-slate-400">{t.studio.inspector.noDeps}</p>
            ) : (
              <div className="space-y-1.5">
                {incomingEdges.map((edge) => {
                  const src = doc.endpoints.find((e) => e.id === edge.fromEndpointId);
                  if (!src) return null;
                  return (
                    <div
                      key={edge.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900/50"
                    >
                      <button
                        type="button"
                        onClick={() => onSelect({ kind: "endpoint", id: src.id })}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-1.5">
                          <MethodBadge method={src.method} size="xs" />
                          <span className="truncate font-mono text-[11px] text-slate-700 dark:text-slate-200">
                            {src.path}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {edge.label || t.enums.relation[edge.relation]}
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-0.5">
                        {onEditEdge && (
                          <button
                            type="button"
                            onClick={() => onEditEdge(edge)}
                            title={t.studio.inspector.edit}
                            aria-label={t.studio.inspector.edit}
                            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-white"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onDeleteEdge(edge.id)}
                          aria-label={t.studio.inspector.delete}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Execution & Latency Trace */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                <Activity className="h-3 w-3 text-emerald-500" />
                {t.studio.audit.traceTitle}
              </h4>
              <span className="font-mono text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                {trace.totalSyncLatencyMs}ms {t.studio.audit.totalSync}
              </span>
            </div>
            {trace.hops.length === 0 ? (
              <p className="text-[11px] text-slate-400">{t.studio.audit.traceEmpty}</p>
            ) : (
              <div className="space-y-1">
                {trace.hops.slice(0, 6).map((hop) => (
                  <button
                    key={hop.edgeId}
                    type="button"
                    onClick={() =>
                      onSelect({ kind: "endpoint", id: hop.toEndpoint.id })
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-lg bg-white px-2 py-1.5 text-left text-[10.5px] transition hover:bg-sky-50 dark:bg-slate-950/60 dark:hover:bg-slate-800"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 font-mono text-slate-700 dark:text-slate-200">
                      <span className="text-slate-400">{"→".repeat(Math.min(hop.hopDepth, 3))}</span>
                      <span className="truncate">{hop.toEndpoint.path}</span>
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">
                      {hop.async ? "async" : `${hop.latencyMs}ms`}
                    </span>
                  </button>
                ))}
                {trace.asyncTriggeredCount > 0 && (
                  <div className="pt-1 text-[10px] text-amber-600 dark:text-amber-400">
                    +{trace.asyncTriggeredCount} {t.studio.audit.asyncHops}
                  </div>
                )}
              </div>
            )}
            {trace.hops.length > 0 && onStartFlowTrace && (
              <button
                type="button"
                onClick={() => onStartFlowTrace(ep.id)}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 transition hover:bg-sky-500/25 dark:text-sky-300"
              >
                <Play className="h-3 w-3" />
                {t.studio.flow.stepOnCanvas}
              </button>
            )}
            <button
              type="button"
              onClick={() => copyText("checklist", migrationMd)}
              className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-sky-500/40 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-sky-400"
            >
              {copiedKey === "checklist" ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  {t.studio.audit.copiedChecklist}
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  {t.studio.audit.copyChecklist}
                </>
              )}
            </button>
          </section>

          {/* Code Snippets */}
          <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-900/50">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                <Code2 className="h-3 w-3 text-sky-500" />
                {t.studio.snippets.title}
              </h4>
              <button
                type="button"
                onClick={() => copyText("snippet", snippetCode)}
                className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-sky-500"
              >
                {copiedKey === "snippet" ? (
                  <Check className="h-3 w-3 text-emerald-500" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedKey === "snippet"
                  ? t.studio.snippets.copied
                  : t.studio.snippets.copy}
              </button>
            </div>
            <div className="mb-2 flex flex-wrap gap-1">
              {(
                [
                  ["curl", t.studio.snippets.curl],
                  ["fetch", t.studio.snippets.fetch],
                  ["axios", t.studio.snippets.axios],
                  ["python", t.studio.snippets.python],
                  ["go", t.studio.snippets.go],
                ] as const
              ).map(([fmt, lbl]) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setSnippetFormat(fmt)}
                  className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-semibold transition ${
                    snippetFormat === fmt
                      ? "bg-sky-500 text-slate-950"
                      : "bg-white text-slate-600 hover:bg-slate-100 dark:bg-slate-950/70 dark:text-slate-400 dark:hover:bg-slate-800"
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <pre className="max-h-[200px] overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-2.5 font-mono text-[10.5px] leading-relaxed text-sky-200 dark:border-slate-800">
              {snippetCode}
            </pre>
          </section>

          {/* Request / Response Examples */}
          {(ep.requestExample || ep.responseExample) && (
            <section className="space-y-3">
              {ep.requestExample && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <h4 className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      {t.studio.inspector.requestExample}
                    </h4>
                    <button
                      type="button"
                      onClick={() => copyText("req", ep.requestExample!)}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-sky-500"
                    >
                      {copiedKey === "req" ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === "req"
                        ? t.studio.inspector.copied
                        : t.studio.inspector.copy}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-emerald-300 dark:border-slate-800">
                    {ep.requestExample}
                  </pre>
                </div>
              )}
              {ep.responseExample && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <h4 className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      {t.studio.inspector.responseExample}
                    </h4>
                    <button
                      type="button"
                      onClick={() => copyText("res", ep.responseExample!)}
                      className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-sky-500"
                    >
                      {copiedKey === "res" ? (
                        <Check className="h-3 w-3 text-emerald-500" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === "res"
                        ? t.studio.inspector.copied
                        : t.studio.inspector.copy}
                    </button>
                  </div>
                  <pre className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-sky-300 dark:border-slate-800">
                    {ep.responseExample}
                  </pre>
                </div>
              )}
            </section>
          )}
        </div>
      </aside>
    );
  }

  if (selection.kind === "service") {
    const svc = doc.services.find((s) => s.id === selection.id);
    if (!svc) return null;
    const svcEndpoints = doc.endpoints.filter((e) => e.serviceId === svc.id);
    const impactedProjects = doc.projects.filter((p) =>
      impact.affectedProjectIds.includes(p.id)
    );

    return (
      <aside className="flex h-full flex-col overflow-hidden">
        <div className="flex items-start justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: svc.color }}
              />
              <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">
                {svc.name}
              </h2>
            </div>
            <div className="mt-1 break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {svc.baseUrl}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEditService(svc)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteService(svc.id)}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-500"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
          {svc.description && (
            <p className="leading-relaxed text-slate-600 dark:text-slate-300">
              {svc.description}
            </p>
          )}
          {svc.owner && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-400">{t.studio.inspector.owner}</div>
              <div className="mt-0.5 font-semibold text-slate-800 dark:text-slate-200">
                {svc.owner}
              </div>
            </div>
          )}

          <section>
            <h4 className="mb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              {t.studio.inspector.endpointsInService} ({svcEndpoints.length})
            </h4>
            <div className="space-y-1.5">
              {svcEndpoints.map((ep) => (
                <button
                  key={ep.id}
                  type="button"
                  onClick={() => onSelect({ kind: "endpoint", id: ep.id })}
                  className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-left transition hover:border-sky-500/40 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <MethodBadge method={ep.method} size="xs" />
                  <span className="truncate font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                    {ep.path}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section>
            <h4 className="mb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
              {t.studio.inspector.impactedProjects} ({impactedProjects.length})
            </h4>
            <div className="space-y-1.5">
              {impactedProjects.map((prj) => (
                <button
                  key={prj.id}
                  type="button"
                  onClick={() => onSelect({ kind: "project", id: prj.id })}
                  className="flex w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-left transition hover:border-sky-500/40 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: prj.color }}
                  />
                  <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                    {prj.name}
                  </span>
                  <span className="ml-auto text-[10px] text-slate-400">
                    {t.enums.projectType[prj.type]}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </aside>
    );
  }

  // Project Inspector
  const prj = doc.projects.find((p) => p.id === selection.id);
  if (!prj) return null;
  const safeRepoUrl = sanitizeExternalUrl(prj.repoUrl);

  return (
    <aside className="flex h-full flex-col overflow-hidden">
      <div className="flex items-start justify-between gap-2 border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{ backgroundColor: prj.color }}
            />
            <h2 className="truncate text-base font-bold text-slate-900 dark:text-white">
              {prj.name}
            </h2>
          </div>
          <div className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t.enums.projectType[prj.type]} · {prj.environment}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => onEditProject(prj)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onDeleteProject(prj.id)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-500/10 hover:text-rose-500"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4 text-xs">
        {prj.description && (
          <p className="leading-relaxed text-slate-600 dark:text-slate-300">
            {prj.description}
          </p>
        )}
        {safeRepoUrl && (
          <a
            href={safeRepoUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-1.5 font-medium text-sky-600 hover:underline dark:text-sky-400"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            {safeRepoUrl}
          </a>
        )}

        <section>
          <h4 className="mb-2 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
            {t.studio.inspector.consumedEndpoints} ({prj.endpointIds.length})
          </h4>
          <div className="space-y-1.5">
            {doc.endpoints.map((ep) => {
              const linked = prj.endpointIds.includes(ep.id);
              return (
                <div
                  key={ep.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <label className="flex min-w-0 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={linked}
                      onChange={() => onToggleProjectEndpoint(prj.id, ep.id)}
                      className="h-3.5 w-3.5 rounded accent-emerald-500"
                    />
                    <MethodBadge method={ep.method} size="xs" />
                    <span
                      className={`truncate font-mono text-[11px] ${
                        ep.status === "deprecated"
                          ? "line-through text-rose-500"
                          : "text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {ep.path}
                    </span>
                  </label>
                  <button
                    type="button"
                    onClick={() => onSelect({ kind: "endpoint", id: ep.id })}
                    className="text-[10px] font-semibold text-sky-600 hover:underline dark:text-sky-400"
                  >
                    →
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
}
