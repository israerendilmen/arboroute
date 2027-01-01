"use client";

import React from "react";
import Link from "next/link";
import { Moon, Sun, ArrowRight } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";
import { GitHubIcon, Logo } from "./Logo";
import { GITHUB_REPO_URL } from "@/lib/constants";

export function Navbar() {
  const { theme, toggleTheme, locale, setLocale, t } = useApp();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#070b14]/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="focus:outline-none">
          <Logo showBadge />
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
          <a
            href="#features"
            className="transition-colors hover:text-slate-900 dark:hover:text-white"
          >
            {t.nav.features}
          </a>
          <Link
            href="/studio"
            className="transition-colors hover:text-slate-900 dark:hover:text-white"
          >
            {t.nav.studio}
          </Link>
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-slate-900 dark:hover:text-white"
          >
            <GitHubIcon className="h-4 w-4" />
            {t.nav.github}
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold dark:border-slate-800 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`rounded-md px-2 py-1 transition ${
                locale === "en"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale("tr")}
              className={`rounded-md px-2 py-1 transition ${
                locale === "tr"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              TR
            </button>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={t.studio.palette.toggleTheme}
            title={t.studio.palette.toggleTheme}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <Link
            href="/studio"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-sky-500 dark:text-slate-950 dark:hover:bg-sky-400 sm:text-sm sm:h-9 sm:px-3.5"
          >
            <span>{t.nav.launchStudio}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </header>
  );
}
