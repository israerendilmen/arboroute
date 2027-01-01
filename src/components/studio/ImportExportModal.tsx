"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  Braces,
  Check,
  Copy,
  Download,
  FileJson,
  Radio,
  Sparkles,
  Terminal,
  Upload,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import {
  downloadBlobFile,
  downloadTextFile,
  exportSvgToPngBlob,
} from "@/lib/download";
import {
  exportApiTreeToMarkdown,
  exportApiTreeToOpenApi,
  exportApiTreeToOpenApiYaml,
  exportApiTreeToSvg,
} from "@/lib/exporters";
import {
  exportApiTreeToMermaid,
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
  SAMPLE_ASYNCAPI_YAML,
  SAMPLE_CURL_COMMANDS,
  SAMPLE_GRAPHQL_SDL,
  SAMPLE_HAR_ARCHIVE,
} from "@/lib/importers";
import {
  isOpenApiSpec,
  parseOpenApiToApiTree,
  SAMPLE_OPENAPI_SPEC,
} from "@/lib/openapi";
import {
  encodeTreeToHash,
  generateReadmeBadgeMarkdown,
} from "@/lib/share";
import { generateTypeScriptTypes } from "@/lib/snippets";
import type { ApiTreeDocument } from "@/types/apitree";

type IoTab = "import" | "json" | "openapi" | "svg" | "types" | "mermaid" | "markdown";
type DetectedKind =
  | "openapi"
  | "asyncapi"
  | "har"
  | "postman"
  | "graphql"
  | "curl"
  | "native";

interface ImportExportModalProps {
  document: ApiTreeDocument;
  onImport: (doc: ApiTreeDocument) => void;
  onClose: () => void;
}

export function ImportExportModal({
  document: doc,
  onImport,
  onClose,
}: ImportExportModalProps) {
  const { t, theme } = useApp();
  const [tab, setTab] = useState<IoTab>("import");
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [svgTheme, setSvgTheme] = useState<"dark" | "light">(theme);
  const [openApiFormat, setOpenApiFormat] = useState<"json" | "yaml">("json");
  const [pngBusy, setPngBusy] = useState(false);
  const [pngError, setPngError] = useState<string | null>(null);
  const [readmeBadge, setReadmeBadge] = useState<string>("");
  const [preview, setPreview] = useState<{
    kind: DetectedKind;
    doc: ApiTreeDocument;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const jsonExport = useMemo(() => JSON.stringify(doc, null, 2), [doc]);
  const openApiExport = useMemo(() => exportApiTreeToOpenApi(doc), [doc]);
  const openApiYamlExport = useMemo(() => exportApiTreeToOpenApiYaml(doc), [doc]);
  const svgExport = useMemo(() => exportApiTreeToSvg(doc, svgTheme), [doc, svgTheme]);
  const tsTypesExport = useMemo(() => generateTypeScriptTypes(doc), [doc]);
  const mermaidExport = useMemo(() => exportApiTreeToMermaid(doc), [doc]);
  const markdownExport = useMemo(() => exportApiTreeToMarkdown(doc), [doc]);

  useEffect(() => {
    if (tab !== "markdown") return;
    let active = true;
    void encodeTreeToHash(doc)
      .then((token) => {
        if (!active) return;
        const shareUrl = `https://arboroute.vercel.app/studio#tree=${token}`;
        setReadmeBadge(generateReadmeBadgeMarkdown(doc.name, shareUrl));
      })
      .catch(() => {
        if (active) setReadmeBadge("");
      });
    return () => {
      active = false;
    };
  }, [doc, tab]);

  const parseText = (text: string) => {
    setError(null);
    setPreview(null);
    const trimmed = text.trim();
    if (!trimmed) {
      setError(t.studio.io.invalidJson);
      return;
    }

    // 1. Detect cURL commands when not JSON
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[") && isCurlInput(trimmed)) {
      try {
        const converted = parseCurlCommandsToApiTree(trimmed);
        setPreview({ kind: "curl", doc: converted });
      } catch (err) {
        setError(err instanceof Error ? err.message : t.studio.io.invalidJson);
      }
      return;
    }

    // 2. Detect GraphQL SDL
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[") && isGraphQlSdl(trimmed)) {
      try {
        const converted = parseGraphQlSdlToApiTree(trimmed);
        setPreview({ kind: "graphql", doc: converted });
      } catch (err) {
        setError(err instanceof Error ? err.message : t.studio.io.invalidJson);
      }
      return;
    }

    // 3. Parse JSON or YAML (OpenAPI / Swagger / Postman / ApiTree)
    let parsed: unknown;
    try {
      parsed = parseStructuredSpecText(trimmed);
    } catch {
      setError(t.studio.io.invalidJson);
      return;
    }

    if (isOpenApiSpec(parsed)) {
      try {
        const converted = parseOpenApiToApiTree(parsed);
        setPreview({ kind: "openapi", doc: converted });
      } catch (err) {
        setError(err instanceof Error ? err.message : t.studio.io.invalidJson);
      }
      return;
    }

    if (isAsyncApiSpec(parsed)) {
      try {
        const converted = parseAsyncApiToApiTree(parsed);
        setPreview({ kind: "asyncapi", doc: converted });
      } catch (err) {
        setError(err instanceof Error ? err.message : t.studio.io.invalidJson);
      }
      return;
    }

    if (isHarArchive(parsed)) {
      try {
        const converted = parseHarToApiTree(parsed);
        setPreview({ kind: "har", doc: converted });
      } catch (err) {
        setError(err instanceof Error ? err.message : t.studio.io.invalidJson);
      }
      return;
    }

    if (isPostmanCollection(parsed)) {
      try {
        const converted = parsePostmanToApiTree(parsed);
        setPreview({ kind: "postman", doc: converted });
      } catch (err) {
        setError(err instanceof Error ? err.message : t.studio.io.invalidJson);
      }
      return;
    }

    const res = validateApiTreeDocument(parsed);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setPreview({ kind: "native", doc: res.document });
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      setError(t.studio.io.fileTooLarge);
      return;
    }
    const text = await file.text();
    setRawInput(text);
    parseText(text);
  };

  const handleCopy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  };

  const handleDownload = (
    content: string,
    filename: string,
    mime = "application/json"
  ) => {
    downloadTextFile(content, filename, mime);
  };

  const handleDownloadPng = async () => {
    setPngBusy(true);
    setPngError(null);
    try {
      const pngBlob = await exportSvgToPngBlob(svgExport, 2);
      downloadBlobFile(pngBlob, `arboroute-${slug}.png`);
    } catch (err) {
      setPngError(
        err instanceof Error ? err.message : "Could not render PNG image."
      );
    } finally {
      setPngBusy(false);
    }
  };

  const detectedLabel = (kind: DetectedKind) => {
    switch (kind) {
      case "openapi":
        return t.studio.io.detectedOpenApi;
      case "asyncapi":
        return t.studio.io.detectedAsyncApi;
      case "har":
        return t.studio.io.detectedHar;
      case "postman":
        return t.studio.io.detectedPostman;
      case "graphql":
        return t.studio.io.detectedGraphql;
      case "curl":
        return t.studio.io.detectedCurl;
      case "native":
        return t.studio.io.detectedNative;
    }
  };

  const slug = slugify(doc.name);

  return (
    <div
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            {t.studio.io.title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-5 pt-2.5 dark:border-slate-800 dark:bg-slate-900/60">
          {(
            [
              ["import", t.studio.io.tabImport],
              ["json", t.studio.io.tabJson],
              ["openapi", t.studio.io.tabOpenApi],
              ["svg", t.studio.io.tabSvg],
              ["types", t.studio.io.tabTypes],
              ["mermaid", t.studio.io.tabMermaid],
              ["markdown", t.studio.io.tabMarkdown],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`shrink-0 rounded-t-lg border-b-2 px-3 py-2 text-xs font-semibold transition ${
                tab === id
                  ? "border-sky-500 text-sky-600 dark:text-sky-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {tab === "import" && (
            <div className="space-y-4">
              <p className="text-slate-600 dark:text-slate-300">
                {t.studio.io.importHint}
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {t.studio.io.uploadFile}
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.yaml,.yml,.graphql,.gql,.har,.txt,application/json,text/plain,text/yaml"
                  onChange={handleFile}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => {
                    const text = JSON.stringify(SAMPLE_OPENAPI_SPEC, null, 2);
                    setRawInput(text);
                    parseText(text);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2 font-semibold text-sky-700 hover:bg-sky-500/15 dark:text-sky-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {t.studio.io.loadSample}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawInput(SAMPLE_GRAPHQL_SDL);
                    parseText(SAMPLE_GRAPHQL_SDL);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-pink-500/30 bg-pink-500/10 px-3 py-2 font-semibold text-pink-700 hover:bg-pink-500/15 dark:text-pink-300"
                >
                  <Braces className="h-3.5 w-3.5" />
                  {t.studio.io.loadSampleGraphql}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawInput(SAMPLE_CURL_COMMANDS);
                    parseText(SAMPLE_CURL_COMMANDS);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 font-semibold text-violet-700 hover:bg-violet-500/15 dark:text-violet-300"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  {t.studio.io.loadSampleCurl}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawInput(SAMPLE_ASYNCAPI_YAML);
                    parseText(SAMPLE_ASYNCAPI_YAML);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 font-semibold text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300"
                >
                  <Radio className="h-3.5 w-3.5" />
                  {t.studio.io.loadSampleAsyncApi}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const text = JSON.stringify(SAMPLE_HAR_ARCHIVE, null, 2);
                    setRawInput(text);
                    parseText(text);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 font-semibold text-amber-700 hover:bg-amber-500/15 dark:text-amber-300"
                >
                  <Activity className="h-3.5 w-3.5" />
                  {t.studio.io.loadSampleHar}
                </button>
              </div>

              <textarea
                rows={9}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder="OpenAPI JSON/YAML  ·  AsyncAPI 2/3  ·  HAR (.har)  ·  Postman JSON  ·  GraphQL SDL  ·  curl ..."
                className="w-full rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-sky-500 focus:outline-none dark:border-slate-700"
              />

              {error && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300">
                  {error}
                </div>
              )}

              {preview && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <div>
                    <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                      {detectedLabel(preview.kind)}: {preview.doc.name}
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-emerald-800/80 dark:text-emerald-200/80">
                      {preview.doc.services.length} {t.studio.io.summaryServices} ·{" "}
                      {preview.doc.endpoints.length} {t.studio.io.summaryEndpoints} ·{" "}
                      {preview.doc.edges.length} {t.studio.io.summaryLinks} ·{" "}
                      {preview.doc.projects.length} {t.studio.io.summaryProjects}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onImport(preview.doc);
                      onClose();
                    }}
                    className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                  >
                    {t.studio.io.applyImport}
                  </button>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => parseText(rawInput)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
                >
                  <FileJson className="h-3.5 w-3.5" />
                  {t.studio.io.parsePreview}
                </button>
              </div>
            </div>
          )}

          {tab === "json" && (
            <div className="space-y-3">
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy("json", jsonExport)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copiedKey === "json" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === "json" ? t.studio.io.copied : t.studio.io.copyCode}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownload(jsonExport, `arboroute-${slug}.json`)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.studio.io.downloadJson}
                </button>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-sky-300 dark:border-slate-800">
                {jsonExport}
              </pre>
            </div>
          )}

          {tab === "openapi" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  {(
                    [
                      ["json", t.studio.io.jsonFormat],
                      ["yaml", t.studio.io.yamlFormat],
                    ] as const
                  ).map(([fmt, lbl]) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setOpenApiFormat(fmt)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                        openApiFormat === fmt
                          ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        "openapi",
                        openApiFormat === "yaml" ? openApiYamlExport : openApiExport
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {copiedKey === "openapi" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === "openapi" ? t.studio.io.copied : t.studio.io.copyCode}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openApiFormat === "yaml"
                        ? handleDownload(
                            openApiYamlExport,
                            `${slug}.openapi.yaml`,
                            "text/yaml"
                          )
                        : handleDownload(openApiExport, `${slug}.openapi.json`)
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {openApiFormat === "yaml"
                      ? t.studio.io.downloadOpenApiYaml
                      : t.studio.io.downloadOpenApi}
                  </button>
                </div>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-violet-300 dark:border-slate-800">
                {openApiFormat === "yaml" ? openApiYamlExport : openApiExport}
              </pre>
            </div>
          )}

          {tab === "svg" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-900">
                  {(["dark", "light"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setSvgTheme(m)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                        svgTheme === m
                          ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {m === "dark" ? t.studio.io.dark : t.studio.io.light}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopy("svg", svgExport)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {copiedKey === "svg" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedKey === "svg" ? t.studio.io.copied : t.studio.io.copyCode}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleDownload(
                        svgExport,
                        `arboroute-${slug}.svg`,
                        "image/svg+xml"
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/10 px-3 py-1.5 font-semibold text-sky-700 hover:bg-sky-500/15 dark:text-sky-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {t.studio.io.downloadSvg}
                  </button>
                  <button
                    type="button"
                    disabled={pngBusy}
                    onClick={() => void handleDownloadPng()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {pngBusy ? "..." : t.studio.io.downloadPng}
                  </button>
                </div>
              </div>
              {pngError && (
                <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-700 dark:text-rose-300">
                  {pngError}
                </div>
              )}
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[10.5px] leading-relaxed text-cyan-300 dark:border-slate-800">
                {svgExport}
              </pre>
            </div>
          )}

          {tab === "types" && (
            <div className="space-y-3">
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy("types", tsTypesExport)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copiedKey === "types" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === "types" ? t.studio.io.copied : t.studio.io.copyCode}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownload(
                      tsTypesExport,
                      `${slug}-types.ts`,
                      "text/typescript"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.studio.io.downloadTypes}
                </button>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-sky-300 dark:border-slate-800">
                {tsTypesExport}
              </pre>
            </div>
          )}

          {tab === "mermaid" && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => handleCopy("mermaid", mermaidExport)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
                >
                  {copiedKey === "mermaid" ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === "mermaid" ? t.studio.io.copied : t.studio.io.copyCode}
                </button>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300 dark:border-slate-800">
                {mermaidExport}
              </pre>
            </div>
          )}

          {tab === "markdown" && (
            <div className="space-y-3">
              {readmeBadge && (
                <div className="space-y-2 rounded-xl border border-sky-500/25 bg-sky-500/8 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-sky-900 dark:text-sky-200">
                      {t.studio.io.readmeBadgeHint}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy("badge", readmeBadge)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-sky-400"
                    >
                      {copiedKey === "badge" ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedKey === "badge"
                        ? t.studio.io.copiedReadmeBadge
                        : t.studio.io.copyReadmeBadge}
                    </button>
                  </div>
                  <code className="block overflow-x-auto rounded-lg bg-slate-950 px-2.5 py-1.5 font-mono text-[10px] text-sky-300">
                    {readmeBadge}
                  </code>
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy("markdown", markdownExport)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copiedKey === "markdown" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === "markdown" ? t.studio.io.copied : t.studio.io.copyCode}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownload(
                      markdownExport,
                      `${slug}-architecture.md`,
                      "text/markdown"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.studio.io.downloadMarkdown}
                </button>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-amber-200 dark:border-slate-800">
                {markdownExport}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
