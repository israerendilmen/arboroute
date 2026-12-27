"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  FileUp,
  Globe,
  Handshake,
  ImageDown,
  Map as MapIcon,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Server,
  Smartphone,
  Terminal,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { MethodBadge, StatusDot } from "@/components/ui/MethodBadge";
import {
  downloadBlobFile,
  downloadTextFile,
  exportSvgToPngBlob,
} from "@/lib/download";
import { exportApiTreeToSvg } from "@/lib/exporters";
import {
  computeImpactAnalysis,
  computeTreeLayout,
  getEdgeColor,
  slugify,
} from "@/lib/graph";
import type {
  ApiTreeDocument,
  CanvasFilters,
  EdgeRelationType,
  ProjectType,
  SelectionTarget,
} from "@/types/apitree";

const EDGE_RELATIONS: EdgeRelationType[] = [
  "calls",
  "triggers",
  "authenticates",
  "reads-from",
  "publishes",
];

export interface ActiveFlowHop {
  edgeId: string;
  fromId: string;
  toId: string;
  stepIndex: number;
  totalSteps: number;
  relationLabel: string;
  fromPath: string;
  toPath: string;
  cumulativeSyncMs: number;
  async: boolean;
}

export interface FlowStepperControls {
  playing: boolean;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  onStop: () => void;
}

interface ApiTreeCanvasProps {
  document: ApiTreeDocument;
  filters?: CanvasFilters;
  selection: SelectionTarget;
  onSelect: (target: SelectionTarget) => void;
  onEditNode?: (target: SelectionTarget) => void;
  activeFlowHop?: ActiveFlowHop | null;
  flowControls?: FlowStepperControls | null;
  hasActiveFilters?: boolean;
  onClearFilters?: () => void;
  onQuickAddService?: () => void;
  onOpenImport?: () => void;
  onSvgDownloaded?: () => void;
  onPngDownloaded?: () => void;
  compact?: boolean;
  className?: string;
}

function ProjectIcon({ type, className }: { type: ProjectType; className?: string }) {
  switch (type) {
    case "web":
      return <Globe className={className} />;
    case "mobile":
      return <Smartphone className={className} />;
    case "service":
      return <Server className={className} />;
    case "cli":
      return <Terminal className={className} />;
    case "partner":
      return <Handshake className={className} />;
    case "cron":
      return <Clock className={className} />;
  }
}

export function ApiTreeCanvas({
  document: doc,
  filters,
  selection,
  onSelect,
  onEditNode,
  activeFlowHop = null,
  flowControls = null,
  hasActiveFilters = false,
  onClearFilters,
  onQuickAddService,
  onOpenImport,
  onSvgDownloaded,
  onPngDownloaded,
  compact = false,
  className = "",
}: ApiTreeCanvasProps) {
  const { t, theme } = useApp();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const layout = useMemo(() => computeTreeLayout(doc, filters), [doc, filters]);
  const impact = useMemo(
    () => computeImpactAnalysis(doc, selection),
    [doc, selection]
  );

  const [scale, setScale] = useState(compact ? 0.72 : 0.9);
  const [pan, setPan] = useState({ x: 16, y: 12 });
  const [isDragging, setIsDragging] = useState(false);
  const [showMinimap, setShowMinimap] = useState(!compact);
  const [containerSize, setContainerSize] = useState({ w: 900, h: 600 });
  const [activeRelation, setActiveRelation] = useState<EdgeRelationType | null>(
    null
  );

  const dragStateRef = useRef<{
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const fitToView = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const cw = el.clientWidth;
    const ch = el.clientHeight;
    if (cw <= 0 || ch <= 0) return;
    setContainerSize({ w: cw, h: ch });

    const pad = compact ? 16 : 32;
    const sx = (cw - pad * 2) / Math.max(layout.width, 1);
    const sy = (ch - pad * 2) / Math.max(layout.height, 1);
    const nextScale = Math.max(0.32, Math.min(1.05, Math.min(sx, sy)));
    const nextX = (cw - layout.width * nextScale) / 2;
    const nextY = Math.max(12, (ch - layout.height * nextScale) / 2);

    setScale(Number.isFinite(nextScale) ? nextScale : 0.8);
    setPan({
      x: Number.isFinite(nextX) ? nextX : 16,
      y: Number.isFinite(nextY) ? nextY : 12,
    });
  }, [compact, layout.height, layout.width]);

  useEffect(() => {
    fitToView();
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 0 && rect.height > 0) {
        setContainerSize({ w: rect.width, h: rect.height });
      }
      if (compact) fitToView();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [doc.id, fitToView, compact]);

  const handleQuickSvgDownload = () => {
    const svg = exportApiTreeToSvg(doc, theme);
    downloadTextFile(svg, `arboroute-${slugify(doc.name)}.svg`, "image/svg+xml");
    onSvgDownloaded?.();
  };

  const handleQuickPngDownload = async () => {
    try {
      const svg = exportApiTreeToSvg(doc, theme);
      const blob = await exportSvgToPngBlob(svg, 2);
      downloadBlobFile(blob, `arboroute-${slugify(doc.name)}.png`);
      onPngDownloaded?.();
    } catch {
      // swallow rasterization error on quick action button
    }
  };

  const miniW = 168;
  const miniH = 112;
  const miniScale = Math.min(
    (miniW - 12) / Math.max(layout.width, 1),
    (miniH - 12) / Math.max(layout.height, 1)
  );
  const miniOffsetX = (miniW - layout.width * miniScale) / 2;
  const miniOffsetY = (miniH - layout.height * miniScale) / 2;

  const vpX = (-pan.x / Math.max(scale, 0.01)) * miniScale + miniOffsetX;
  const vpY = (-pan.y / Math.max(scale, 0.01)) * miniScale + miniOffsetY;
  const vpW = (containerSize.w / Math.max(scale, 0.01)) * miniScale;
  const vpH = (containerSize.h / Math.max(scale, 0.01)) * miniScale;

  const handleMinimapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const worldX = (mx - miniOffsetX) / Math.max(miniScale, 0.001);
    const worldY = (my - miniOffsetY) / Math.max(miniScale, 0.001);
    setPan({
      x: containerSize.w / 2 - worldX * scale,
      y: containerSize.h / 2 - worldY * scale,
    });
  };

  const zoomAt = useCallback((factor: number) => {
    const el = containerRef.current;
    const cx = el ? el.clientWidth / 2 : 400;
    const cy = el ? el.clientHeight / 2 : 250;
    setScale((prev) => {
      const next = Math.max(0.3, Math.min(1.8, prev * factor));
      const ratio = next / prev;
      setPan((p) => ({
        x: cx - (cx - p.x) * ratio,
        y: cy - (cy - p.y) * ratio,
      }));
      return next;
    });
  }, []);

  useEffect(() => {
    if (compact) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        zoomAt(1.18);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        zoomAt(0.85);
      } else if (e.key === "0") {
        e.preventDefault();
        fitToView();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [compact, fitToView, zoomAt]);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (compact && !e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.09 : 0.91;
    const rect = containerRef.current?.getBoundingClientRect();
    const mx = rect ? e.clientX - rect.left : 0;
    const my = rect ? e.clientY - rect.top : 0;
    setScale((prev) => {
      const next = Math.max(0.3, Math.min(1.8, prev * factor));
      const ratio = next / prev;
      setPan((p) => ({
        x: mx - (mx - p.x) * ratio,
        y: my - (my - p.y) * ratio,
      }));
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest("[data-node-card='true']")) return;
    if ((e.target as HTMLElement).closest("[data-canvas-ui='true']")) return;
    dragStateRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: pan.x,
      originY: pan.y,
      moved: false,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    if (!ds) return;
    const dx = e.clientX - ds.startX;
    const dy = e.clientY - ds.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      ds.moved = true;
    }
    setPan({ x: ds.originX + dx, y: ds.originY + dy });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current;
    dragStateRef.current = null;
    setIsDragging(false);
    if (ds && !ds.moved) {
      onSelect(null);
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const hasSelection = selection !== null;

  const endpointCountByService = useMemo(() => {
    const map = new Map<string, number>();
    for (const ep of doc.endpoints) {
      map.set(ep.serviceId, (map.get(ep.serviceId) ?? 0) + 1);
    }
    return map;
  }, [doc.endpoints]);

  const projectCountByEndpoint = useMemo(() => {
    const map = new Map<string, number>();
    for (const prj of doc.projects) {
      for (const eid of prj.endpointIds) {
        map.set(eid, (map.get(eid) ?? 0) + 1);
      }
    }
    return map;
  }, [doc.projects]);

  const isEmpty =
    layout.serviceNodes.length === 0 &&
    layout.endpointNodes.length === 0 &&
    layout.projectNodes.length === 0;

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      className={`bg-dot-grid relative overflow-hidden bg-slate-50/90 select-none dark:bg-[#080d18] ${
        isDragging ? "cursor-grabbing" : "cursor-grab"
      } ${className}`}
    >
      {isEmpty ? (
        <div className="flex h-full items-center justify-center p-8 text-center">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-200 bg-white/95 px-6 py-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/95">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {t.studio.canvas.empty}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hasActiveFilters && onClearFilters && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  <X className="h-3.5 w-3.5" />
                  {t.studio.filters.clear}
                </button>
              )}
              {!hasActiveFilters && onQuickAddService && (
                <button
                  type="button"
                  onClick={onQuickAddService}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.studio.canvas.addFirstService}
                </button>
              )}
              {!hasActiveFilters && onOpenImport && (
                <button
                  type="button"
                  onClick={onOpenImport}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  {t.studio.canvas.importSpec}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          style={{
            width: layout.width,
            height: layout.height,
            transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${scale})`,
            transformOrigin: "0 0",
          }}
          className="relative"
        >
          {/* Column headers */}
          <div
            style={{ left: layout.columnHeaders.servicesX, top: 28 }}
            className="pointer-events-none absolute flex items-center gap-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
          >
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            {t.studio.canvas.colServices}
          </div>
          <div
            style={{ left: layout.columnHeaders.endpointsX, top: 28 }}
            className="pointer-events-none absolute flex items-center gap-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
          >
            <span className="h-2 w-2 rounded-full bg-sky-500" />
            {t.studio.canvas.colEndpoints}
          </div>
          <div
            style={{ left: layout.columnHeaders.projectsX, top: 28 }}
            className="pointer-events-none absolute flex items-center gap-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase dark:text-slate-400"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {t.studio.canvas.colProjects}
          </div>

          {/* SVG Connectors */}
          <svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            className="pointer-events-none absolute inset-0 overflow-visible"
          >
            <defs>
              {["#38bdf8", "#f59e0b", "#a78bfa", "#10b981", "#f43f5e"].map((col) => (
                <marker
                  key={col}
                  id={`arrow-${col.slice(1)}`}
                  viewBox="0 0 10 10"
                  refX="8.5"
                  refY="5"
                  markerWidth="6.5"
                  markerHeight="6.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.2 L 9.5 5 L 0 8.8 z" fill={col} />
                </marker>
              ))}
            </defs>

            {/* Service -> Root Endpoint stems */}
            {layout.serviceCurves.map((c) => {
              const active =
                !hasSelection ||
                (impact.highlightedServiceIds.has(c.serviceId ?? "") &&
                  impact.highlightedEndpointIds.has(c.toEndpointId ?? ""));
              return (
                <path
                  key={c.id}
                  d={c.path}
                  fill="none"
                  stroke={c.color}
                  strokeWidth={active && hasSelection ? 2.4 : 1.75}
                  strokeOpacity={hasSelection ? (active ? 0.85 : 0.1) : 0.42}
                  className="transition-all duration-200"
                />
              );
            })}

            {/* Parent -> Child endpoint branches */}
            {layout.parentCurves.map((c) => {
              const active =
                !hasSelection ||
                (impact.highlightedEndpointIds.has(c.fromEndpointId ?? "") &&
                  impact.highlightedEndpointIds.has(c.toEndpointId ?? ""));
              return (
                <path
                  key={c.id}
                  d={c.path}
                  fill="none"
                  stroke={c.color}
                  strokeWidth={active && hasSelection ? 2.2 : 1.6}
                  strokeOpacity={hasSelection ? (active ? 0.9 : 0.1) : 0.55}
                  className="transition-all duration-200"
                />
              );
            })}

            {/* Endpoint -> Connected Project ribbons */}
            {layout.projectCurves.map((c) => {
              const active =
                !hasSelection ||
                (impact.highlightedProjectIds.has(c.projectId ?? "") &&
                  impact.highlightedEndpointIds.has(c.fromEndpointId ?? ""));
              return (
                <path
                  key={c.id}
                  d={c.path}
                  fill="none"
                  stroke={c.color}
                  strokeWidth={active && hasSelection ? 2.2 : 1.2}
                  strokeOpacity={hasSelection ? (active ? 0.72 : 0.05) : 0.22}
                  className="transition-all duration-200"
                />
              );
            })}

            {/* Inter-endpoint dependency arcs */}
            {layout.edgeCurves.map((c) => {
              const isFlowEdge = activeFlowHop?.edgeId === c.id;
              const matchesRelation =
                !activeRelation || c.relation === activeRelation;
              const active = activeFlowHop
                ? isFlowEdge
                : matchesRelation &&
                  (!hasSelection || impact.highlightedEdgeIds.has(c.id));
              const markerId = `arrow-${c.color.slice(1)}`;
              const dimmed =
                Boolean(activeFlowHop) || hasSelection || activeRelation !== null;
              return (
                <g
                  key={c.id}
                  style={{ opacity: dimmed ? (active ? 1 : 0.08) : 0.82 }}
                  className="transition-opacity duration-200"
                >
                  <path
                    d={c.path}
                    fill="none"
                    stroke={c.color}
                    strokeWidth={isFlowEdge ? 3.5 : active && dimmed ? 2.6 : 1.9}
                    strokeDasharray={
                      c.async || isFlowEdge ? "6 5" : undefined
                    }
                    markerEnd={`url(#${markerId})`}
                    className={
                      c.async || isFlowEdge || (dimmed && active)
                        ? "animate-dash-flow"
                        : undefined
                    }
                  />
                </g>
              );
            })}
          </svg>

          {/* Edge relation pill labels */}
          {layout.edgeCurves.map((c) => {
            if (c.labelX === undefined || c.labelY === undefined) return null;
            const matchesRelation =
              !activeRelation || c.relation === activeRelation;
            const active =
              matchesRelation &&
              (!hasSelection || impact.highlightedEdgeIds.has(c.id));
            if (!active && (hasSelection || activeRelation)) return null;
            if (!hasSelection && !activeRelation && compact) return null;
            return (
              <div
                key={`lbl-${c.id}`}
                style={{
                  left: c.labelX,
                  top: c.labelY,
                  transform: "translate(-50%, -50%)",
                  borderColor: `${c.color}55`,
                }}
                className="pointer-events-none absolute rounded-full border bg-white/95 px-2 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap text-slate-700 shadow-xs backdrop-blur-xs dark:bg-slate-900/95 dark:text-slate-200"
              >
                <span
                  className="mr-1 inline-block h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: c.color }}
                />
                {c.label}
              </div>
            );
          })}

          {/* Service nodes */}
          {layout.serviceNodes.map((node) => {
            const svc = node.data;
            const isSelected =
              selection?.kind === "service" && selection.id === svc.id;
            const isHighlighted =
              !hasSelection || impact.highlightedServiceIds.has(svc.id);
            const count = endpointCountByService.get(svc.id) ?? 0;

            return (
              <button
                key={svc.id}
                type="button"
                data-node-card="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ kind: "service", id: svc.id });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onEditNode?.({ kind: "service", id: svc.id });
                }}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  height: node.height,
                  opacity: isHighlighted ? 1 : 0.22,
                  borderColor: isSelected ? svc.color : undefined,
                  boxShadow: isSelected
                    ? `0 0 0 2px ${svc.color}44, 0 10px 28px -8px ${svc.color}55`
                    : undefined,
                }}
                className="group absolute flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-[#0f172a]"
              >
                <span
                  style={{ backgroundColor: svc.color }}
                  className="absolute inset-y-0 left-0 w-1.5"
                />
                <div className="flex items-start justify-between gap-2 pl-1.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                      {svc.name}
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500 dark:text-slate-400">
                      {svc.baseUrl}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {count}
                  </span>
                </div>
                <p className="line-clamp-2 pl-1.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
                  {svc.description}
                </p>
              </button>
            );
          })}

          {/* Endpoint nodes */}
          {layout.endpointNodes.map((node) => {
            const ep = node.data;
            const isSelected =
              selection?.kind === "endpoint" && selection.id === ep.id;
            const isFlowFrom = activeFlowHop?.fromId === ep.id;
            const isFlowTo = activeFlowHop?.toId === ep.id;
            const isHighlighted = activeFlowHop
              ? isFlowFrom || isFlowTo
              : !hasSelection || impact.highlightedEndpointIds.has(ep.id);
            const prjCount = projectCountByEndpoint.get(ep.id) ?? 0;

            return (
              <button
                key={ep.id}
                type="button"
                data-node-card="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ kind: "endpoint", id: ep.id });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onEditNode?.({ kind: "endpoint", id: ep.id });
                }}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  height: node.height,
                  opacity: isHighlighted ? 1 : 0.2,
                  boxShadow: isFlowTo
                    ? "0 0 0 2.5px rgba(245,158,11,0.75), 0 14px 28px -8px rgba(245,158,11,0.55)"
                    : isFlowFrom
                      ? "0 0 0 2.5px rgba(56,189,248,0.8), 0 14px 28px -8px rgba(56,189,248,0.55)"
                      : isSelected
                        ? "0 0 0 2px rgba(56,189,248,0.55), 0 12px 24px -10px rgba(56,189,248,0.45)"
                        : undefined,
                }}
                className={`group absolute flex flex-col justify-between rounded-xl border bg-white px-3.5 py-2.5 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-[#0f172a] ${
                  isFlowTo
                    ? "border-amber-500 dark:border-amber-400"
                    : isFlowFrom || isSelected
                      ? "border-sky-500 dark:border-sky-400"
                      : ep.status === "deprecated"
                        ? "border-rose-300/90 dark:border-rose-500/40"
                        : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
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
                  <StatusDot
                    status={ep.status}
                    title={t.enums.status[ep.status]}
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {ep.name}
                  </span>
                  <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px] text-slate-400">
                    {ep.avgLatencyMs ? <span>{ep.avgLatencyMs}ms</span> : null}
                    {prjCount > 0 && (
                      <span className="rounded bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                        {prjCount}p
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          {/* Connected Project nodes */}
          {layout.projectNodes.map((node) => {
            const prj = node.data;
            const isSelected =
              selection?.kind === "project" && selection.id === prj.id;
            const isHighlighted =
              !hasSelection || impact.highlightedProjectIds.has(prj.id);
            const usesDeprecated = prj.endpointIds.some(
              (eid) =>
                doc.endpoints.find((ep) => ep.id === eid)?.status === "deprecated"
            );

            return (
              <button
                key={prj.id}
                type="button"
                data-node-card="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect({ kind: "project", id: prj.id });
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onEditNode?.({ kind: "project", id: prj.id });
                }}
                style={{
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  height: node.height,
                  opacity: isHighlighted ? 1 : 0.22,
                  borderColor: isSelected ? prj.color : undefined,
                  boxShadow: isSelected
                    ? `0 0 0 2px ${prj.color}44, 0 10px 28px -8px ${prj.color}55`
                    : undefined,
                }}
                className="group absolute flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-[#0f172a]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      style={{
                        backgroundColor: `${prj.color}22`,
                        color: prj.color,
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
                    >
                      <ProjectIcon type={prj.type} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold text-slate-900 dark:text-white">
                        {prj.name}
                      </div>
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        {t.enums.projectType[prj.type]} · {prj.environment}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {prj.endpointIds.length} {t.studio.canvas.endpointsCount}
                  </span>
                  {usesDeprecated && (
                    <span className="rounded-full bg-rose-500/12 px-1.5 py-0.5 text-[9px] font-semibold text-rose-600 dark:text-rose-300">
                      {t.studio.canvas.deprecatedBadge}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Interactive Edge Relation Legend (Studio mode) */}
      {!compact && layout.edgeCurves.length > 0 && (
        <div
          data-canvas-ui="true"
          className="absolute top-3 right-3 z-20 hidden flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white/90 p-1 shadow-xs backdrop-blur-md md:flex dark:border-slate-800 dark:bg-slate-900/90"
        >
          <button
            type="button"
            onClick={() => setActiveRelation(null)}
            className={`rounded-lg px-2 py-1 text-[10px] font-semibold transition ${
              activeRelation === null
                ? "bg-slate-900 text-white dark:bg-slate-700"
                : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
            }`}
          >
            {t.studio.legend.all}
          </button>
          {EDGE_RELATIONS.map((rel) => {
            const color = getEdgeColor(rel);
            const active = activeRelation === rel;
            return (
              <button
                key={rel}
                type="button"
                onClick={() => setActiveRelation(active ? null : rel)}
                style={
                  active
                    ? { backgroundColor: `${color}22`, color }
                    : undefined
                }
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {t.enums.relation[rel]}
              </button>
            );
          })}
        </div>
      )}

      {/* Canvas Mini-Map (Studio mode) */}
      {!compact && showMinimap && !isEmpty && (
        <div
          data-canvas-ui="true"
          onClick={handleMinimapClick}
          title={t.studio.canvas.minimapJump}
          style={{ width: miniW, height: miniH }}
          className="absolute right-3 bottom-14 z-20 hidden cursor-crosshair overflow-hidden rounded-xl border border-slate-200 bg-white/90 shadow-md backdrop-blur-md md:block dark:border-slate-700 dark:bg-slate-900/92"
        >
          <svg
            width={miniW}
            height={miniH}
            viewBox={`0 0 ${miniW} ${miniH}`}
            className="pointer-events-none block"
          >
            {layout.serviceNodes.map((n) => (
              <rect
                key={`mm-s-${n.id}`}
                x={n.x * miniScale + miniOffsetX}
                y={n.y * miniScale + miniOffsetY}
                width={Math.max(4, n.width * miniScale)}
                height={Math.max(3, n.height * miniScale)}
                rx={1.5}
                fill={n.data.color}
                fillOpacity={0.75}
              />
            ))}
            {layout.endpointNodes.map((n) => (
              <rect
                key={`mm-e-${n.id}`}
                x={n.x * miniScale + miniOffsetX}
                y={n.y * miniScale + miniOffsetY}
                width={Math.max(4, n.width * miniScale)}
                height={Math.max(2, n.height * miniScale)}
                rx={1}
                fill={n.data.status === "deprecated" ? "#f43f5e" : "#38bdf8"}
                fillOpacity={0.65}
              />
            ))}
            {layout.projectNodes.map((n) => (
              <rect
                key={`mm-p-${n.id}`}
                x={n.x * miniScale + miniOffsetX}
                y={n.y * miniScale + miniOffsetY}
                width={Math.max(4, n.width * miniScale)}
                height={Math.max(3, n.height * miniScale)}
                rx={1.5}
                fill={n.data.color}
                fillOpacity={0.75}
              />
            ))}
            <rect
              x={vpX}
              y={vpY}
              width={Math.max(10, vpW)}
              height={Math.max(10, vpH)}
              rx={2}
              fill="rgba(56,189,248,0.12)"
              stroke="#38bdf8"
              strokeWidth={1.25}
            />
          </svg>
        </div>
      )}

      {/* Floating Zoom Toolbar */}
      <div
        data-canvas-ui="true"
        className="absolute right-3 bottom-3 z-20 flex items-center gap-1 rounded-xl border border-slate-200 bg-white/90 p-1 shadow-sm backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90"
      >
        <button
          type="button"
          onClick={() => zoomAt(0.85)}
          title={t.studio.canvas.zoomOut}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-11 text-center font-mono text-[11px] font-medium text-slate-600 dark:text-slate-300">
          {Math.round(scale * 100)}%
        </span>
        <button
          type="button"
          onClick={() => zoomAt(1.18)}
          title={t.studio.canvas.zoomIn}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
        <button
          type="button"
          onClick={fitToView}
          title={t.studio.canvas.fit}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            setScale(1);
            setPan({ x: 24, y: 20 });
          }}
          title={t.studio.canvas.reset}
          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
        {!compact && (
          <>
            <div className="mx-0.5 h-4 w-px bg-slate-200 dark:bg-slate-700" />
            <button
              type="button"
              onClick={() => setShowMinimap((v) => !v)}
              title={t.studio.canvas.toggleMinimap}
              className={`hidden h-7 w-7 items-center justify-center rounded-lg md:flex ${
                showMinimap
                  ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={handleQuickSvgDownload}
              title={t.studio.canvas.downloadSvg}
              aria-label={t.studio.canvas.downloadSvg}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ImageDown className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => void handleQuickPngDownload()}
              title={t.studio.canvas.downloadPng}
              aria-label={t.studio.canvas.downloadPng}
              className="flex h-7 items-center justify-center rounded-lg px-1.5 font-mono text-[10px] font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              PNG
            </button>
          </>
        )}
      </div>

      {/* Interactive Flow Stepper HUD */}
      {!compact && activeFlowHop && flowControls && (
        <div
          data-canvas-ui="true"
          className="absolute bottom-14 left-3 z-30 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 rounded-2xl border border-sky-500/35 bg-white/95 px-3 py-2 shadow-xl backdrop-blur-md dark:border-sky-500/30 dark:bg-slate-900/95"
        >
          <span className="rounded-full bg-sky-500/15 px-2 py-0.5 font-mono text-[10.5px] font-bold text-sky-700 dark:text-sky-300">
            {t.studio.flow.step} {activeFlowHop.stepIndex + 1} {t.studio.flow.of}{" "}
            {activeFlowHop.totalSteps}
          </span>
          <div className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-slate-700 dark:text-slate-200">
            <span className="max-w-[140px] truncate">{activeFlowHop.fromPath}</span>
            <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-700 dark:text-amber-300">
              {activeFlowHop.relationLabel}
            </span>
            <span className="max-w-[140px] truncate font-semibold text-slate-900 dark:text-white">
              {activeFlowHop.toPath}
            </span>
          </div>
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {activeFlowHop.async
              ? t.studio.flow.asyncHop
              : `${activeFlowHop.cumulativeSyncMs}ms`}
          </span>
          <div className="flex items-center gap-0.5 border-l border-slate-200 pl-2 dark:border-slate-700">
            <button
              type="button"
              onClick={flowControls.onPrev}
              disabled={activeFlowHop.stepIndex <= 0}
              aria-label={t.studio.flow.prev}
              title={t.studio.flow.prev}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={flowControls.onTogglePlay}
              aria-label={
                flowControls.playing ? t.studio.flow.pause : t.studio.flow.play
              }
              title={
                flowControls.playing ? t.studio.flow.pause : t.studio.flow.play
              }
              className="flex h-6 w-6 items-center justify-center rounded-md bg-sky-500 text-slate-950 hover:bg-sky-400"
            >
              {flowControls.playing ? (
                <Pause className="h-3 w-3" />
              ) : (
                <Play className="h-3 w-3" />
              )}
            </button>
            <button
              type="button"
              onClick={flowControls.onNext}
              disabled={activeFlowHop.stepIndex >= activeFlowHop.totalSteps - 1}
              aria-label={t.studio.flow.next}
              title={t.studio.flow.next}
              className="flex h-6 w-6 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={flowControls.onStop}
              aria-label={t.studio.flow.stop}
              title={t.studio.flow.stop}
              className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-md text-slate-500 hover:bg-rose-500/10 hover:text-rose-500"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Hint / Clear Selection pill (offset right of dev indicator) */}
      <div
        data-canvas-ui="true"
        className="absolute bottom-3 left-3 z-20 flex items-center gap-2"
      >
        {hasSelection ? (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-white/95 px-2.5 py-1.5 text-xs font-medium text-sky-700 shadow-sm backdrop-blur-md transition hover:bg-sky-50 dark:bg-slate-900/95 dark:text-sky-300 dark:hover:bg-slate-800"
          >
            <X className="h-3.5 w-3.5" />
            {t.studio.canvas.clearSelection}
          </button>
        ) : (
          !compact && (
            <div className="hidden rounded-xl border border-slate-200/80 bg-white/80 px-2.5 py-1.5 text-[11px] text-slate-500 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-900/80 dark:text-slate-400 sm:block">
              {t.studio.canvas.clickHint}
            </div>
          )
        )}
      </div>
    </div>
  );
}
