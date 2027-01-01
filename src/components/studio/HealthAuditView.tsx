"use client";

import React, { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Pencil,
  ShieldAlert,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import {
  computeApiCoverageMetrics,
  computeCallChainTrace,
  exportAuditReportToMarkdown,
  generateMigrationChecklistMarkdown,
  runArchitectureAudit,
} from "@/lib/audit";
import { computeImpactAnalysis } from "@/lib/graph";
import type {
  ApiEndpoint,
  ApiTreeDocument,
  AuditSeverity,
  SelectionTarget,
} from "@/types/apitree";

interface HealthAuditViewProps {
  document: ApiTreeDocument;
  onInspect: (target: SelectionTarget) => void;
  onEditEndpoint?: (ep: ApiEndpoint) => void;
}

const SEVERITY_META: Record<
  AuditSeverity,
  {
    icon: typeof AlertOctagon;
    badge: string;
    cardBorder: string;
  }
> = {
  critical: {
    icon: AlertOctagon,
    badge:
      "bg-rose-500/12 text-rose-700 border-rose-500/30 dark:text-rose-300",
    cardBorder: "border-rose-500/25",
  },
  warning: {
    icon: AlertTriangle,
    badge:
      "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:text-amber-300",
    cardBorder: "border-amber-500/25",
  },
  info: {
    icon: Info,
    badge:
      "bg-sky-500/12 text-sky-700 border-sky-500/30 dark:text-sky-300",
    cardBorder: "border-slate-200 dark:border-slate-800",
  },
};

export function HealthAuditView({
  document: doc,
  onInspect,
  onEditEndpoint,
}: HealthAuditViewProps) {
  const { t } = useApp();
  const [severityFilter, setSeverityFilter] = useState<AuditSeverity | "all">(
    "all"
  );
  const [simEndpointId, setSimEndpointId] = useState<string>(
    doc.endpoints.find((e) => e.status === "deprecated")?.id ??
      doc.endpoints[0]?.id ??
      ""
  );
  const [copiedChecklist, setCopiedChecklist] = useState(false);
  const [copiedAuditReport, setCopiedAuditReport] = useState(false);

  const report = useMemo(() => runArchitectureAudit(doc), [doc]);
  const coverage = useMemo(() => computeApiCoverageMetrics(doc), [doc]);
  const fullAuditMd = useMemo(
    () => exportAuditReportToMarkdown(doc, report),
    [doc, report]
  );

  const copyAuditReport = async () => {
    try {
      await navigator.clipboard.writeText(fullAuditMd);
      setCopiedAuditReport(true);
      setTimeout(() => setCopiedAuditReport(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const effectiveSimId = doc.endpoints.some((e) => e.id === simEndpointId)
    ? simEndpointId
    : doc.endpoints[0]?.id ?? "";

  const filteredFindings = useMemo(() => {
    if (severityFilter === "all") return report.findings;
    return report.findings.filter((f) => f.severity === severityFilter);
  }, [report.findings, severityFilter]);

  const simImpact = useMemo(
    () =>
      effectiveSimId
        ? computeImpactAnalysis(doc, { kind: "endpoint", id: effectiveSimId })
        : null,
    [doc, effectiveSimId]
  );

  const simTrace = useMemo(
    () =>
      effectiveSimId ? computeCallChainTrace(doc, effectiveSimId) : null,
    [doc, effectiveSimId]
  );

  const checklistMd = useMemo(
    () =>
      effectiveSimId
        ? generateMigrationChecklistMarkdown(doc, effectiveSimId)
        : "",
    [doc, effectiveSimId]
  );

  const prodExposureCount = useMemo(() => {
    if (!simImpact) return 0;
    return doc.projects.filter(
      (p) =>
        simImpact.affectedProjectIds.includes(p.id) &&
        /prod/i.test(p.environment)
    ).length;
  }, [doc.projects, simImpact]);

  const gradeColor =
    report.score >= 90
      ? "text-emerald-600 dark:text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
      : report.score >= 70
        ? "text-amber-600 dark:text-amber-400 border-amber-500/30 bg-amber-500/10"
        : "text-rose-600 dark:text-rose-400 border-rose-500/30 bg-rose-500/10";

  const copyChecklist = async () => {
    if (!checklistMd) return;
    try {
      await navigator.clipboard.writeText(checklistMd);
      setCopiedChecklist(true);
      setTimeout(() => setCopiedChecklist(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  if (doc.endpoints.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
        {t.studio.audit.noEndpoints}
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6 dark:bg-[#080d18]">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header & Score Dashboard */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:flex-row lg:items-center dark:border-slate-800 dark:bg-[#0f172a]">
          <div>
            <div className="flex items-center gap-2 text-slate-900 dark:text-white">
              <ShieldAlert className="h-5 w-5 text-sky-500" />
              <h2 className="text-lg font-bold tracking-tight">
                {t.studio.audit.title}
              </h2>
            </div>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {t.studio.audit.subtitle}
            </p>
            <button
              type="button"
              onClick={() => void copyAuditReport()}
              className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-sky-500/40 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-sky-400"
            >
              {copiedAuditReport ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  {t.studio.audit.copiedAuditReport}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {t.studio.audit.copyAuditReport}
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`flex items-center gap-3 rounded-2xl border px-4 py-2.5 ${gradeColor}`}
            >
              <div>
                <div className="text-[10px] font-bold tracking-wider uppercase opacity-80">
                  {t.studio.audit.scoreLabel}
                </div>
                <div className="font-mono text-2xl font-extrabold leading-none">
                  {report.score}
                  <span className="text-xs font-medium opacity-70">/100</span>
                </div>
              </div>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/70 font-mono text-xl font-black dark:bg-slate-950/60">
                {report.grade}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono text-xs">
              <div className="rounded-xl border border-rose-500/20 bg-rose-500/8 px-3 py-2 text-rose-700 dark:text-rose-300">
                <div className="text-base font-bold">{report.counts.critical}</div>
                <div className="text-[10px]">{t.studio.audit.critical}</div>
              </div>
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/8 px-3 py-2 text-amber-700 dark:text-amber-300">
                <div className="text-base font-bold">{report.counts.warning}</div>
                <div className="text-[10px]">{t.studio.audit.warning}</div>
              </div>
              <div className="rounded-xl border border-sky-500/20 bg-sky-500/8 px-3 py-2 text-sky-700 dark:text-sky-300">
                <div className="text-base font-bold">{report.counts.info}</div>
                <div className="text-[10px]">{t.studio.audit.info}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Coverage & Posture Breakdown */}
        <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs md:grid-cols-2 dark:border-slate-800 dark:bg-[#0f172a]">
          <div className="space-y-3">
            <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400">
              {t.studio.audit.coverageTitle}
            </h3>
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {t.studio.audit.projectCoverage}
                </span>
                <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  {coverage.projectCoveragePct}% ({coverage.linkedEndpoints}/{coverage.totalEndpoints})
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${coverage.projectCoveragePct}%` }}
                />
              </div>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {t.studio.audit.docsCompleteness}
                </span>
                <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                  {coverage.docsCompletenessPct}% ({coverage.documentedEndpoints}/{coverage.totalEndpoints})
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-sky-500 transition-all"
                  style={{ width: `${coverage.docsCompletenessPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div>
              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                {t.studio.audit.methodMix}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(coverage.methodCounts).map(([m, count]) => (
                  <span
                    key={m}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {m}: {count}
                  </span>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                {t.studio.audit.authPosture}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(coverage.authCounts).map(([a, count]) => (
                  <span
                    key={a}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    {a}: {count}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Findings Column */}
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["all", t.studio.audit.allFindings, report.findings.length],
                  ["critical", t.studio.audit.critical, report.counts.critical],
                  ["warning", t.studio.audit.warning, report.counts.warning],
                  ["info", t.studio.audit.info, report.counts.info],
                ] as const
              ).map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSeverityFilter(id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition ${
                    severityFilter === id
                      ? "border-sky-500/40 bg-sky-500/12 text-sky-700 dark:text-sky-300"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0f172a] dark:text-slate-400"
                  }`}
                >
                  {label}
                  <span className="font-mono text-[10px] opacity-75">{count}</span>
                </button>
              ))}
            </div>

            {filteredFindings.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-8 text-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                <h3 className="mt-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  {t.studio.audit.healthyTitle}
                </h3>
                <p className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-200/80">
                  {t.studio.audit.healthyBody}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredFindings.map((finding) => {
                  const meta = SEVERITY_META[finding.severity];
                  const Icon = meta.icon;
                  return (
                    <div
                      key={finding.id}
                      className={`rounded-2xl border bg-white p-4 shadow-xs dark:bg-[#0f172a] ${meta.cardBorder}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${meta.badge}`}
                            >
                              <Icon className="h-3 w-3" />
                              {finding.severity}
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {finding.category}
                            </span>
                          </div>
                          <h4 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                            {finding.title}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {finding.description}
                          </p>
                        </div>
                        {finding.primaryTarget && (
                          <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
                            {onEditEndpoint &&
                              finding.primaryTarget.kind === "endpoint" && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const ep = doc.endpoints.find(
                                      (e) =>
                                        e.id ===
                                        (finding.primaryTarget as { kind: "endpoint"; id: string }).id
                                    );
                                    if (ep) onEditEndpoint(ep);
                                  }}
                                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                                >
                                  <Pencil className="h-3 w-3" />
                                  {t.studio.audit.fixNode}
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={() => onInspect(finding.primaryTarget)}
                              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-sky-500/40 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-sky-400"
                            >
                              {t.studio.audit.inspectNode}
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Breaking-Change & Deprecation Simulator */}
          <div className="lg:col-span-5">
            <div className="sticky top-0 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#0f172a]">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t.studio.audit.simulatorTitle}
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {t.studio.audit.simulatorSubtitle}
                </p>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {t.studio.audit.selectEndpoint}
                </label>
                <select
                  value={effectiveSimId}
                  onChange={(e) => setSimEndpointId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                >
                  {doc.endpoints.map((ep) => (
                    <option key={ep.id} value={ep.id}>
                      {ep.method} {ep.path} — {ep.name}
                    </option>
                  ))}
                </select>
              </div>

              {simImpact && simTrace && (
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                    <div className="text-[10px] text-slate-400">
                      {t.studio.audit.impactedProjects}
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-white">
                      {simImpact.affectedProjectIds.length}
                      <span className="ml-1.5 text-[10px] font-normal text-rose-500">
                        ({prodExposureCount} prod)
                      </span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                    <div className="text-[10px] text-slate-400">
                      {t.studio.audit.syncLatency}
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-slate-900 dark:text-white">
                      {simTrace.totalSyncLatencyMs}ms
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                    <div className="text-[10px] text-slate-400">
                      {t.studio.audit.upstreamCount}
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-sky-600 dark:text-sky-400">
                      {simImpact.upstreamEndpointIds.length}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-900/60">
                    <div className="text-[10px] text-slate-400">
                      {t.studio.audit.downstreamCount}
                    </div>
                    <div className="mt-0.5 font-mono text-lg font-bold text-amber-600 dark:text-amber-400">
                      {simImpact.downstreamEndpointIds.length}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                    Markdown Checklist
                  </span>
                  <button
                    type="button"
                    onClick={copyChecklist}
                    className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 transition hover:bg-sky-400"
                  >
                    {copiedChecklist ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        {t.studio.audit.copiedChecklist}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        {t.studio.audit.copyChecklist}
                      </>
                    )}
                  </button>
                </div>
                <pre className="max-h-[280px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[10.5px] leading-relaxed text-emerald-300 dark:border-slate-800">
                  {checklistMd}
                </pre>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
