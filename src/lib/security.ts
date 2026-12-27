export const DOCUMENT_LIMITS = {
  maxServices: 200,
  maxEndpoints: 1500,
  maxEdges: 3000,
  maxProjects: 200,
  maxJsonLength: 2_000_000,
} as const;

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

let fallbackCounter = 0;

export function isSafeKey(key: string): boolean {
  return typeof key === "string" && key.length > 0 && !UNSAFE_KEYS.has(key);
}

export function sanitizeText(raw: unknown, maxLen = 500): string {
  if (typeof raw !== "string") return "";
  // Strip null bytes and ASCII control characters except tab and newline
  const cleaned = raw.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();
  return cleaned.length > maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

export function sanitizeExternalUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function sanitizeBaseUrl(raw: unknown): string {
  if (typeof raw !== "string") return "/";
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return "/";
  if (trimmed.startsWith("/")) {
    // Reject protocol-relative URLs like //evil.com
    if (trimmed.startsWith("//")) return "/";
    return sanitizeText(trimmed, 512) || "/";
  }
  const safe = sanitizeExternalUrl(trimmed);
  return safe ? safe.replace(/\/+$/, "") || "/" : "/";
}

export function sanitizeHexColor(raw: unknown, fallback = "#0ea5e9"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function createUniqueId(prefix: string, existing?: Set<string>): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "") || "id";
  for (let attempt = 0; attempt < 10; attempt++) {
    let rand = "";
    if (
      typeof globalThis.crypto !== "undefined" &&
      typeof globalThis.crypto.randomUUID === "function"
    ) {
      rand = globalThis.crypto.randomUUID().slice(0, 8);
    } else {
      fallbackCounter += 1;
      rand = `${Date.now().toString(36)}-${fallbackCounter}`;
    }
    const candidate = `${safePrefix}-${rand}`;
    if (!existing || !existing.has(candidate)) {
      existing?.add(candidate);
      return candidate;
    }
  }
  fallbackCounter += 1;
  const finalId = `${safePrefix}-${Date.now().toString(36)}-${fallbackCounter}`;
  existing?.add(finalId);
  return finalId;
}
