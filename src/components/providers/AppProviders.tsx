"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { useServerInsertedHTML } from "next/navigation";
import type { Locale, ThemeMode } from "@/types/apitree";
import { dictionaries, type Dictionary } from "@/lib/i18n";

const THEME_KEY = "arboroute.theme";
const LOCALE_KEY = "arboroute.locale";
const LEGACY_THEME_KEY = "apitree.theme";
const LEGACY_LOCALE_KEY = "apitree.locale";
const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('${THEME_KEY}')||localStorage.getItem('${LEGACY_THEME_KEY}');if(s==='light'){document.documentElement.classList.remove('dark');}else{document.documentElement.classList.add('dark');}}catch(e){document.documentElement.classList.add('dark');}})();`;

interface AppContextValue {
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: Dictionary;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>("dark");
  const [locale, setLocaleState] = useState<Locale>("en");
  const insertedRef = useRef(false);

  useServerInsertedHTML(() => {
    if (insertedRef.current) return null;
    insertedRef.current = true;
    return (
      <script
        id="arboroute-theme-init"
        dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
      />
    );
  });

  useEffect(() => {
    try {
      const savedTheme =
        window.localStorage.getItem(THEME_KEY) ||
        window.localStorage.getItem(LEGACY_THEME_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        setThemeState(savedTheme);
        document.documentElement.classList.toggle("dark", savedTheme === "dark");
      } else {
        document.documentElement.classList.add("dark");
      }
      const savedLocale =
        window.localStorage.getItem(LOCALE_KEY) ||
        window.localStorage.getItem(LEGACY_LOCALE_KEY);
      if (savedLocale === "en" || savedLocale === "tr") {
        setLocaleState(savedLocale);
      }
    } catch {
      document.documentElement.classList.add("dark");
    }
  }, []);

  const setTheme = (next: ThemeMode) => {
    setThemeState(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  const setLocale = (next: Locale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(LOCALE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <AppContext.Provider
      value={{
        theme,
        setTheme,
        toggleTheme,
        locale,
        setLocale,
        t: dictionaries[locale] ?? dictionaries.en,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProviders");
  }
  return ctx;
}
