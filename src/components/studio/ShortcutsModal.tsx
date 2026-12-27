"use client";

import React, { useEffect } from "react";
import { Keyboard, X } from "lucide-react";
import { useApp } from "@/components/providers/AppProviders";

export function ShortcutsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { t } = useApp();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const rows: Array<{ keys: string[]; label: string }> = [
    { keys: ["⌘K", "Ctrl+K"], label: t.studio.shortcuts.openPalette },
    { keys: ["/"], label: t.studio.shortcuts.focusSearch },
    { keys: ["⌘Z", "Ctrl+Z"], label: t.studio.shortcuts.undo },
    { keys: ["⌘⇧Z", "Ctrl+Y"], label: t.studio.shortcuts.redo },
    { keys: ["2× Click"], label: t.studio.shortcuts.editNode },
    { keys: ["F"], label: t.studio.shortcuts.togglePresentation },
    { keys: ["+", "-", "0"], label: t.studio.shortcuts.canvasZoom },
    { keys: ["?"], label: t.studio.shortcuts.openShortcuts },
    { keys: ["Esc"], label: t.studio.shortcuts.closeModal },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0f172a]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <Keyboard className="h-4 w-4 text-sky-500" />
            {t.studio.shortcuts.title}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 px-5 py-2 dark:divide-slate-800/70">
          {rows.map((r) => (
            <div
              key={r.label}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <span className="text-slate-600 dark:text-slate-300">
                {r.label}
              </span>
              <div className="flex shrink-0 items-center gap-1">
                {r.keys.map((k) => (
                  <kbd
                    key={k}
                    className="rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    {k}
                  </kbd>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-5 py-2.5 text-center text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
          {t.studio.shortcuts.hint}
        </div>
      </div>
    </div>
  );
}
