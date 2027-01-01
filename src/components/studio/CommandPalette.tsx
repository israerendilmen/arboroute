"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FileUp,
  GitBranch,
  GitCompareArrows,
  Grid3X3,
  ImageDown,
  CopyPlus,
  Languages,
  ListTree,
  Maximize2,
  Moon,
  Plus,
  Redo2,
  Search,
  Share2,
  ShieldAlert,
  Sun,
  Undo2,
  FolderGit2,
  Server,
  SlidersHorizontal,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { MethodBadge } from "@/components/ui/MethodBadge";
import type {
  ApiTreeDocument,
  HttpMethod,
  SelectionTarget,
  ViewMode,
} from "@/types/apitree";

interface CommandItem {
  id: string;
  group: "actions" | "endpoints" | "services" | "projects" | "workspaces";
  label: string;
  subtitle?: string;
  keywords?: string;
  method?: HttpMethod;
  icon?: React.ReactNode;
  onRun: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  document: ApiTreeDocument;
  workspaces: Array<{ id: string; name: string; isPreset: boolean }>;
  canUndo: boolean;
  canRedo: boolean;
  onSelectNode: (target: SelectionTarget) => void;
  onSwitchView: (view: ViewMode) => void;
  onOpenAdd: (kind: "service" | "endpoint" | "edge" | "project") => void;
  onOpenImportExport: () => void;
  onShare: () => void;
  onCopyReadmeBadge?: () => void;
  onDuplicateWorkspace?: () => void;
  onDownloadSvg?: () => void;
  onDownloadPng?: () => void;
  onTogglePresentation?: () => void;
  onEditWorkspaceMeta?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onSwitchWorkspace: (id: string) => void;
}

export function CommandPalette({
  open,
  onClose,
  document: doc,
  workspaces,
  canUndo,
  canRedo,
  onSelectNode,
  onSwitchView,
  onOpenAdd,
  onOpenImportExport,
  onShare,
  onCopyReadmeBadge,
  onDuplicateWorkspace,
  onDownloadSvg,
  onDownloadPng,
  onTogglePresentation,
  onEditWorkspaceMeta,
  onUndo,
  onRedo,
  onSwitchWorkspace,
}: CommandPaletteProps) {
  const { theme, toggleTheme, locale, setLocale, t } = useApp();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const svcMap = new Map(doc.services.map((s) => [s.id, s.name]));
    const list: CommandItem[] = [
      {
        id: "act-add-svc",
        group: "actions",
        label: t.studio.addService,
        icon: <Plus className="h-3.5 w-3.5" />,
        onRun: () => onOpenAdd("service"),
      },
      {
        id: "act-add-ep",
        group: "actions",
        label: t.studio.addEndpoint,
        icon: <Plus className="h-3.5 w-3.5" />,
        onRun: () => onOpenAdd("endpoint"),
      },
      {
        id: "act-add-edge",
        group: "actions",
        label: t.studio.addEdge,
        icon: <Plus className="h-3.5 w-3.5" />,
        onRun: () => onOpenAdd("edge"),
      },
      {
        id: "act-add-prj",
        group: "actions",
        label: t.studio.addProject,
        icon: <Plus className="h-3.5 w-3.5" />,
        onRun: () => onOpenAdd("project"),
      },
      {
        id: "act-view-graph",
        group: "actions",
        label: t.studio.views.graph,
        icon: <GitBranch className="h-3.5 w-3.5" />,
        onRun: () => onSwitchView("graph"),
      },
      {
        id: "act-view-tree",
        group: "actions",
        label: t.studio.views.tree,
        icon: <ListTree className="h-3.5 w-3.5" />,
        onRun: () => onSwitchView("tree"),
      },
      {
        id: "act-view-matrix",
        group: "actions",
        label: t.studio.views.matrix,
        icon: <Grid3X3 className="h-3.5 w-3.5" />,
        onRun: () => onSwitchView("matrix"),
      },
      {
        id: "act-view-audit",
        group: "actions",
        label: t.studio.views.audit,
        icon: <ShieldAlert className="h-3.5 w-3.5" />,
        onRun: () => onSwitchView("audit"),
      },
      {
        id: "act-view-diff",
        group: "actions",
        label: t.studio.views.diff,
        icon: <GitCompareArrows className="h-3.5 w-3.5" />,
        onRun: () => onSwitchView("diff"),
      },
      ...(onDuplicateWorkspace
        ? [
            {
              id: "act-dup-ws",
              group: "actions" as const,
              label: t.studio.toast.duplicateWorkspace,
              icon: <CopyPlus className="h-3.5 w-3.5" />,
              onRun: onDuplicateWorkspace,
            },
          ]
        : []),
      ...(onDownloadSvg
        ? [
            {
              id: "act-dl-svg",
              group: "actions" as const,
              label: t.studio.canvas.downloadSvg,
              icon: <ImageDown className="h-3.5 w-3.5" />,
              onRun: onDownloadSvg,
            },
          ]
        : []),
      ...(onDownloadPng
        ? [
            {
              id: "act-dl-png",
              group: "actions" as const,
              label: t.studio.palette.downloadPng,
              icon: <ImageDown className="h-3.5 w-3.5" />,
              onRun: onDownloadPng,
            },
          ]
        : []),
      ...(onTogglePresentation
        ? [
            {
              id: "act-presentation",
              group: "actions" as const,
              label: t.studio.palette.togglePresentation,
              icon: <Maximize2 className="h-3.5 w-3.5" />,
              onRun: onTogglePresentation,
            },
          ]
        : []),
      ...(onEditWorkspaceMeta
        ? [
            {
              id: "act-ws-meta",
              group: "actions" as const,
              label: t.studio.palette.editWorkspaceMeta,
              icon: <SlidersHorizontal className="h-3.5 w-3.5" />,
              onRun: onEditWorkspaceMeta,
            },
          ]
        : []),
      {
        id: "act-share",
        group: "actions",
        label: t.studio.palette.copyShareLink,
        icon: <Share2 className="h-3.5 w-3.5" />,
        onRun: onShare,
      },
      ...(onCopyReadmeBadge
        ? [
            {
              id: "act-readme-badge",
              group: "actions" as const,
              label: t.studio.palette.copyReadmeBadge,
              icon: <Share2 className="h-3.5 w-3.5" />,
              onRun: onCopyReadmeBadge,
            },
          ]
        : []),
      {
        id: "act-io",
        group: "actions",
        label: t.studio.importExport,
        icon: <FileUp className="h-3.5 w-3.5" />,
        onRun: onOpenImportExport,
      },
      {
        id: "act-theme",
        group: "actions",
        label: t.studio.palette.toggleTheme,
        icon:
          theme === "dark" ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          ),
        onRun: toggleTheme,
      },
      {
        id: "act-lang",
        group: "actions",
        label: t.studio.palette.switchLanguage,
        icon: <Languages className="h-3.5 w-3.5" />,
        onRun: () => setLocale(locale === "en" ? "tr" : "en"),
      },
    ];

    if (canUndo) {
      list.push({
        id: "act-undo",
        group: "actions",
        label: t.studio.undo,
        icon: <Undo2 className="h-3.5 w-3.5" />,
        onRun: onUndo,
      });
    }
    if (canRedo) {
      list.push({
        id: "act-redo",
        group: "actions",
        label: t.studio.redo,
        icon: <Redo2 className="h-3.5 w-3.5" />,
        onRun: onRedo,
      });
    }

    for (const ep of doc.endpoints) {
      list.push({
        id: `ep-${ep.id}`,
        group: "endpoints",
        label: ep.path,
        subtitle: `${ep.name} · ${svcMap.get(ep.serviceId) ?? ""}`,
        keywords: `${ep.method} ${ep.summary}`,
        method: ep.method,
        onRun: () => onSelectNode({ kind: "endpoint", id: ep.id }),
      });
    }

    for (const svc of doc.services) {
      list.push({
        id: `svc-${svc.id}`,
        group: "services",
        label: svc.name,
        subtitle: svc.baseUrl,
        icon: <Server className="h-3.5 w-3.5 text-indigo-400" />,
        onRun: () => onSelectNode({ kind: "service", id: svc.id }),
      });
    }

    for (const prj of doc.projects) {
      list.push({
        id: `prj-${prj.id}`,
        group: "projects",
        label: prj.name,
        subtitle: `${t.enums.projectType[prj.type]} · ${prj.endpointIds.length} endpoints`,
        icon: <FolderGit2 className="h-3.5 w-3.5 text-emerald-400" />,
        onRun: () => onSelectNode({ kind: "project", id: prj.id }),
      });
    }

    for (const ws of workspaces) {
      list.push({
        id: `ws-${ws.id}`,
        group: "workspaces",
        label: ws.name,
        subtitle: ws.isPreset ? t.studio.presetsGroup : t.studio.savedWorkspaces,
        onRun: () => onSwitchWorkspace(ws.id),
      });
    }

    return list;
  }, [
    canRedo,
    canUndo,
    doc,
    locale,
    onOpenAdd,
    onOpenImportExport,
    onRedo,
    onSelectNode,
    onShare,
    onCopyReadmeBadge,
    onSwitchView,
    onSwitchWorkspace,
    onDuplicateWorkspace,
    onDownloadSvg,
    onDownloadPng,
    onTogglePresentation,
    onEditWorkspaceMeta,
    onUndo,
    setLocale,
    t,
    theme,
    toggleTheme,
    workspaces,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 40);
    return items.filter((item) =>
      `${item.label} ${item.subtitle ?? ""} ${item.keywords ?? ""}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const groupLabels: Record<CommandItem["group"], string> = {
    actions: t.studio.palette.actions,
    endpoints: t.studio.palette.endpoints,
    services: t.studio.palette.services,
    projects: t.studio.palette.projects,
    workspaces: t.studio.palette.workspaces,
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter" && filtered[activeIndex]) {
      e.preventDefault();
      filtered[activeIndex].onRun();
      onClose();
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-[12vh] backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-[#0f172a]">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.studio.palette.placeholder}
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          <kbd className="rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
            ESC
          </kbd>
        </div>

        <div className="max-h-[380px] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              {t.studio.palette.noResults}
            </p>
          ) : (
            filtered.map((item, idx) => {
              const showHeader =
                idx === 0 || filtered[idx - 1].group !== item.group;
              return (
                <React.Fragment key={item.id}>
                  {showHeader && (
                    <div className="px-2.5 pt-2.5 pb-1 text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                      {groupLabels[item.group]}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.onRun();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      idx === activeIndex
                        ? "bg-sky-500/12 text-sky-700 dark:text-sky-300"
                        : "text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/50"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {item.method ? (
                        <MethodBadge method={item.method} size="xs" />
                      ) : item.icon ? (
                        <span className="shrink-0 opacity-80">{item.icon}</span>
                      ) : null}
                      <span
                        className={`truncate font-medium ${
                          item.method ? "font-mono text-xs" : ""
                        }`}
                      >
                        {item.label}
                      </span>
                    </span>
                    {item.subtitle && (
                      <span className="max-w-[200px] shrink-0 truncate text-[10.5px] text-slate-400">
                        {item.subtitle}
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
