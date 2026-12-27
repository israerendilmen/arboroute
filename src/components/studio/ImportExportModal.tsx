"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileJson,
  Sparkles,
  Terminal,
  Upload,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import {
  exportApiTreeToOpenApi,
  exportApiTreeToMarkdown,
} from "@/lib/exporters";
import {
  exportApiTreeToMermaid,
  slugify,
  validateApiTreeDocument,
} from "@/lib/graph";
import {
  isCurlInput,
  isPostmanCollection,
  parseCurlCommandsToApiTree,
  parsePostmanToApiTree,
  SAMPLE_CURL_COMMANDS,
} from "@/lib/importers";
import {
  isOpenApiSpec,
  parseOpenApiToApiTree,
  SAMPLE_OPENAPI_SPEC,
} from "@/lib/openapi";
import type { ApiTreeDocument } from "@/types/apitree";

type IoTab = "import" | "json" | "openapi" | "mermaid" | "markdown";
type DetectedKind = "openapi" | "postman" | "curl" | "native";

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
  const { t } = useApp();
  const [tab, setTab] = useState<IoTab>("import");
  const [rawInput, setRawInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    kind: DetectedKind;
    doc: ApiTreeDocument;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const jsonExport = useMemo(() => JSON.stringify(doc, null, 2), [doc]);
  const openApiExport = useMemo(() => exportApiTreeToOpenApi(doc), [doc]);
  const mermaidExport = useMemo(() => exportApiTreeToMermaid(doc), [doc]);
  const markdownExport = useMemo(() => exportApiTreeToMarkdown(doc), [doc]);

  const parseText = (text: string) => {
    setError(null);
    setPreview(null);
    const trimmed = text.trim();
    if (!trimmed) {
      setError(t.studio.io.invalidJson);
      return;
    }

    // 1. Detect cURL commands first when not JSON
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[") && isCurlInput(trimmed)) {
      try {
        const converted = parseCurlCommandsToApiTree(trimmed);
        setPreview({ kind: "curl", doc: converted });
      } catch (err) {
        setError(err instanceof Error ? err.message : t.studio.io.invalidJson);
      }
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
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
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const detectedLabel = (kind: DetectedKind) => {
    switch (kind) {
      case "openapi":
        return t.studio.io.detectedOpenApi;
      case "postman":
        return t.studio.io.detectedPostman;
      case "curl":
        return t.studio.io.detectedCurl;
      case "native":
        return t.studio.io.detectedNative;
    }
  };

  const slug = slugify(doc.name);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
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
                  accept=".json,.txt,application/json,text/plain"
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
                    setRawInput(SAMPLE_CURL_COMMANDS);
                    parseText(SAMPLE_CURL_COMMANDS);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 font-semibold text-violet-700 hover:bg-violet-500/15 dark:text-violet-300"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  {t.studio.io.loadSampleCurl}
                </button>
              </div>

              <textarea
                rows={9}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder='{ "openapi": "3.1.0", ... }  OR  Postman JSON  OR  curl -X GET "https://api.example.com/v1/users"'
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
                      {preview.doc.services.length} services ·{" "}
                      {preview.doc.endpoints.length} endpoints ·{" "}
                      {preview.doc.edges.length} links ·{" "}
                      {preview.doc.projects.length} projects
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
                    handleDownload(jsonExport, `apitree-${slug}.json`)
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
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy("openapi", openApiExport)}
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
                    handleDownload(openApiExport, `${slug}.openapi.json`)
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3 py-1.5 font-semibold text-slate-950 hover:bg-sky-400"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.studio.io.downloadOpenApi}
                </button>
              </div>
              <pre className="max-h-[420px] overflow-auto rounded-xl border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-violet-300 dark:border-slate-800">
                {openApiExport}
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
