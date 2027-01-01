import React from "react";

type LogoSize = "sm" | "md" | "lg";

const SIZE_MAP: Record<LogoSize, { box: string; img: number; text: string }> = {
  sm: { box: "h-7 w-7 rounded-lg", img: 26, text: "text-[15px]" },
  md: { box: "h-8 w-8 rounded-xl", img: 30, text: "text-[17px]" },
  lg: { box: "h-10 w-10 rounded-xl", img: 38, text: "text-[21px]" },
};

export function Logo({
  compact = false,
  size = "md",
  showBadge = false,
}: {
  compact?: boolean;
  size?: LogoSize;
  showBadge?: boolean;
}) {
  const s = SIZE_MAP[size];
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br from-sky-400/70 via-emerald-400/60 to-violet-400/70 p-[1px] shadow-sm shadow-sky-500/25 ${s.box}`}
      >
        <img
          src="/brand/arboroute-logo.png"
          alt="ArboRoute"
          width={s.img}
          height={s.img}
          className="h-full w-full rounded-[inherit] object-cover"
        />
      </span>
      {!compact && (
        <span className="inline-flex items-center gap-2">
          <span
            className={`font-extrabold tracking-tight text-slate-900 dark:text-white ${s.text}`}
          >
            Arbo
            <span className="bg-gradient-to-r from-sky-500 via-emerald-500 to-violet-500 bg-clip-text text-transparent dark:from-sky-400 dark:via-emerald-400 dark:to-violet-400">
              Route
            </span>
          </span>
          {showBadge && (
            <span className="rounded-full border border-sky-500/25 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sky-600 dark:text-sky-300">
              v1.0
            </span>
          )}
        </span>
      )}
    </span>
  );
}

export function GitHubIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  );
}
