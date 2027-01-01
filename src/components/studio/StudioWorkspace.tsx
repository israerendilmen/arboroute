"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronDown,
  Command,
  CopyPlus,
  FileUp,
  GitBranch,
  GitCompareArrows,
  Grid3X3,
  Keyboard,
  ListTree,
  Maximize2,
  Minimize2,
  Moon,
  Plus,
  Pencil,
  Redo2,
  RotateCcw,
  Search,
  Share2,
  ShieldAlert,
  SlidersHorizontal,
  Sun,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Logo } from "@/components/ui/Logo";
import {
  ApiTreeCanvas,
  type ActiveFlowHop,
} from "@/components/graph/ApiTreeCanvas";
import { PRESET_DOCUMENTS } from "@/data/presets";
import {
  computeCallChainTrace,
  runArchitectureAudit,
} from "@/lib/audit";
import {
  downloadBlobFile,
  downloadTextFile,
  exportSvgToPngBlob,
} from "@/lib/download";
import { exportApiTreeToSvg } from "@/lib/exporters";
import {
  collectUniqueTags,
  slugify,
  validateApiTreeDocument,
} from "@/lib/graph";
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
import { createUniqueId, DOCUMENT_LIMITS, isSafeKey } from "@/lib/security";
import {
  decodeTreeFromHash,
  encodeTreeToHash,
  generateReadmeBadgeMarkdown,
} from "@/lib/share";
import type {
  ApiEdge,
  ApiEndpoint,
  ApiService,
  ApiTreeDocument,
  CanvasFilters,
  ConnectedProject,
  EndpointStatus,
  HttpMethod,
  SelectionTarget,
  ViewMode,
} from "@/types/apitree";
import { BranchListView } from "./BranchListView";
import { ProjectMatrixView } from "./ProjectMatrixView";
import { HealthAuditView } from "./HealthAuditView";
import { DiffView } from "./DiffView";
import { InspectorDrawer } from "./InspectorDrawer";
import { EntityModal, type ModalRequest } from "./EntityModal";
import { ImportExportModal } from "./ImportExportModal";
import { CommandPalette } from "./CommandPalette";
import { ShortcutsModal } from "./ShortcutsModal";

const LEGACY_V1_STORAGE_KEY = "apitree.workspace.v1";
const LEGACY_V2_WORKSPACES_KEY = "apitree.workspaces.v2";
const LEGACY_V2_ACTIVE_KEY = "apitree.activeWorkspaceId.v2";
const WORKSPACES_KEY = "arboroute.workspaces.v2";
const ACTIVE_WS_KEY = "arboroute.activeWorkspaceId.v2";
const MAX_HISTORY = 30;

function cloneDoc(doc: ApiTreeDocument): ApiTreeDocument {
  return JSON.parse(JSON.stringify(doc)) as ApiTreeDocument;
}

function createBlankDoc(): ApiTreeDocument {
  return {
    id: createUniqueId("custom"),
    name: "Untitled API Tree",
    version: "0.1.0",
    description: "Start by adding services, endpoints, and connected projects.",
    updatedAt: new Date().toISOString().slice(0, 10),
    services: [
      {
        id: "svc-core",
        name: "Core API",
        baseUrl: "https://api.example.com/v1",
        description: "Primary service.",
        color: "#0ea5e9",
      },
    ],
    endpoints: [],
    edges: [],
    projects: [],
  };
}

export function StudioWorkspace() {
  const { theme, toggleTheme, locale, setLocale, t } = useApp();

  const [doc, setDoc] = useState<ApiTreeDocument>(() =>
    cloneDoc(PRESET_DOCUMENTS[0])
  );
  const [savedWorkspaces, setSavedWorkspaces] = useState<
    Record<string, ApiTreeDocument>
  >({});
  const [past, setPast] = useState<ApiTreeDocument[]>([]);
  const [future, setFuture] = useState<ApiTreeDocument[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>("graph");
  const [selection, setSelection] = useState<SelectionTarget>({
    kind: "endpoint",
    id: "ep-orders-create",
  });
  const [search, setSearch] = useState("");
  const [filterServiceId, setFilterServiceId] = useState<string>("");
  const [filterProjectId, setFilterProjectId] = useState<string>("");
  const [filterMethod, setFilterMethod] = useState<string>("");
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [filterTag, setFilterTag] = useState<string>("");
  const [presentationMode, setPresentationMode] = useState(false);
  const [flowHopIndex, setFlowHopIndex] = useState<number | null>(null);
  const [flowPlaying, setFlowPlaying] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [modalRequest, setModalRequest] = useState<ModalRequest | null>(null);
  const [ioModalOpen, setIoModalOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmState, setConfirmState] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
  } | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    canUndo?: boolean;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, canUndo = false) => {
    setToast({ message, canUndo });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const addMenuRef = useRef<HTMLDivElement | null>(null);

  const commitDoc = useCallback(
    (updater: (prev: ApiTreeDocument) => ApiTreeDocument) => {
      setDoc((prev) => {
        const next = {
          ...updater(prev),
          updatedAt: new Date().toISOString().slice(0, 10),
        };
        setPast((h) => [...h.slice(-(MAX_HISTORY - 1)), cloneDoc(prev)]);
        setFuture([]);
        return next;
      });
    },
    []
  );

  const handleUndo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      setDoc((curr) => {
        setFuture((f) => [cloneDoc(curr), ...f.slice(0, MAX_HISTORY - 1)]);
        return previous;
      });
      return prevPast.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      setDoc((curr) => {
        setPast((p) => [...p.slice(-(MAX_HISTORY - 1)), cloneDoc(curr)]);
        return next;
      });
      return prevFuture.slice(1);
    });
  }, []);

  // Hydrate from URL #tree=... OR multi-workspace storage (migrating v1)
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      try {
        const hash = window.location.hash;
        if (hash && hash.includes("tree=")) {
          const shared = await decodeTreeFromHash(hash);
          if (shared && active) {
            setDoc(shared);
            setSavedWorkspaces((prev) => ({ ...prev, [shared.id]: shared }));
            setSelection(
              shared.endpoints[0]
                ? { kind: "endpoint", id: shared.endpoints[0].id }
                : null
            );
            setHydrated(true);
            return;
          }
        }

        const loadedMap: Record<string, ApiTreeDocument> = {};
        const rawV2 =
          window.localStorage.getItem(WORKSPACES_KEY) ||
          window.localStorage.getItem(LEGACY_V2_WORKSPACES_KEY);
        if (rawV2) {
          const parsedMap = JSON.parse(rawV2) as Record<string, unknown>;
          if (parsedMap && typeof parsedMap === "object") {
            for (const [k, v] of Object.entries(parsedMap)) {
              if (!isSafeKey(k)) continue;
              if (Object.keys(loadedMap).length >= 25) break;
              const res = validateApiTreeDocument(v);
              if (res.ok) loadedMap[k] = res.document;
            }
          }
        }

        if (Object.keys(loadedMap).length === 0) {
          const rawV1 = window.localStorage.getItem(LEGACY_V1_STORAGE_KEY);
          if (rawV1) {
            const res = validateApiTreeDocument(JSON.parse(rawV1));
            if (res.ok) {
              loadedMap[res.document.id] = res.document;
            }
          }
        }

        const activeId =
          window.localStorage.getItem(ACTIVE_WS_KEY) ||
          window.localStorage.getItem(LEGACY_V2_ACTIVE_KEY);
        if (!active) return;
        setSavedWorkspaces(loadedMap);

        const initial =
          (activeId && loadedMap[activeId]) ||
          (activeId && PRESET_DOCUMENTS.find((p) => p.id === activeId)) ||
          Object.values(loadedMap)[0] ||
          PRESET_DOCUMENTS[0];

        const copy = cloneDoc(initial);
        setDoc(copy);
        setSelection(
          copy.endpoints[0] ? { kind: "endpoint", id: copy.endpoints[0].id } : null
        );
      } catch {
        // ignore invalid storage
      } finally {
        if (active) setHydrated(true);
      }
    };
    void hydrate();
    return () => {
      active = false;
    };
  }, []);

  // Listen for live #tree=... hash changes
  useEffect(() => {
    const onHashChange = async () => {
      const hash = window.location.hash;
      if (!hash || !hash.includes("tree=")) return;
      try {
        const shared = await decodeTreeFromHash(hash);
        if (shared) {
          setPast([]);
          setFuture([]);
          setDoc(shared);
          setSelection(
            shared.endpoints[0]
              ? { kind: "endpoint", id: shared.endpoints[0].id }
              : null
          );
          showToast(t.studio.toast.sharedLoaded);
        }
      } catch {
        // ignore invalid hash
      }
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [showToast, t.studio.toast.sharedLoaded]);

  // Persist current doc into savedWorkspaces + localStorage (cap custom workspaces at 25)
  useEffect(() => {
    if (!hydrated) return;
    setSavedWorkspaces((prev) => {
      const presetIds = new Set(PRESET_DOCUMENTS.map((p) => p.id));
      const merged: Record<string, ApiTreeDocument> = {
        ...prev,
        [doc.id]: doc,
      };
      const customEntries = Object.entries(merged).filter(
        ([id]) => !presetIds.has(id)
      );
      let capped = merged;
      if (customEntries.length > 25) {
        capped = {};
        for (const [id, ws] of Object.entries(merged)) {
          if (presetIds.has(id)) capped[id] = ws;
        }
        customEntries.sort((a, b) => {
          if (a[0] === doc.id) return 1;
          if (b[0] === doc.id) return -1;
          return a[1].updatedAt.localeCompare(b[1].updatedAt);
        });
        for (const [id, ws] of customEntries.slice(-25)) {
          capped[id] = ws;
        }
      }
      try {
        window.localStorage.setItem(WORKSPACES_KEY, JSON.stringify(capped));
        window.localStorage.setItem(ACTIVE_WS_KEY, doc.id);
      } catch {
        // ignore quota errors
      }
      return capped;
    });
  }, [doc, hydrated]);

  // Reset flow stepper whenever selected node or workspace changes
  const selectedEndpointId =
    selection?.kind === "endpoint" ? selection.id : null;
  useEffect(() => {
    setFlowHopIndex(null);
    setFlowPlaying(false);
  }, [selectedEndpointId, doc.id]);

  const activeTrace = useMemo(
    () =>
      selectedEndpointId
        ? computeCallChainTrace(doc, selectedEndpointId)
        : null,
    [doc, selectedEndpointId]
  );

  // Auto-advance flow stepper while playing
  useEffect(() => {
    if (!flowPlaying || flowHopIndex === null || !activeTrace) return;
    if (activeTrace.hops.length === 0) {
      setFlowPlaying(false);
      setFlowHopIndex(null);
      return;
    }
    if (flowHopIndex >= activeTrace.hops.length - 1) {
      setFlowPlaying(false);
      return;
    }
    const timer = setTimeout(() => {
      setFlowHopIndex((idx) =>
        idx === null
          ? null
          : Math.min(idx + 1, activeTrace.hops.length - 1)
      );
    }, 1300);
    return () => clearTimeout(timer);
  }, [activeTrace, flowHopIndex, flowPlaying]);

  const activeFlowHop: ActiveFlowHop | null = useMemo(() => {
    if (
      flowHopIndex === null ||
      !activeTrace ||
      activeTrace.hops.length === 0
    ) {
      return null;
    }
    const idx = Math.max(0, Math.min(flowHopIndex, activeTrace.hops.length - 1));
    const hop = activeTrace.hops[idx];
    let cumulativeSyncMs = activeTrace.rootLatencyMs;
    for (let i = 0; i <= idx; i += 1) {
      if (!activeTrace.hops[i].async) {
        cumulativeSyncMs += activeTrace.hops[i].latencyMs;
      }
    }
    return {
      edgeId: hop.edgeId,
      fromId: hop.fromEndpoint.id,
      toId: hop.toEndpoint.id,
      stepIndex: idx,
      totalSteps: activeTrace.hops.length,
      relationLabel: hop.label || t.enums.relation[hop.relation],
      fromPath: `${hop.fromEndpoint.method} ${hop.fromEndpoint.path}`,
      toPath: `${hop.toEndpoint.method} ${hop.toEndpoint.path}`,
      cumulativeSyncMs,
      async: hop.async,
    };
  }, [activeTrace, flowHopIndex, t.enums.relation]);

  // Global keyboard shortcuts
  useEffect(() => {
    const anyModalOpen =
      Boolean(modalRequest) || ioModalOpen || paletteOpen || shortcutsOpen || Boolean(confirmState);
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z" && !typing) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y" && !typing) {
        e.preventDefault();
        handleRedo();
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (
        e.key.toLowerCase() === "f" &&
        !typing &&
        !anyModalOpen &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setPresentationMode((v) => !v);
      } else if (e.key === "?" && !typing) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      } else if (e.key === "Escape") {
        if (addMenuOpen || renaming || confirmState) {
          setAddMenuOpen(false);
          setRenaming(false);
          setConfirmState(null);
        } else if (presentationMode && !anyModalOpen) {
          setPresentationMode(false);
        } else if (flowHopIndex !== null && !anyModalOpen) {
          setFlowHopIndex(null);
          setFlowPlaying(false);
        } else if (!anyModalOpen) {
          setSelection(null);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    addMenuOpen,
    confirmState,
    flowHopIndex,
    handleRedo,
    handleUndo,
    ioModalOpen,
    modalRequest,
    paletteOpen,
    presentationMode,
    renaming,
    shortcutsOpen,
  ]);

  useEffect(() => {
    if (!addMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (
        addMenuRef.current &&
        !addMenuRef.current.contains(e.target as Node)
      ) {
        setAddMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [addMenuOpen]);

  const allTags = useMemo(() => collectUniqueTags(doc), [doc]);

  const filters: CanvasFilters = useMemo(
    () => ({
      search,
      serviceId: filterServiceId || null,
      projectId: filterProjectId || null,
      methods: filterMethod ? [filterMethod as HttpMethod] : undefined,
      statuses: filterStatus ? [filterStatus as EndpointStatus] : undefined,
      tag: filterTag || null,
    }),
    [search, filterServiceId, filterProjectId, filterMethod, filterStatus, filterTag]
  );

  const hasFilters = Boolean(
    search.trim() ||
      filterServiceId ||
      filterProjectId ||
      filterMethod ||
      filterStatus ||
      filterTag
  );

  const clearAllFilters = useCallback(() => {
    setSearch("");
    setFilterServiceId("");
    setFilterProjectId("");
    setFilterMethod("");
    setFilterStatus("");
    setFilterTag("");
  }, []);

  const deprecatedCount = useMemo(
    () => doc.endpoints.filter((e) => e.status === "deprecated").length,
    [doc.endpoints]
  );

  const auditReport = useMemo(() => runArchitectureAudit(doc), [doc]);

  const healthPillClass =
    auditReport.score >= 90
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : auditReport.score >= 70
        ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
        : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";

  const customWorkspacesList = useMemo(() => {
    const presetIds = new Set(PRESET_DOCUMENTS.map((p) => p.id));
    return Object.values(savedWorkspaces).filter((w) => !presetIds.has(w.id));
  }, [savedWorkspaces]);

  const allPaletteWorkspaces = useMemo(
    () => [
      ...PRESET_DOCUMENTS.map((p) => ({
        id: p.id,
        name: savedWorkspaces[p.id]?.name ?? p.name,
        isPreset: true,
      })),
      ...customWorkspacesList.map((w) => ({
        id: w.id,
        name: w.name,
        isPreset: false,
      })),
    ],
    [customWorkspacesList, savedWorkspaces]
  );

  const handleWorkspaceChange = (value: string) => {
    if (value === "__blank__") {
      const blank = createBlankDoc();
      setPast([]);
      setFuture([]);
      setDoc(blank);
      setSelection({ kind: "service", id: blank.services[0].id });
      return;
    }
    const saved = savedWorkspaces[value];
    const preset = PRESET_DOCUMENTS.find((p) => p.id === value);
    const chosen = saved ?? preset;
    if (chosen) {
      const copy = cloneDoc(chosen);
      setPast([]);
      setFuture([]);
      setDoc(copy);
      setSelection(
        copy.endpoints[0] ? { kind: "endpoint", id: copy.endpoints[0].id } : null
      );
    }
  };

  const handleResetPreset = () => {
    const preset =
      PRESET_DOCUMENTS.find((p) => p.id === doc.id) ?? PRESET_DOCUMENTS[0];
    const copy = cloneDoc(preset);
    setPast([]);
    setFuture([]);
    setDoc(copy);
    setSelection(
      copy.endpoints[0] ? { kind: "endpoint", id: copy.endpoints[0].id } : null
    );
  };

  const handleShareLink = async () => {
    try {
      const token = await encodeTreeToHash(doc);
      const url = `${window.location.origin}/studio#tree=${token}`;
      window.history.replaceState(null, "", `#tree=${token}`);
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyReadmeBadge = async () => {
    try {
      const token = await encodeTreeToHash(doc);
      const shareUrl = `https://arboroute.vercel.app/studio#tree=${token}`;
      const badgeMd = generateReadmeBadgeMarkdown(doc.name, shareUrl);
      await navigator.clipboard.writeText(badgeMd);
      showToast(t.studio.toast.readmeBadgeCopied);
    } catch {
      // ignore clipboard errors
    }
  };

  const commitRename = () => {
    const trimmed = renameDraft.trim();
    if (trimmed && trimmed !== doc.name) {
      commitDoc((prev) => ({ ...prev, name: trimmed }));
    }
    setRenaming(false);
  };

  const isCustomWorkspace = !PRESET_DOCUMENTS.some((p) => p.id === doc.id);

  const handleDuplicateWorkspace = () => {
    const copy: ApiTreeDocument = {
      ...cloneDoc(doc),
      id: createUniqueId("custom"),
      name: `${doc.name} (Copy)`,
      updatedAt: new Date().toISOString().slice(0, 10),
    };
    setPast([]);
    setFuture([]);
    setDoc(copy);
    showToast(t.studio.toast.duplicated);
  };

  const handleDeleteCustomWorkspace = () => {
    if (!isCustomWorkspace) return;
    setConfirmState({
      title: t.studio.confirm.deleteWorkspaceTitle,
      message: t.studio.confirm.deleteWorkspaceMessage,
      onConfirm: () => {
        setSavedWorkspaces((prev) => {
          const next = { ...prev };
          delete next[doc.id];
          try {
            window.localStorage.setItem(WORKSPACES_KEY, JSON.stringify(next));
          } catch {
            // ignore
          }
          return next;
        });
        const fallback = cloneDoc(PRESET_DOCUMENTS[0]);
        setPast([]);
        setFuture([]);
        setDoc(fallback);
        setSelection(
          fallback.endpoints[0]
            ? { kind: "endpoint", id: fallback.endpoints[0].id }
            : null
        );
        showToast(t.studio.toast.workspaceDeleted);
      },
    });
  };

  const handleDownloadSvg = () => {
    const svg = exportApiTreeToSvg(doc, theme);
    downloadTextFile(svg, `arboroute-${slugify(doc.name)}.svg`, "image/svg+xml");
    showToast(t.studio.toast.svgDownloaded);
  };

  const handleDownloadPng = async () => {
    try {
      const svg = exportApiTreeToSvg(doc, theme);
      const blob = await exportSvgToPngBlob(svg, 2);
      downloadBlobFile(blob, `arboroute-${slugify(doc.name)}.png`);
      showToast(t.studio.toast.pngDownloaded);
    } catch {
      // ignore rasterization error
    }
  };

  // CRUD handlers (all push onto undo/redo history via commitDoc)
  const handleSaveService = (svc: ApiService, isEdit: boolean) => {
    commitDoc((prev) => ({
      ...prev,
      services: isEdit
        ? prev.services.map((s) => (s.id === svc.id ? svc : s))
        : [...prev.services, svc],
    }));
    setSelection({ kind: "service", id: svc.id });
    showToast(isEdit ? t.studio.toast.serviceUpdated : t.studio.toast.serviceCreated);
  };

  const handleDeleteService = (id: string) => {
    setConfirmState({
      title: t.studio.confirm.deleteServiceTitle,
      message: t.studio.inspector.confirmDelete,
      onConfirm: () => {
        commitDoc((prev) => {
          const removedEpIds = new Set(
            prev.endpoints.filter((e) => e.serviceId === id).map((e) => e.id)
          );
          return {
            ...prev,
            services: prev.services.filter((s) => s.id !== id),
            endpoints: prev.endpoints.filter((e) => e.serviceId !== id),
            edges: prev.edges.filter(
              (ed) =>
                !removedEpIds.has(ed.fromEndpointId) &&
                !removedEpIds.has(ed.toEndpointId)
            ),
            projects: prev.projects.map((p) => ({
              ...p,
              endpointIds: p.endpointIds.filter((eid) => !removedEpIds.has(eid)),
            })),
          };
        });
        setSelection(null);
        showToast(t.studio.toast.serviceDeleted, true);
      },
    });
  };

  const handleSaveEndpoint = (ep: ApiEndpoint, isEdit: boolean) => {
    commitDoc((prev) => ({
      ...prev,
      endpoints: isEdit
        ? prev.endpoints.map((e) => (e.id === ep.id ? ep : e))
        : [...prev.endpoints, ep],
    }));
    setSelection({ kind: "endpoint", id: ep.id });
    showToast(isEdit ? t.studio.toast.endpointUpdated : t.studio.toast.endpointCreated);
  };

  const handleDeleteEndpoint = (id: string) => {
    setConfirmState({
      title: t.studio.confirm.deleteEndpointTitle,
      message: t.studio.inspector.confirmDelete,
      onConfirm: () => {
        commitDoc((prev) => ({
          ...prev,
          endpoints: prev.endpoints
            .filter((e) => e.id !== id)
            .map((e) => (e.parentId === id ? { ...e, parentId: null } : e)),
          edges: prev.edges.filter(
            (ed) => ed.fromEndpointId !== id && ed.toEndpointId !== id
          ),
          projects: prev.projects.map((p) => ({
            ...p,
            endpointIds: p.endpointIds.filter((eid) => eid !== id),
          })),
        }));
        setSelection(null);
        showToast(t.studio.toast.endpointDeleted, true);
      },
    });
  };

  const handleSaveEdge = (edge: ApiEdge, isEdit: boolean) => {
    commitDoc((prev) => ({
      ...prev,
      edges: isEdit
        ? prev.edges.map((ed) => (ed.id === edge.id ? edge : ed))
        : [...prev.edges, edge],
    }));
    setSelection({ kind: "endpoint", id: edge.fromEndpointId });
    showToast(isEdit ? t.studio.toast.edgeUpdated : t.studio.toast.edgeAdded);
  };

  const handleSaveWorkspaceMeta = (meta: {
    name: string;
    version: string;
    description: string;
  }) => {
    commitDoc((prev) => ({
      ...prev,
      name: meta.name,
      version: meta.version,
      description: meta.description,
    }));
    showToast(t.studio.toast.workspaceMetaUpdated);
  };

  const handleDeleteEdge = (edgeId: string) => {
    commitDoc((prev) => ({
      ...prev,
      edges: prev.edges.filter((ed) => ed.id !== edgeId),
    }));
    showToast(t.studio.toast.edgeRemoved, true);
  };

  const handleSaveProject = (prj: ConnectedProject, isEdit: boolean) => {
    commitDoc((prev) => ({
      ...prev,
      projects: isEdit
        ? prev.projects.map((p) => (p.id === prj.id ? prj : p))
        : [...prev.projects, prj],
    }));
    setSelection({ kind: "project", id: prj.id });
    showToast(isEdit ? t.studio.toast.projectUpdated : t.studio.toast.projectCreated);
  };

  const handleDeleteProject = (id: string) => {
    setConfirmState({
      title: t.studio.confirm.deleteProjectTitle,
      message: t.studio.inspector.confirmDelete,
      onConfirm: () => {
        commitDoc((prev) => ({
          ...prev,
          projects: prev.projects.filter((p) => p.id !== id),
        }));
        setSelection(null);
        showToast(t.studio.toast.projectDeleted, true);
      },
    });
  };

  const handleToggleProjectEndpoint = (projectId: string, endpointId: string) => {
    commitDoc((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const exists = p.endpointIds.includes(endpointId);
        return {
          ...p,
          endpointIds: exists
            ? p.endpointIds.filter((id) => id !== endpointId)
            : [...p.endpointIds, endpointId],
        };
      }),
    }));
  };

  const handleImport = (imported: ApiTreeDocument) => {
    commitDoc(() => imported);
    clearAllFilters();
    setSelection(
      imported.endpoints[0]
        ? { kind: "endpoint", id: imported.endpoints[0].id }
        : imported.services[0]
          ? { kind: "service", id: imported.services[0].id }
          : null
    );
    showToast(`${t.studio.toast.imported}: ${imported.name}`, true);
  };

  const handleDroppedFile = async (file: File) => {
    if (file.size > DOCUMENT_LIMITS.maxJsonLength) {
      showToast(t.studio.io.fileTooLarge);
      return;
    }
    try {
      const text = await file.text();
      const trimmed = text.trim();
      if (!trimmed) return;
      if (!trimmed.startsWith("{") && !trimmed.startsWith("[") && isCurlInput(trimmed)) {
        handleImport(parseCurlCommandsToApiTree(trimmed));
        return;
      }
      if (!trimmed.startsWith("{") && !trimmed.startsWith("[") && isGraphQlSdl(trimmed)) {
        handleImport(parseGraphQlSdlToApiTree(trimmed, file.name.replace(/\.[^.]+$/, "")));
        return;
      }
      const parsed = parseStructuredSpecText(trimmed);
      if (isOpenApiSpec(parsed)) {
        handleImport(parseOpenApiToApiTree(parsed, file.name.replace(/\.[^.]+$/, "")));
        return;
      }
      if (isAsyncApiSpec(parsed)) {
        handleImport(parseAsyncApiToApiTree(parsed, file.name.replace(/\.[^.]+$/, "")));
        return;
      }
      if (isHarArchive(parsed)) {
        handleImport(parseHarToApiTree(parsed, file.name.replace(/\.[^.]+$/, "")));
        return;
      }
      if (isPostmanCollection(parsed)) {
        handleImport(parsePostmanToApiTree(parsed));
        return;
      }
      const res = validateApiTreeDocument(parsed);
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      handleImport(res.document);
    } catch {
      showToast(t.studio.toast.importFailed);
    }
  };

  return (
    <div
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes("Files")) {
          e.preventDefault();
          setDragActive(true);
        }
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={(e) => {
        if (e.dataTransfer.files?.length) {
          e.preventDefault();
          setDragActive(false);
          void handleDroppedFile(e.dataTransfer.files[0]);
        }
      }}
      className="relative flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-[#070b14] dark:text-slate-100"
    >
      {/* Top Bar */}
      {!presentationMode && (
      <header className="z-30 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2 sm:px-4 dark:border-slate-800 dark:bg-[#0b1120]">
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/" className="shrink-0">
            <Logo size="sm" />
          </Link>
          <span className="hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-800" />
          {renaming ? (
            <input
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onBlur={commitRename}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitRename();
                if (e.key === "Escape") setRenaming(false);
              }}
              className="h-8 w-[180px] rounded-lg border border-sky-500 bg-white px-2 text-xs font-semibold text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-white"
            />
          ) : (
            <select
              aria-label={t.studio.workspace}
              value={doc.id}
              onChange={(e) => handleWorkspaceChange(e.target.value)}
              className="max-w-[180px] truncate rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <optgroup label={t.studio.presetsGroup}>
                {PRESET_DOCUMENTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {savedWorkspaces[p.id]?.name ?? p.name}
                  </option>
                ))}
              </optgroup>
              {customWorkspacesList.length > 0 && (
                <optgroup label={t.studio.savedWorkspaces}>
                  {customWorkspacesList.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </optgroup>
              )}
              <option value="__blank__">+ {t.studio.newWorkspace}</option>
            </select>
          )}
          <button
            type="button"
            onClick={() => setModalRequest({ kind: "workspace" })}
            title={t.studio.workspaceMeta.editTooltip}
            aria-label={t.studio.workspaceMeta.editTooltip}
            className="hidden h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:inline-flex dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setRenameDraft(doc.name);
              setRenaming(true);
            }}
            title={t.studio.renameWorkspace}
            className="hidden h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:inline-flex dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleDuplicateWorkspace}
            title={t.studio.toast.duplicateWorkspace}
            className="hidden h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:inline-flex dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <CopyPlus className="h-3.5 w-3.5" />
          </button>
          {isCustomWorkspace && (
            <button
              type="button"
              onClick={handleDeleteCustomWorkspace}
              title={t.studio.toast.deleteWorkspace}
              className="hidden h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-500/10 hover:text-rose-500 sm:inline-flex"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={handleResetPreset}
            title={t.studio.resetPreset}
            className="hidden h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 sm:inline-flex dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Center view switcher */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-900">
          {(
            [
              ["graph", t.studio.views.graph, GitBranch],
              ["tree", t.studio.views.tree, ListTree],
              ["matrix", t.studio.views.matrix, Grid3X3],
              ["audit", t.studio.views.audit, ShieldAlert],
              ["diff", t.studio.views.diff, GitCompareArrows],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-label={label}
              title={label}
              onClick={() => setViewMode(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 transition ${
                viewMode === id
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{label}</span>
            </button>
          ))}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1.5">
          {/* Undo / Redo */}
          <div className="hidden items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 xl:flex">
            <button
              type="button"
              disabled={past.length === 0}
              onClick={handleUndo}
              title={`${t.studio.undo} (⌘Z)`}
              className="flex h-8 w-8 items-center justify-center rounded-l-lg text-slate-600 hover:bg-slate-50 disabled:opacity-35 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={future.length === 0}
              onClick={handleRedo}
              title={`${t.studio.redo} (⌘⇧Z)`}
              className="flex h-8 w-8 items-center justify-center rounded-r-lg border-l border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-35 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setViewMode("audit")}
            title={t.studio.audit.scoreLabel}
            className={`hidden h-8 items-center gap-1.5 rounded-lg border px-2 font-mono text-xs font-bold transition hover:opacity-85 sm:inline-flex ${healthPillClass}`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            <span>{auditReport.score}</span>
            <span className="opacity-70">{auditReport.grade}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShareLink()}
            title={t.studio.share}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {shareCopied ? (
              <Check className="h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
            <span className="hidden lg:inline">
              {shareCopied ? t.studio.shareCopied : t.studio.share}
            </span>
          </button>

          {/* Add dropdown */}
          <div className="relative" ref={addMenuRef}>
            <button
              type="button"
              onClick={() => setAddMenuOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-sky-500 px-2.5 text-xs font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.studio.add}</span>
              <ChevronDown className="h-3 w-3" />
            </button>
            {addMenuOpen && (
              <div className="absolute right-0 z-50 mt-1.5 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    setModalRequest({ kind: "service" });
                  }}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t.studio.addService}
                </button>
                <button
                  type="button"
                  disabled={doc.services.length === 0}
                  onClick={() => {
                    setAddMenuOpen(false);
                    setModalRequest({ kind: "endpoint" });
                  }}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t.studio.addEndpoint}
                </button>
                <button
                  type="button"
                  disabled={doc.endpoints.length < 2}
                  onClick={() => {
                    setAddMenuOpen(false);
                    setModalRequest({ kind: "edge" });
                  }}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t.studio.addEdge}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddMenuOpen(false);
                    setModalRequest({ kind: "project" });
                  }}
                  className="flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {t.studio.addProject}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIoModalOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileUp className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">{t.studio.importExport}</span>
          </button>

          <button
            type="button"
            onClick={() => setLocale(locale === "en" ? "tr" : "en")}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {locale.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={() => setPresentationMode(true)}
            title={`${t.studio.presentation.enter} (F)`}
            aria-label={t.studio.presentation.enter}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 sm:flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title={t.studio.shortcuts.title}
            aria-label={t.studio.shortcuts.title}
            className="hidden h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 sm:flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Keyboard className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.studio.palette.toggleTheme}
            title={t.studio.palette.toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>
      )}

      {/* Presentation Mode Exit Pill */}
      {presentationMode && (
        <div className="fixed top-3 left-3 z-40 flex items-center gap-2 rounded-full border border-slate-200 bg-white/95 px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="max-w-[180px] truncate text-slate-900 dark:text-white">
            {doc.name}
          </span>
          <span className="hidden rounded bg-sky-500/12 px-1.5 py-0.5 font-mono text-[10px] text-sky-700 sm:inline dark:text-sky-300">
            {t.studio.presentation.badge}
          </span>
          <button
            type="button"
            onClick={() => setPresentationMode(false)}
            className="ml-1 inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-slate-700 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
          >
            <Minimize2 className="h-3 w-3" />
            {t.studio.presentation.exit}
          </button>
        </div>
      )}

      {/* Filter & Stats Strip */}
      {!presentationMode && (
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-3 py-2 text-xs sm:px-4 dark:border-slate-800/80 dark:bg-[#090f1d]">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-[180px] max-w-[260px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchInputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.studio.searchPlaceholder}
              className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-2 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            title={t.studio.commandPalette}
            className="hidden h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-[11px] font-medium text-slate-500 hover:border-sky-500/40 hover:text-slate-800 sm:inline-flex dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
          >
            <Command className="h-3 w-3" />K
          </button>

          <select
            value={filterServiceId}
            onChange={(e) => setFilterServiceId(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">{t.studio.filters.allServices}</option>
            {doc.services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={filterProjectId}
            onChange={(e) => setFilterProjectId(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">{t.studio.filters.allProjects}</option>
            {doc.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={filterMethod}
            onChange={(e) => setFilterMethod(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">{t.studio.filters.allMethods}</option>
            {["GET", "POST", "PUT", "PATCH", "DELETE", "WS", "WEBHOOK"].map(
              (m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              )
            )}
          </select>

          <select
            aria-label={t.studio.filters.allStatuses}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="">{t.studio.filters.allStatuses}</option>
            {(["active", "beta", "deprecated", "planned"] as const).map((st) => (
              <option key={st} value={st}>
                {t.enums.status[st]}
              </option>
            ))}
          </select>

          {allTags.length > 0 && (
            <select
              aria-label={t.studio.filters.allTags}
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-mono text-xs text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <option value="">{t.studio.filters.allTags}</option>
              {allTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          )}

          {hasFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-medium text-sky-600 hover:bg-sky-500/10 dark:text-sky-400"
            >
              <X className="h-3.5 w-3.5" />
              {t.studio.filters.clear}
            </button>
          )}
        </div>

        <div className="hidden items-center gap-3 font-mono text-[11px] text-slate-500 xl:flex dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-white">
              {doc.services.length}
            </strong>{" "}
            {t.studio.stats.services}
          </span>
          <span>
            <strong className="text-slate-900 dark:text-white">
              {doc.endpoints.length}
            </strong>{" "}
            {t.studio.stats.endpoints}
          </span>
          <span>
            <strong className="text-slate-900 dark:text-white">
              {doc.edges.length}
            </strong>{" "}
            {t.studio.stats.edges}
          </span>
          <span>
            <strong className="text-slate-900 dark:text-white">
              {doc.projects.length}
            </strong>{" "}
            {t.studio.stats.projects}
          </span>
          {deprecatedCount > 0 && (
            <span className="rounded-full bg-rose-500/12 px-2 py-0.5 text-rose-600 dark:text-rose-300">
              {deprecatedCount} {t.studio.stats.deprecated}
            </span>
          )}
        </div>
      </div>
      )}

      {/* Main Split Workspace */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <main className="min-w-0 flex-1 overflow-hidden">
          {viewMode === "graph" && (
            <ApiTreeCanvas
              document={doc}
              filters={filters}
              selection={selection}
              onSelect={setSelection}
              activeFlowHop={activeFlowHop}
              flowControls={
                activeTrace && activeTrace.hops.length > 0 && flowHopIndex !== null
                  ? {
                      playing: flowPlaying,
                      onPrev: () => {
                        setFlowPlaying(false);
                        setFlowHopIndex((idx) => Math.max(0, (idx ?? 0) - 1));
                      },
                      onNext: () => {
                        setFlowPlaying(false);
                        setFlowHopIndex((idx) =>
                          Math.min(activeTrace.hops.length - 1, (idx ?? 0) + 1)
                        );
                      },
                      onTogglePlay: () => {
                        if (
                          !flowPlaying &&
                          flowHopIndex >= activeTrace.hops.length - 1
                        ) {
                          setFlowHopIndex(0);
                          setFlowPlaying(true);
                        } else {
                          setFlowPlaying((p) => !p);
                        }
                      },
                      onStop: () => {
                        setFlowPlaying(false);
                        setFlowHopIndex(null);
                      },
                    }
                  : null
              }
              hasActiveFilters={hasFilters}
              onClearFilters={clearAllFilters}
              onQuickAddService={() => setModalRequest({ kind: "service" })}
              onOpenImport={() => setIoModalOpen(true)}
              onSvgDownloaded={() => showToast(t.studio.toast.svgDownloaded)}
              onPngDownloaded={() => showToast(t.studio.toast.pngDownloaded)}
              onEditNode={(target) => {
                if (!target) return;
                if (target.kind === "service") {
                  const s = doc.services.find((x) => x.id === target.id);
                  if (s) setModalRequest({ kind: "service", editing: s });
                } else if (target.kind === "endpoint") {
                  const e = doc.endpoints.find((x) => x.id === target.id);
                  if (e) setModalRequest({ kind: "endpoint", editing: e });
                } else {
                  const p = doc.projects.find((x) => x.id === target.id);
                  if (p) setModalRequest({ kind: "project", editing: p });
                }
              }}
              className="h-full w-full"
            />
          )}
          {viewMode === "tree" && (
            <BranchListView
              document={doc}
              filters={filters}
              selection={selection}
              onSelect={setSelection}
              onSelectTag={(tag) => setFilterTag(tag)}
              onAddEndpointForService={(serviceId) =>
                setModalRequest({ kind: "endpoint", defaultServiceId: serviceId })
              }
            />
          )}
          {viewMode === "matrix" && (
            <ProjectMatrixView
              document={doc}
              filters={filters}
              selection={selection}
              onSelect={setSelection}
              onToggleLink={handleToggleProjectEndpoint}
              onCsvExported={() => showToast(t.studio.toast.csvDownloaded)}
            />
          )}
          {viewMode === "audit" && (
            <HealthAuditView
              document={doc}
              onInspect={(target) => {
                setSelection(target);
              }}
              onEditEndpoint={(ep) =>
                setModalRequest({ kind: "endpoint", editing: ep })
              }
            />
          )}
          {viewMode === "diff" && (
            <DiffView
              document={doc}
              savedWorkspaces={savedWorkspaces}
              onInspect={(target) => {
                setSelection(target);
              }}
            />
          )}
        </main>

        {/* Right Inspector Drawer */}
        {!presentationMode && (
        <div
          className={`shrink-0 border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0b1120] ${
            selection
              ? "absolute inset-y-0 right-0 z-40 w-[340px] max-w-[92vw] shadow-2xl lg:static lg:z-auto lg:w-[360px] lg:shadow-none"
              : "hidden lg:block lg:w-[320px]"
          }`}
        >
          <InspectorDrawer
            document={doc}
            selection={selection}
            onSelect={setSelection}
            onClose={() => setSelection(null)}
            onEditService={(svc) =>
              setModalRequest({ kind: "service", editing: svc })
            }
            onDeleteService={handleDeleteService}
            onEditEndpoint={(ep) =>
              setModalRequest({ kind: "endpoint", editing: ep })
            }
            onDeleteEndpoint={handleDeleteEndpoint}
            onEditProject={(prj) =>
              setModalRequest({ kind: "project", editing: prj })
            }
            onDeleteProject={handleDeleteProject}
            onAddEdgeFrom={(epId) =>
              setModalRequest({ kind: "edge", defaultFromId: epId })
            }
            onEditEdge={(edge) => setModalRequest({ kind: "edge", editing: edge })}
            onDeleteEdge={handleDeleteEdge}
            onToggleProjectEndpoint={handleToggleProjectEndpoint}
            onSelectTag={(tag) => setFilterTag(tag)}
            onStartFlowTrace={(epId) => {
              setSelection({ kind: "endpoint", id: epId });
              setViewMode("graph");
              setTimeout(() => {
                setFlowHopIndex(0);
                setFlowPlaying(true);
              }, 30);
            }}
          />
        </div>
        )}
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        document={doc}
        workspaces={allPaletteWorkspaces}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        onSelectNode={(target) => setSelection(target)}
        onSwitchView={(view) => setViewMode(view)}
        onOpenAdd={(kind) => setModalRequest({ kind })}
        onOpenImportExport={() => setIoModalOpen(true)}
        onShare={() => void handleShareLink()}
        onCopyReadmeBadge={() => void handleCopyReadmeBadge()}
        onDuplicateWorkspace={handleDuplicateWorkspace}
        onDownloadSvg={handleDownloadSvg}
        onDownloadPng={() => void handleDownloadPng()}
        onTogglePresentation={() => setPresentationMode((v) => !v)}
        onEditWorkspaceMeta={() => setModalRequest({ kind: "workspace" })}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onSwitchWorkspace={handleWorkspaceChange}
      />

      {modalRequest && (
        <EntityModal
          request={modalRequest}
          document={doc}
          onClose={() => setModalRequest(null)}
          onSaveService={handleSaveService}
          onSaveEndpoint={handleSaveEndpoint}
          onSaveEdge={handleSaveEdge}
          onSaveProject={handleSaveProject}
          onSaveWorkspaceMeta={handleSaveWorkspaceMeta}
        />
      )}

      {ioModalOpen && (
        <ImportExportModal
          document={doc}
          onImport={handleImport}
          onClose={() => setIoModalOpen(false)}
        />
      )}

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      {dragActive && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-sky-500/15 p-8 backdrop-blur-xs">
          <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-sky-400 bg-slate-950/90 px-10 py-8 text-center text-white shadow-2xl">
            <Upload className="h-8 w-8 text-sky-400" />
            <p className="max-w-sm text-sm font-semibold">
              {t.studio.canvas.dropFilePrompt}
            </p>
          </div>
        </div>
      )}

      {/* Non-blocking Confirm Dialog */}
      {confirmState && (
        <div
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setConfirmState(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-[#0f172a]">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {confirmState.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {confirmState.message}
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmState(null)}
                className="rounded-xl border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {t.studio.modal.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmState.onConfirm;
                  setConfirmState(null);
                  fn();
                }}
                className="rounded-xl bg-rose-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
              >
                {t.studio.inspector.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification with optional Undo */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-slate-200 bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
          <span>{toast.message}</span>
          {toast.canUndo && past.length > 0 && (
            <button
              type="button"
              onClick={() => {
                handleUndo();
                setToast(null);
              }}
              className="rounded-md bg-sky-500/20 px-2 py-0.5 font-semibold text-sky-300 hover:bg-sky-500/30"
            >
              {t.studio.undo}
            </button>
          )}
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
