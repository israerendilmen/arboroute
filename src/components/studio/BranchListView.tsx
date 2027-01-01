"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Lock,
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { MethodBadge, StatusBadge } from "@/components/ui/MethodBadge";
import { filterEndpoints } from "@/lib/graph";
import type {
  ApiEndpoint,
  ApiTreeDocument,
  CanvasFilters,
  SelectionTarget,
} from "@/types/apitree";

interface BranchListViewProps {
  document: ApiTreeDocument;
  filters: CanvasFilters;
  selection: SelectionTarget;
  onSelect: (target: SelectionTarget) => void;
  onSelectTag?: (tag: string) => void;
  onAddEndpointForService?: (serviceId: string) => void;
}

export function BranchListView({
  document: doc,
  filters,
  selection,
  onSelect,
  onSelectTag,
  onAddEndpointForService,
}: BranchListViewProps) {
  const { t } = useApp();
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const visibleEndpoints = useMemo(
    () => filterEndpoints(doc, filters),
    [doc, filters]
  );

  const toggleService = (id: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const inCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of doc.edges) m.set(e.toEndpointId, (m.get(e.toEndpointId) ?? 0) + 1);
    return m;
  }, [doc.edges]);

  const outCounts = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of doc.edges) m.set(e.fromEndpointId, (m.get(e.fromEndpointId) ?? 0) + 1);
    return m;
  }, [doc.edges]);

  const projectsByEp = useMemo(() => {
    const m = new Map<string, Array<{ id: string; name: string; color: string }>>();
    for (const p of doc.projects) {
      for (const eid of p.endpointIds) {
        if (!m.has(eid)) m.set(eid, []);
        m.get(eid)!.push({ id: p.id, name: p.name, color: p.color });
      }
    }
    return m;
  }, [doc.projects]);

  const orderService = (eps: ApiEndpoint[]) => {
    const byId = new Map(eps.map((e) => [e.id, e]));
    const children = new Map<string, ApiEndpoint[]>();
    const roots: ApiEndpoint[] = [];
    for (const ep of eps) {
      if (ep.parentId && byId.has(ep.parentId) && ep.parentId !== ep.id) {
        if (!children.has(ep.parentId)) children.set(ep.parentId, []);
        children.get(ep.parentId)!.push(ep);
      } else {
        roots.push(ep);
      }
    }
    const out: Array<{ ep: ApiEndpoint; depth: number }> = [];
    const seen = new Set<string>();
    const walk = (ep: ApiEndpoint, depth: number) => {
      if (seen.has(ep.id)) return;
      seen.add(ep.id);
      out.push({ ep, depth: Math.min(depth, 3) });
      for (const kid of children.get(ep.id) ?? []) walk(kid, depth + 1);
    };
    for (const r of roots) walk(r, 0);
    for (const ep of eps) walk(ep, 0);
    return out;
  };

  if (visibleEndpoints.length === 0) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-sm text-slate-500 dark:text-slate-400">
        {t.studio.tree.empty}
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-slate-50 p-4 sm:p-6 dark:bg-[#080d18]">
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => setCollapsed(new Set())}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t.studio.tree.expandAll}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed(new Set(doc.services.map((s) => s.id)))}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {t.studio.tree.collapseAll}
          </button>
        </div>
        {doc.services.map((svc) => {
          const eps = visibleEndpoints.filter((e) => e.serviceId === svc.id);
          if (eps.length === 0) return null;
          const isCollapsed = collapsed.has(svc.id);
          const ordered = orderService(eps);
          const svcSelected =
            selection?.kind === "service" && selection.id === svc.id;

          return (
            <div
              key={svc.id}
              className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-[#0f172a]"
            >
              <div
                className={`flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800/80 ${
                  svcSelected ? "bg-sky-500/8" : "bg-slate-50/70 dark:bg-slate-900/50"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleService(svc.id)}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="h-4 w-4" />
                    ) : (
                      <ChevronDown className="h-4 w-4" />
                    )}
                  </button>
                  <span
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: svc.color }}
                  />
                  <button
                    type="button"
                    onClick={() => onSelect({ kind: "service", id: svc.id })}
                    className="truncate text-left text-sm font-bold text-slate-900 hover:text-sky-600 dark:text-white dark:hover:text-sky-400"
                  >
                    {svc.name}
                  </button>
                  <span className="hidden truncate font-mono text-[11px] text-slate-400 sm:inline">
                    {svc.baseUrl}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {onAddEndpointForService && (
                    <button
                      type="button"
                      onClick={() => onAddEndpointForService(svc.id)}
                      title={t.studio.tree.addEndpointHere}
                      aria-label={t.studio.tree.addEndpointHere}
                      className="flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-sky-500/15 hover:text-sky-600 dark:hover:text-sky-400"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <span className="rounded-md bg-slate-200/70 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    {eps.length}
                  </span>
                </div>
              </div>

              {!isCollapsed && (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                  {ordered.map(({ ep, depth }) => {
                    const selected =
                      selection?.kind === "endpoint" && selection.id === ep.id;
                    const epProjects = projectsByEp.get(ep.id) ?? [];
                    const ins = inCounts.get(ep.id) ?? 0;
                    const outs = outCounts.get(ep.id) ?? 0;

                    return (
                      <button
                        key={ep.id}
                        type="button"
                        onClick={() => onSelect({ kind: "endpoint", id: ep.id })}
                        style={{ paddingLeft: `${16 + depth * 26}px` }}
                        className={`flex w-full flex-col gap-2 py-3 pr-4 text-left transition sm:flex-row sm:items-center sm:justify-between ${
                          selected
                            ? "bg-sky-500/10"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {depth > 0 && (
                              <span className="font-mono text-xs text-slate-400">
                                └
                              </span>
                            )}
                            <MethodBadge method={ep.method} size="xs" />
                            <span
                              className={`font-mono text-xs font-semibold ${
                                ep.status === "deprecated"
                                  ? "line-through text-rose-600 dark:text-rose-400"
                                  : "text-slate-900 dark:text-slate-100"
                              }`}
                            >
                              {ep.path}
                            </span>
                            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                              {ep.name}
                            </span>
                            {ep.status !== "active" && (
                              <StatusBadge
                                status={ep.status}
                                label={t.enums.status[ep.status]}
                              />
                            )}
                            {ep.tags && ep.tags.length > 0 && (
                              <span className="flex flex-wrap items-center gap-1">
                                {ep.tags.slice(0, 3).map((tag) => (
                                  <span
                                    key={tag}
                                    role="button"
                                    tabIndex={0}
                                    onClick={(ev) => {
                                      ev.stopPropagation();
                                      onSelectTag?.(tag);
                                    }}
                                    onKeyDown={(ev) => {
                                      if (ev.key === "Enter" || ev.key === " ") {
                                        ev.preventDefault();
                                        ev.stopPropagation();
                                        onSelectTag?.(tag);
                                      }
                                    }}
                                    className="rounded-full bg-sky-500/10 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-sky-700 hover:bg-sky-500/20 dark:text-sky-300"
                                  >
                                    #{tag}
                                  </span>
                                ))}
                              </span>
                            )}
                          </div>
                          {ep.summary && (
                            <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                              {ep.summary}
                            </p>
                          )}
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-1.5 py-0.5 font-mono text-[10px] dark:border-slate-700">
                            <Lock className="h-2.5 w-2.5" />
                            {t.enums.auth[ep.auth]}
                          </span>
                          {(ins > 0 || outs > 0) && (
                            <span className="inline-flex items-center gap-1.5 font-mono text-[10px]">
                              <span className="inline-flex items-center gap-0.5 text-sky-600 dark:text-sky-400">
                                <ArrowDownLeft className="h-3 w-3" />
                                {ins}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                                <ArrowUpRight className="h-3 w-3" />
                                {outs}
                              </span>
                            </span>
                          )}
                          {epProjects.length > 0 && (
                            <div className="flex items-center gap-1">
                              {epProjects.slice(0, 3).map((p) => (
                                <span
                                  key={p.id}
                                  className="rounded-full px-2 py-0.5 text-[10px] font-medium"
                                  style={{
                                    backgroundColor: `${p.color}20`,
                                    color: p.color,
                                  }}
                                >
                                  {p.name}
                                </span>
                              ))}
                              {epProjects.length > 3 && (
                                <span className="text-[10px] text-slate-400">
                                  +{epProjects.length - 3}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
