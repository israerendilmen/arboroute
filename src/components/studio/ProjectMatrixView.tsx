"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Check, Download } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { MethodBadge } from "@/components/ui/MethodBadge";
import { downloadTextFile } from "@/lib/download";
import { exportProjectMatrixToCsv } from "@/lib/exporters";
import { filterEndpoints, slugify } from "@/lib/graph";
import type {
  ApiTreeDocument,
  CanvasFilters,
  SelectionTarget,
} from "@/types/apitree";

interface ProjectMatrixViewProps {
  document: ApiTreeDocument;
  filters: CanvasFilters;
  selection: SelectionTarget;
  onSelect: (target: SelectionTarget) => void;
  onToggleLink: (projectId: string, endpointId: string) => void;
  onCsvExported?: () => void;
}

export function ProjectMatrixView({
  document: doc,
  filters,
  selection,
  onSelect,
  onToggleLink,
  onCsvExported,
}: ProjectMatrixViewProps) {
  const { t } = useApp();
  const [onlyDeprecatedInUse, setOnlyDeprecatedInUse] = useState(false);

  const baseVisibleEndpoints = useMemo(
    () => filterEndpoints(doc, filters),
    [doc, filters]
  );

  const deprecatedInUseCount = useMemo(
    () =>
      baseVisibleEndpoints.filter(
        (ep) =>
          ep.status === "deprecated" &&
          doc.projects.some((p) => p.endpointIds.includes(ep.id))
      ).length,
    [baseVisibleEndpoints, doc.projects]
  );

  const visibleEndpoints = useMemo(() => {
    if (!onlyDeprecatedInUse) return baseVisibleEndpoints;
    return baseVisibleEndpoints.filter(
      (ep) =>
        ep.status === "deprecated" &&
        doc.projects.some((p) => p.endpointIds.includes(ep.id))
    );
  }, [baseVisibleEndpoints, doc.projects, onlyDeprecatedInUse]);

  const serviceById = useMemo(
    () => new Map(doc.services.map((s) => [s.id, s])),
    [doc.services]
  );

  const handleExportCsv = () => {
    const csv = exportProjectMatrixToCsv(doc);
    downloadTextFile(
      csv,
      `arboroute-matrix-${slugify(doc.name)}.csv`,
      "text/csv;charset=utf-8"
    );
    onCsvExported?.();
  };

  if (baseVisibleEndpoints.length === 0 || doc.projects.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
        {t.studio.matrix.empty}
      </div>
    );
  }

  return (
    <div className="h-full overflow-auto bg-slate-50 p-4 sm:p-6 dark:bg-[#080d18]">
      <div className="mx-auto max-w-6xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t.studio.matrix.toggleHint}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyDeprecatedInUse((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                onlyDeprecatedInUse
                  ? "border-rose-500/40 bg-rose-500/12 text-rose-700 dark:text-rose-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }`}
            >
              <AlertTriangle className="h-3 w-3" />
              {t.studio.matrix.onlyDeprecatedInUse}
              <span className="font-mono text-[10px] opacity-80">
                {deprecatedInUseCount}
              </span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-[11px] font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <Download className="h-3.5 w-3.5" />
              {t.studio.matrix.exportCsv}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-[#0f172a]">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-900/80">
                <th className="sticky left-0 z-10 min-w-[290px] bg-slate-50/95 px-4 py-3 font-semibold text-slate-700 dark:bg-slate-900/95 dark:text-slate-200">
                  {t.studio.matrix.endpoint}
                </th>
                {doc.projects.map((prj) => (
                  <th key={prj.id} className="px-3 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => onSelect({ kind: "project", id: prj.id })}
                      className="inline-flex flex-col items-center gap-1 hover:opacity-80"
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: prj.color }}
                      />
                      <span className="max-w-[110px] truncate text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                        {prj.name}
                      </span>
                      <span className="text-[10px] font-normal text-slate-400">
                        {prj.endpointIds.length}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {visibleEndpoints.map((ep) => {
                const svc = serviceById.get(ep.serviceId);
                const selected =
                  selection?.kind === "endpoint" && selection.id === ep.id;
                const activeConsumers = doc.projects.filter((p) =>
                  p.endpointIds.includes(ep.id)
                ).length;
                const isDanger = ep.status === "deprecated" && activeConsumers > 0;

                return (
                  <tr
                    key={ep.id}
                    className={`transition ${
                      selected
                        ? "bg-sky-500/8"
                        : isDanger
                          ? "bg-rose-500/[0.04]"
                          : "hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                    }`}
                  >
                    <td className="sticky left-0 z-10 bg-white/95 px-4 py-2.5 backdrop-blur-xs dark:bg-[#0f172a]/95">
                      <button
                        type="button"
                        onClick={() => onSelect({ kind: "endpoint", id: ep.id })}
                        className="flex w-full items-center justify-between gap-2 text-left"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <MethodBadge method={ep.method} size="xs" />
                            <span
                              className={`truncate font-mono text-xs font-semibold ${
                                ep.status === "deprecated"
                                  ? "line-through text-rose-600 dark:text-rose-400"
                                  : "text-slate-900 dark:text-slate-100"
                              }`}
                            >
                              {ep.path}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: svc?.color ?? "#64748b" }}
                            />
                            <span className="truncate">{svc?.name}</span>
                            <span>·</span>
                            <span className="truncate">{ep.name}</span>
                          </div>
                        </div>
                        {isDanger && (
                          <span
                            title={t.studio.matrix.deprecatedWarning}
                            className="shrink-0 text-rose-500"
                          >
                            <AlertTriangle className="h-4 w-4" />
                          </span>
                        )}
                      </button>
                    </td>

                    {doc.projects.map((prj) => {
                      const linked = prj.endpointIds.includes(ep.id);
                      return (
                        <td key={prj.id} className="px-3 py-2 text-center">
                          <button
                            type="button"
                            onClick={() => onToggleLink(prj.id, ep.id)}
                            aria-label={`${prj.name} - ${ep.method} ${ep.path}`}
                            style={
                              linked
                                ? {
                                    backgroundColor: `${prj.color}24`,
                                    borderColor: `${prj.color}88`,
                                    color: prj.color,
                                  }
                                : undefined
                            }
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg border transition ${
                              linked
                                ? "shadow-xs hover:opacity-80"
                                : "border-slate-200 bg-transparent text-transparent hover:border-slate-400 hover:text-slate-300 dark:border-slate-800 dark:hover:border-slate-600"
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
