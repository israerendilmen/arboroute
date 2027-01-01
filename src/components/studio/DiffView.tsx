"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  GitCompareArrows,
  MinusCircle,
  PlusCircle,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { MethodBadge } from "@/components/ui/MethodBadge";
import { PRESET_DOCUMENTS } from "@/data/presets";
import { compareApiTrees, exportDiffToMarkdown } from "@/lib/diff";
import { validateApiTreeDocument } from "@/lib/graph";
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
} from "@/lib/importers";
import { isOpenApiSpec, parseOpenApiToApiTree } from "@/lib/openapi";
import type {
  ApiTreeDocument,
  DiffSeverity,
  SelectionTarget,
} from "@/types/apitree";

interface DiffViewProps {
  document: ApiTreeDocument;
  savedWorkspaces: Record<string, ApiTreeDocument>;
  onInspect: (target: SelectionTarget) => void;
}

export function DiffView({
  document: currentDoc,
  savedWorkspaces,
  onInspect,
}: DiffViewProps) {
  const { t } = useApp();

  const defaultBaseline =
    PRESET_DOCUMENTS.find((p) => p.id !== currentDoc.id)?.id ??
    PRESET_DOCUMENTS[0].id;

  const [baselineId, setBaselineId] = useState<string>(defaultBaseline);
  const [pasteMode, setPasteMode] = useState(false);
  const [rawPaste, setRawPaste] = useState("");
  const [customBaseline, setCustomBaseline] = useState<ApiTreeDocument | null>(
    null
  );
  const [parseError, setParseError] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<DiffSeverity | "all">(
    "all"
  );
  const [copiedMd, setCopiedMd] = useState(false);

  // Keep baseline distinct from active workspace when switching presets
  useEffect(() => {
    if (baselineId === currentDoc.id) {
      const alt = PRESET_DOCUMENTS.find((p) => p.id !== currentDoc.id);
      if (alt) setBaselineId(alt.id);
    }
  }, [baselineId, currentDoc.id]);

  const baselineOptions = useMemo(() => {
    const presetIds = new Set(PRESET_DOCUMENTS.map((p) => p.id));
    const list: Array<{ id: string; name: string; doc: ApiTreeDocument; group: string }> = [];
    for (const p of PRESET_DOCUMENTS) {
      list.push({
        id: p.id,
        name: p.name,
        doc: p,
        group: t.studio.presetsGroup,
      });
    }
    for (const w of Object.values(savedWorkspaces)) {
      if (!presetIds.has(w.id)) {
        list.push({
          id: w.id,
          name: w.name,
          doc: w,
          group: t.studio.savedWorkspaces,
        });
      }
    }
    return list;
  }, [savedWorkspaces, t.studio.presetsGroup, t.studio.savedWorkspaces]);

  const baselineDoc = useMemo<ApiTreeDocument>(() => {
    if (pasteMode && customBaseline) return customBaseline;
    return (
      baselineOptions.find((o) => o.id === baselineId)?.doc ??
      PRESET_DOCUMENTS[0]
    );
  }, [baselineId, baselineOptions, customBaseline, pasteMode]);

  const report = useMemo(
    () => compareApiTrees(baselineDoc, currentDoc),
    [baselineDoc, currentDoc]
  );

  const filteredItems = useMemo(() => {
    if (severityFilter === "all") return report.items;
    return report.items.filter((i) => i.severity === severityFilter);
  }, [report.items, severityFilter]);

  const markdownReport = useMemo(
    () => exportDiffToMarkdown(report),
    [report]
  );

  const handleParsePaste = () => {
    setParseError(null);
    const trimmed = rawPaste.trim();
    if (!trimmed) {
      setParseError(t.studio.diff.parseEmpty);
      return;
    }
    try {
      if (!trimmed.startsWith("{") && !trimmed.startsWith("[") && isCurlInput(trimmed)) {
        setCustomBaseline(parseCurlCommandsToApiTree(trimmed));
        return;
      }
      if (!trimmed.startsWith("{") && !trimmed.startsWith("[") && isGraphQlSdl(trimmed)) {
        setCustomBaseline(parseGraphQlSdlToApiTree(trimmed, "Baseline GraphQL"));
        return;
      }
      const parsed = parseStructuredSpecText(trimmed);
      if (isOpenApiSpec(parsed)) {
        setCustomBaseline(parseOpenApiToApiTree(parsed, "Baseline OpenAPI"));
        return;
      }
      if (isAsyncApiSpec(parsed)) {
        setCustomBaseline(parseAsyncApiToApiTree(parsed, "Baseline AsyncAPI"));
        return;
      }
      if (isHarArchive(parsed)) {
        setCustomBaseline(parseHarToApiTree(parsed, "Baseline HAR"));
        return;
      }
      if (isPostmanCollection(parsed)) {
        setCustomBaseline(parsePostmanToApiTree(parsed));
        return;
      }
      const res = validateApiTreeDocument(parsed);
      if (!res.ok) {
        setParseError(res.error);
        return;
      }
      setCustomBaseline(res.document);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : t.studio.diff.parseError);
    }
  };

  const handleCopyMd = async () => {
    try {
      await navigator.clipboard.writeText(markdownReport);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6 dark:bg-[#080d18]">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header & Baseline Picker */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-[#0f172a]">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                <GitCompareArrows className="h-5 w-5 text-sky-500" />
                <h2 className="text-lg font-bold tracking-tight">
                  {t.studio.diff.title}
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {t.studio.diff.subtitle} ({currentDoc.name})
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyMd()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              {copiedMd ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  {t.studio.diff.copiedReport}
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  {t.studio.diff.copyReport}
                </>
              )}
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
            <span className="font-semibold text-slate-500 dark:text-slate-400">
              {t.studio.diff.baseline}:
            </span>
            <select
              disabled={pasteMode}
              value={baselineId}
              onChange={(e) => setBaselineId(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-slate-50 px-2.5 font-medium text-slate-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {baselineOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.doc.endpoints.length} {t.studio.diff.endpointsShort})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setPasteMode((v) => !v)}
              className={`h-8 rounded-lg border px-3 font-semibold transition ${
                pasteMode
                  ? "border-sky-500/40 bg-sky-500/12 text-sky-700 dark:text-sky-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              {pasteMode ? t.studio.diff.usingPasted : t.studio.diff.pasteBaseline}
            </button>
            <span className="ml-auto font-mono text-[11px] text-slate-400">
              {t.studio.diff.linksLabel}: +{report.addedEdgesCount} / -{report.removedEdgesCount} · {t.studio.diff.projectsLabel}: +{report.addedProjectsCount} / -{report.removedProjectsCount}
            </span>
          </div>

          {pasteMode && (
            <div className="mt-3 space-y-2">
              <textarea
                rows={4}
                value={rawPaste}
                onChange={(e) => setRawPaste(e.target.value)}
                placeholder={t.studio.diff.pastePlaceholder}
                className="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none dark:border-slate-700"
              />
              {parseError && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs text-rose-600 dark:text-rose-300">
                  {parseError}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleParsePaste}
                  className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950"
                >
                  {t.studio.diff.compareButton}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: t.studio.diff.breaking, value: report.breakingCount, cls: "border-rose-500/25 bg-rose-500/8 text-rose-700 dark:text-rose-300" },
            { label: t.studio.diff.warnings, value: report.warningCount, cls: "border-amber-500/25 bg-amber-500/8 text-amber-700 dark:text-amber-300" },
            { label: t.studio.diff.added, value: report.addedCount, cls: "border-emerald-500/25 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300" },
            { label: t.studio.diff.modified, value: report.modifiedCount, cls: "border-sky-500/25 bg-sky-500/8 text-sky-700 dark:text-sky-300" },
            { label: t.studio.diff.removed, value: report.removedCount, cls: "border-slate-300 bg-white text-slate-700 dark:border-slate-800 dark:bg-[#0f172a] dark:text-slate-200" },
          ].map((k) => (
            <div key={k.label} className={`rounded-2xl border p-3.5 text-center ${k.cls}`}>
              <div className="font-mono text-2xl font-extrabold">{k.value}</div>
              <div className="mt-0.5 text-[11px] font-semibold opacity-80">{k.label}</div>
            </div>
          ))}
        </div>

        {/* Severity Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ["all", t.studio.diff.allChanges, report.totalChanges],
              ["breaking", t.studio.diff.breaking, report.breakingCount],
              ["warning", t.studio.diff.warnings, report.warningCount],
              ["safe", t.studio.diff.safeChanges, report.safeCount],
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

        {/* Diff Items */}
        {filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-500/25 bg-emerald-500/8 p-10 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-500" />
            <h3 className="mt-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              {t.studio.diff.emptyTitle}
            </h3>
            <p className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-200/80">
              {t.studio.diff.emptyBody}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredItems.map((item) => {
              const badgeCls =
                item.severity === "breaking"
                  ? "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300"
                  : item.severity === "warning"
                    ? "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300"
                    : "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300";

              const Icon =
                item.kind === "added"
                  ? PlusCircle
                  : item.kind === "removed"
                    ? MinusCircle
                    : item.severity === "breaking"
                      ? AlertOctagon
                      : AlertTriangle;

              return (
                <div
                  key={`${item.kind}-${item.key}`}
                  className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-[#0f172a]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badgeCls}`}
                        >
                          <Icon className="h-3 w-3" />
                          {t.studio.diff.kinds[item.kind]} ·{" "}
                          {t.studio.diff.severities[item.severity]}
                        </span>
                        <MethodBadge method={item.method} size="xs" />
                        <span
                          className={`font-mono text-xs font-semibold ${
                            item.kind === "removed"
                              ? "line-through text-rose-600 dark:text-rose-400"
                              : "text-slate-900 dark:text-white"
                          }`}
                        >
                          {item.path}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {item.name}
                      </div>

                      {item.changes.length > 0 && (
                        <div className="mt-2.5 space-y-1">
                          {item.changes.map((c) => (
                            <div
                              key={`${item.key}-${c.field}`}
                              className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1 font-mono text-[11px] dark:bg-slate-900/70"
                            >
                              <span className="font-semibold text-slate-500">
                                {c.field}:
                              </span>
                              <span className="text-rose-600 dark:text-rose-400">
                                {c.from}
                              </span>
                              <span className="text-slate-400">→</span>
                              <span className="text-emerald-600 dark:text-emerald-400">
                                {c.to}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}

                      {item.impactedProjectNames.length > 0 && (
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-semibold text-slate-400 uppercase">
                            {t.studio.diff.projectsPrefix}:
                          </span>
                          {item.impactedProjectNames.map((name) => (
                            <span
                              key={name}
                              className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    {item.currentEndpointId && (
                      <button
                        type="button"
                        onClick={() =>
                          onInspect({
                            kind: "endpoint",
                            id: item.currentEndpointId!,
                          })
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-sky-500/40 hover:text-sky-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:text-sky-400"
                      >
                        {t.studio.audit.inspectNode}
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
