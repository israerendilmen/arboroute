"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Copy,
  FileCode2,
  GitBranch,
  Layers,
  Radar,
  Sparkles,
  Terminal,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Navbar } from "@/components/ui/Navbar";
import { GitHubIcon, Logo } from "@/components/ui/Logo";
import { ApiTreeCanvas } from "@/components/graph/ApiTreeCanvas";
import { PRESET_DOCUMENTS } from "@/data/presets";
import { GITHUB_REPO_URL } from "@/lib/constants";
import type { SelectionTarget } from "@/types/apitree";

const FEATURE_ICONS = [GitBranch, Radar, FileCode2, Layers];
const CLONE_CMD = `git clone ${GITHUB_REPO_URL}.git\ncd apitree\nnpm install && npm run dev`;

export function LandingPage() {
  const { t } = useApp();
  const [presetIdx, setPresetIdx] = useState(0);
  const [selection, setSelection] = useState<SelectionTarget>({
    kind: "endpoint",
    id: "ep-orders-create",
  });
  const [copiedCmd, setCopiedCmd] = useState(false);

  const activeDoc = PRESET_DOCUMENTS[presetIdx];

  const handlePresetChange = (idx: number) => {
    setPresetIdx(idx);
    const nextDoc = PRESET_DOCUMENTS[idx];
    const defaultEp = nextDoc.endpoints[0];
    setSelection(
      defaultEp ? { kind: "endpoint", id: defaultEp.id } : null
    );
  };

  const selectedLabel = (() => {
    if (!selection) return null;
    if (selection.kind === "endpoint") {
      const ep = activeDoc.endpoints.find((e) => e.id === selection.id);
      return ep ? `${ep.method} ${ep.path} — ${ep.summary}` : null;
    }
    if (selection.kind === "service") {
      const svc = activeDoc.services.find((s) => s.id === selection.id);
      return svc ? `${svc.name} — ${svc.description}` : null;
    }
    const prj = activeDoc.projects.find((p) => p.id === selection.id);
    return prj
      ? `${prj.name} (${prj.endpointIds.length} endpoints) — ${prj.description}`
      : null;
  })();

  const copyClone = async () => {
    try {
      await navigator.clipboard.writeText(CLONE_CMD);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#070b14] dark:text-slate-100">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/70">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-40 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.16),transparent_65%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.14),transparent_65%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 lg:px-8 lg:pt-20 lg:pb-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              {t.landing.badge}
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08] dark:text-white">
              {t.landing.heroTitlePrefix}{" "}
              <span className="bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 bg-clip-text text-transparent">
                {t.landing.heroTitleAccent}
              </span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300">
              {t.landing.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/studio"
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-slate-900 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400"
              >
                {t.landing.primaryCta}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <GitHubIcon className="h-4 w-4" />
                {t.landing.secondaryCta}
              </a>
            </div>
          </div>

          {/* Live Interactive Preview */}
          <div className="mt-12 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 dark:border-slate-800 dark:bg-[#0b1120] dark:shadow-black/40">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-900/80">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5 pr-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {PRESET_DOCUMENTS.map((preset, idx) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handlePresetChange(idx)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        idx === presetIdx
                          ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-sky-300"
                          : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
              <Link
                href="/studio"
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
              >
                {t.nav.launchStudio}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="h-[460px] w-full sm:h-[520px]">
              <ApiTreeCanvas
                document={activeDoc}
                selection={selection}
                onSelect={setSelection}
                compact
                className="h-full w-full"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/90 px-4 py-2.5 text-xs dark:border-slate-800 dark:bg-slate-900/80">
              {selectedLabel ? (
                <div className="flex min-w-0 items-center gap-2 text-slate-700 dark:text-slate-200">
                  <span className="shrink-0 rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-sky-700 uppercase dark:text-sky-300">
                    {t.landing.previewSelected}
                  </span>
                  <span className="truncate font-mono text-[11px]">
                    {selectedLabel}
                  </span>
                </div>
              ) : (
                <span className="text-slate-500 dark:text-slate-400">
                  {t.landing.previewHint}
                </span>
              )}
              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                {activeDoc.services.length} svc · {activeDoc.endpoints.length} ep ·{" "}
                {activeDoc.edges.length} links · {activeDoc.projects.length} prj
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Bento Features */}
      <section
        id="features"
        className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-white">
            {t.landing.featuresTitle}
          </h2>
          <p className="mt-3 text-base text-slate-600 dark:text-slate-400">
            {t.landing.featuresSubtitle}
          </p>
        </div>

        <div className="mt-12 grid gap-5 sm:grid-cols-2">
          {t.landing.features.map((feat, idx) => {
            const Icon = FEATURE_ICONS[idx % FEATURE_ICONS.length];
            const accent = [
              "from-sky-500/15 to-indigo-500/10 text-sky-600 dark:text-sky-400",
              "from-emerald-500/15 to-teal-500/10 text-emerald-600 dark:text-emerald-400",
              "from-amber-500/15 to-orange-500/10 text-amber-600 dark:text-amber-400",
              "from-violet-500/15 to-fuchsia-500/10 text-violet-600 dark:text-violet-400",
            ][idx % 4];
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-sky-500/35 hover:shadow-md dark:border-slate-800 dark:bg-[#0d1424]"
              >
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {feat.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-slate-200/70 bg-white py-20 dark:border-slate-800/70 dark:bg-[#0a101d]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.landing.howTitle}
          </h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {t.landing.steps.map((step, idx) => (
              <div key={step.title} className="relative flex flex-col">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-sky-500/30 bg-sky-500/10 font-mono text-sm font-bold text-sky-600 dark:text-sky-400">
                  0{idx + 1}
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Open source & Self-host */}
      <section className="mx-auto max-w-5xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-900 p-8 text-white shadow-xl sm:p-10 dark:border-slate-800 dark:bg-gradient-to-br dark:from-[#0f172a] dark:to-[#081226]">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-lg">
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
                <Terminal className="h-3.5 w-3.5" />
                {t.landing.ossBadge}
              </div>
              <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
                {t.landing.ossTitle}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                {t.landing.ossSubtitle}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/studio"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
                >
                  {t.landing.primaryCta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-700 bg-slate-800/80 px-4 text-sm font-semibold text-slate-100 transition hover:bg-slate-700"
                >
                  <GitHubIcon className="h-4 w-4" />
                  GitHub
                </a>
              </div>
            </div>

            <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-[#050912] p-4 font-mono text-xs text-slate-200">
              <div className="mb-2.5 flex items-center justify-between text-[11px] text-slate-400">
                <span>{t.landing.ossCloneLabel}</span>
                <button
                  type="button"
                  onClick={copyClone}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-slate-300 transition hover:bg-slate-800"
                >
                  {copiedCmd ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      {t.studio.inspector.copied}
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      {t.studio.inspector.copy}
                    </>
                  )}
                </button>
              </div>
              <pre className="overflow-x-auto leading-6 text-sky-300">
                <code>{CLONE_CMD}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#070b14]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden text-slate-300 sm:inline dark:text-slate-700">
              |
            </span>
            <span className="hidden text-xs sm:inline">
              {t.landing.footerNote}
            </span>
          </div>
          <div className="flex items-center gap-5 text-xs font-medium">
            <Link
              href="/studio"
              className="hover:text-slate-900 dark:hover:text-white"
            >
              {t.nav.studio}
            </Link>
            <a
              href="https://github.com/israerendilmen/apitree"
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900 dark:hover:text-white"
            >
              GitHub
            </a>
            <span>Apache-2.0 License · 2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
