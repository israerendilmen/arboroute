import React from "react";
import type { EndpointStatus, HttpMethod } from "@/types/apitree";

const METHOD_STYLES: Record<HttpMethod, string> = {
  GET: "bg-sky-500/12 text-sky-700 border-sky-500/30 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30",
  POST: "bg-emerald-500/12 text-emerald-700 border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30",
  PUT: "bg-amber-500/12 text-amber-700 border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30",
  PATCH: "bg-violet-500/12 text-violet-700 border-violet-500/30 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/30",
  DELETE: "bg-rose-500/12 text-rose-700 border-rose-500/30 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30",
  WS: "bg-cyan-500/12 text-cyan-700 border-cyan-500/30 dark:bg-cyan-500/15 dark:text-cyan-300 dark:border-cyan-400/30",
  WEBHOOK: "bg-orange-500/12 text-orange-700 border-orange-500/30 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-400/30",
};

const STATUS_DOT: Record<EndpointStatus, string> = {
  active: "bg-emerald-500",
  beta: "bg-violet-500",
  deprecated: "bg-rose-500",
  planned: "bg-slate-400",
};

export function MethodBadge({
  method,
  size = "sm",
}: {
  method: HttpMethod;
  size?: "xs" | "sm";
}) {
  const padding =
    size === "xs" ? "px-1.5 py-0.5 text-[10px]" : "px-2 py-0.5 text-[11px]";
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-md border font-mono font-semibold tracking-tight ${padding} ${METHOD_STYLES[method]}`}
    >
      {method === "WEBHOOK" ? "HOOK" : method}
    </span>
  );
}

export function StatusDot({
  status,
  title,
}: {
  status: EndpointStatus;
  title?: string;
}) {
  return (
    <span
      title={title ?? status}
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[status]}`}
    />
  );
}

export function StatusBadge({
  status,
  label,
}: {
  status: EndpointStatus;
  label: string;
}) {
  const styles: Record<EndpointStatus, string> = {
    active:
      "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-300",
    beta: "bg-violet-500/10 text-violet-700 border-violet-500/25 dark:text-violet-300",
    deprecated:
      "bg-rose-500/10 text-rose-700 border-rose-500/25 dark:text-rose-300",
    planned:
      "bg-slate-500/10 text-slate-700 border-slate-500/25 dark:text-slate-300",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${styles[status]}`}
    >
      <StatusDot status={status} />
      {label}
    </span>
  );
}
