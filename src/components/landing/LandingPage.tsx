"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  FileCode2,
  GitBranch,
  GitCompareArrows,
  ImageDown,
  Layers,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  Users,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { Navbar } from "@/components/ui/Navbar";
import { GitHubIcon, Logo } from "@/components/ui/Logo";
import { ApiTreeCanvas } from "@/components/graph/ApiTreeCanvas";
import { PRESET_DOCUMENTS } from "@/data/presets";
import { runArchitectureAudit } from "@/lib/audit";
import { GITHUB_REPO_URL } from "@/lib/constants";
import { computeImpactAnalysis } from "@/lib/graph";
import type { SelectionTarget } from "@/types/apitree";

const CLONE_CMD = `git clone ${GITHUB_REPO_URL}.git\ncd arboroute\nnpm install && npm run dev`;

const SUPPORTED_FORMATS = [
  "OpenAPI 3.x JSON/YAML",
  "AsyncAPI 2/3",
  "HAR Capture",
  "Swagger 2.0",
  "Postman v2.1",
  "GraphQL SDL",
  "cURL",
  "Flow Trace",
  "Go net/http",
  "TypeScript SDK",
  "SVG / 2x PNG",
  "CSV Matrix",
  "Mermaid",
  "Markdown",
];

export function LandingPage() {
  const { locale, t } = useApp();
  const [presetIdx, setPresetIdx] = useState(0);
  const [selection, setSelection] = useState<SelectionTarget>({
    kind: "endpoint",
    id: "ep-orders-create",
  });
  const [copiedCmd, setCopiedCmd] = useState(false);

  const activeDoc = PRESET_DOCUMENTS[presetIdx];
  const activeAudit = useMemo(() => runArchitectureAudit(activeDoc), [activeDoc]);
  const activeImpact = useMemo(
    () => computeImpactAnalysis(activeDoc, selection),
    [activeDoc, selection]
  );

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

  const bentoCards =
    locale === "tr"
      ? [
          {
            icon: GitBranch,
            accent: "from-sky-500/15 to-indigo-500/10 text-sky-600 dark:text-sky-400",
            title: "3 Bölgeli Tuval, Akış İzi ve Sunum Modu",
            description:
              "Servisler, uç dalları ve projeler tek tuvalde. Adım adım animasyonlu İstek Akış İzi, mini-harita, etiket filtresi ve tam ekran Sunum Modu (F).",
          },
          {
            icon: ShieldAlert,
            accent: "from-emerald-500/15 to-teal-500/10 text-emerald-600 dark:text-emerald-400",
            title: "Sağlık Denetimi, Tek Tıkla Düzeltme ve Simülatör",
            description:
              "Aktif kullanılan deprecated uçlar, döngüsel bağımlılıklar ve kapsam metrikleri için 0–100 skor; bulgulardan tek tıkla düzenleme ve geçiş listesi.",
          },
          {
            icon: GitCompareArrows,
            accent: "from-rose-500/15 to-orange-500/10 text-rose-600 dark:text-rose-400",
            title: "Topoloji Diff ve PR Raporu",
            description:
              "İki şema veya çalışma alanını karşılaştır; silinen uçları, sıkılaşan kimlik doğrulamayı ve etkilenen projeleri tek tıkla PR raporuna dönüştür.",
          },
          {
            icon: FileCode2,
            accent: "from-amber-500/15 to-yellow-500/10 text-amber-600 dark:text-amber-400",
            title: "AsyncAPI, HAR, OpenAPI ve GraphQL İçe Aktarma",
            description:
              "OpenAPI 3.0/3.1, AsyncAPI 2/3 olay şemaları, DevTools HAR ağ kayıtları, Postman v2.1, GraphQL SDL ve cURL dosyalarını sürükleyip bırakın.",
          },
          {
            icon: ImageDown,
            accent: "from-cyan-500/15 to-sky-500/10 text-cyan-600 dark:text-cyan-400",
            title: "cURL, TS, Python, Go, CSV ve 2x PNG",
            description:
              "Her uç için cURL, Fetch TS, Axios, Python ve Go net/http kodları; OpenAPI YAML, SVG, 2x PNG, CSV Proje Matrisi ve Denetim/Diff Markdown raporları.",
          },
          {
            icon: ShieldCheck,
            accent: "from-violet-500/15 to-fuchsia-500/10 text-violet-600 dark:text-violet-400",
            title: "Güvenli, Sunucusuz ve Apache-2.0",
            description:
              "Tüm şemalarınız tarayıcınızda kalır. Sıkı CSP başlıkları, URL/renk/dosya adı temizliği, ⌘K komut paleti, canlı paylaşım linki ve Apache-2.0 lisansı.",
          },
        ]
      : [
          {
            icon: GitBranch,
            accent: "from-sky-500/15 to-indigo-500/10 text-sky-600 dark:text-sky-400",
            title: "3-Zone Canvas, Flow Stepper & Presentation Mode",
            description:
              "Trace live downstream request hops step-by-step on the canvas with cumulative sync latency, mini-map navigation, tag filters, and Presentation Mode (F).",
          },
          {
            icon: ShieldAlert,
            accent: "from-emerald-500/15 to-teal-500/10 text-emerald-600 dark:text-emerald-400",
            title: "Health Audit, Quick-Fix & Breaking Simulator",
            description:
              "Automated 0–100 score, coverage & auth posture analytics, one-click Fix/Edit on audit findings, and copyable Markdown migration checklists.",
          },
          {
            icon: GitCompareArrows,
            accent: "from-rose-500/15 to-orange-500/10 text-rose-600 dark:text-rose-400",
            title: "Topology Diff & PR Changelog",
            description:
              "Compare any baseline spec or workspace against your active tree to catch breaking removals, auth changes, and impacted projects before shipping.",
          },
          {
            icon: FileCode2,
            accent: "from-amber-500/15 to-yellow-500/10 text-amber-600 dark:text-amber-400",
            title: "AsyncAPI, HAR, OpenAPI & GraphQL Importers",
            description:
              "Drop OpenAPI 3.0/3.1, AsyncAPI 2/3 event specs, DevTools HAR captures, Postman v2.1, GraphQL SDL, or cURL files. Slice trees with status and tag filters.",
          },
          {
            icon: ImageDown,
            accent: "from-cyan-500/15 to-sky-500/10 text-cyan-600 dark:text-cyan-400",
            title: "Snippets (cURL/TS/Python/Go), CSV & 2x PNG",
            description:
              "Copy shell-safe cURL, Fetch TS, Axios, Python, and Go net/http snippets. Export OpenAPI YAML, SVG, 2x PNG, formula-safe CSV matrices, and audit reports.",
          },
          {
            icon: ShieldCheck,
            accent: "from-violet-500/15 to-fuchsia-500/10 text-violet-600 dark:text-violet-400",
            title: "Security-Hardened & Apache-2.0",
            description:
              "Zero-backend local-first architecture with strict CSP headers, safe filename/URL/hex/XML sanitization, live hash sharing, ⌘K palette, and Apache-2.0 licensing.",
          },
        ];

  const personas =
    locale === "tr"
      ? [
          {
            icon: Layers,
            title: "Platform Mimarları",
            description:
              "Mikroservis dalları arasındaki senkron ve asenkron bağımlılıkları tek haritada takip edip darboğazları erken görün.",
          },
          {
            icon: Code2,
            title: "API Geliştiricileri",
            description:
              "Bir ucu değiştirmeden veya kaldırmadan önce Diff ve Sağlık Denetimi ile etkilenen projeleri anında listeleyin.",
          },
          {
            icon: Smartphone,
            title: "Frontend & Mobil Ekipler",
            description:
              "Web, mobil ve partner uygulamalarının hangi uçlara bağlı olduğunu Proje Matrisi üzerinden net şekilde yönetin.",
          },
        ]
      : [
          {
            icon: Layers,
            title: "Platform Architects",
            description:
              "Keep microservice branches, sync call chains, and async webhook triggers readable in one living topology map.",
          },
          {
            icon: Code2,
            title: "API Maintainers",
            description:
              "Run Health Audits and Topology Diffs before deprecating or modifying a route, then copy PR-ready checklists.",
          },
          {
            icon: Smartphone,
            title: "Frontend & Mobile Teams",
            description:
              "See exactly which web, mobile, worker, or partner projects consume each endpoint via the interactive Project Matrix.",
          },
        ];

  const healthBadgeCls =
    activeAudit.score >= 90
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
      : activeAudit.score >= 70
        ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
        : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#070b14] dark:text-slate-100">
      <Navbar />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/70 dark:border-slate-800/70">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-40 h-[540px] bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.18),transparent_65%)] dark:bg-[radial-gradient(ellipse_at_top,rgba(56,189,248,0.16),transparent_65%)]"
        />
        <div className="relative mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 lg:px-8 lg:pt-20 lg:pb-20">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-500/25 bg-sky-500/10 px-3.5 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              {t.landing.badge}
            </div>
            <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08] dark:text-white">
              {t.landing.heroTitlePrefix}{" "}
              <span className="bg-gradient-to-r from-sky-500 via-emerald-500 to-violet-500 bg-clip-text text-transparent">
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

            {/* Supported formats strip */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
              {SUPPORTED_FORMATS.map((fmt) => (
                <span
                  key={fmt}
                  className="rounded-full border border-slate-200 bg-white/80 px-2.5 py-0.5 font-mono text-[10.5px] font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400"
                >
                  {fmt}
                </span>
              ))}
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
              <div className="flex items-center gap-3">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${healthBadgeCls}`}
                >
                  <ShieldAlert className="h-3 w-3" />
                  {activeAudit.score}/100 {activeAudit.grade}
                </span>
                <Link
                  href="/studio"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline dark:text-sky-400"
                >
                  {t.nav.launchStudio}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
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
              <div className="flex shrink-0 items-center gap-3 font-mono text-[10px] text-slate-400">
                {selection && (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Radar className="h-3 w-3" />
                    {activeImpact.affectedProjectIds.length} prj ·{" "}
                    {activeImpact.highlightedEdgeIds.size} links
                  </span>
                )}
                <span>
                  {activeDoc.services.length} svc · {activeDoc.endpoints.length} ep
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6-Card Bento Features */}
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

        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {bentoCards.map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition hover:border-sky-500/35 hover:shadow-md dark:border-slate-800 dark:bg-[#0d1424]"
              >
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${feat.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">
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

      {/* Built For Every Team */}
      <section className="border-t border-slate-200/70 bg-white py-16 dark:border-slate-800/70 dark:bg-[#0a101d]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-10 flex items-center justify-center gap-2 text-xs font-bold tracking-wider text-sky-600 uppercase dark:text-sky-400">
            <Users className="h-4 w-4" />
            {locale === "tr" ? "Her ekip için tasarlandı" : "Built for every team"}
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {personas.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-6 dark:border-slate-800 dark:bg-[#0f172a]"
                >
                  <Icon className="h-5 w-5 text-sky-500" />
                  <h3 className="mt-3 text-base font-bold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-y border-slate-200/70 bg-slate-50 py-20 dark:border-slate-800/70 dark:bg-[#070b14]">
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
            <Logo showBadge />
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
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noreferrer"
              className="hover:text-slate-900 dark:hover:text-white"
            >
              GitHub
            </a>
            <span>Apache-2.0 · 2026</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
