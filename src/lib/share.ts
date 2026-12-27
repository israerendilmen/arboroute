import { validateApiTreeDocument } from "./graph.ts";
import type { ApiTreeDocument } from "../types/apitree.ts";

const MAX_DECOMPRESSED_BYTES = 512 * 1024;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const b64 =
    typeof btoa === "function"
      ? btoa(binary)
      : Buffer.from(binary, "binary").toString("base64");
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function base64UrlToBytes(input: string): Uint8Array {
  let b64 = input.replace(/-/g, "+").replace(/_/g, "/");
  while (b64.length % 4 !== 0) b64 += "=";
  if (typeof atob === "function") {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

async function readStreamWithLimit(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number
): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error("Shared snapshot exceeds maximum allowed size.");
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

export async function encodeTreeToHash(doc: ApiTreeDocument): Promise<string> {
  const json = JSON.stringify(doc);
  const rawBytes = new TextEncoder().encode(json);

  if (typeof CompressionStream === "function") {
    try {
      const cs = new CompressionStream("deflate-raw");
      const writer = cs.writable.getWriter();
      const writePromise = writer
        .write(rawBytes)
        .then(() => writer.close());
      const [compressed] = await Promise.all([
        readStreamWithLimit(cs.readable, MAX_DECOMPRESSED_BYTES),
        writePromise,
      ]);
      return `z.${bytesToBase64Url(compressed)}`;
    } catch {
      // Fallback to uncompressed token below
    }
  }

  return `u.${bytesToBase64Url(rawBytes)}`;
}

export async function decodeTreeFromHash(
  hashOrToken: string
): Promise<ApiTreeDocument | null> {
  let token = hashOrToken.trim();
  if (token.startsWith("#")) token = token.slice(1);
  if (token.startsWith("tree=")) token = token.slice(5);
  if (!token) return null;

  try {
    let jsonBytes: Uint8Array;
    if (token.startsWith("z.")) {
      if (typeof DecompressionStream !== "function") return null;
      const compressed = base64UrlToBytes(token.slice(2));
      const ds = new DecompressionStream("deflate-raw");
      const writer = ds.writable.getWriter();
      const copy = new Uint8Array(compressed);
      const writePromise = writer
        .write(copy)
        .then(() => writer.close())
        .catch(() => {
          // Stream failure will be reported by readStreamWithLimit
        });
      const [decompressed] = await Promise.all([
        readStreamWithLimit(ds.readable, MAX_DECOMPRESSED_BYTES),
        writePromise,
      ]);
      jsonBytes = decompressed;
    } else if (token.startsWith("u.")) {
      jsonBytes = base64UrlToBytes(token.slice(2));
      if (jsonBytes.byteLength > MAX_DECOMPRESSED_BYTES) return null;
    } else {
      return null;
    }

    const text = new TextDecoder().decode(jsonBytes);
    const parsed = JSON.parse(text) as unknown;
    const validated = validateApiTreeDocument(parsed);
    return validated.ok ? validated.document : null;
  } catch {
    return null;
  }
}

export function generateReadmeBadgeMarkdown(
  docName: string,
  shareUrl: string
): string {
  const safeAlt =
    docName
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .replace(/[\[\]()]/g, "")
      .trim()
      .slice(0, 32) || "API Topology";

  const shieldsMsg = safeAlt.replace(/-/g, "--").replace(/_/g, "__");
  const encodedMsg = encodeURIComponent(shieldsMsg);

  let safeUrl = "https://arboroute.vercel.app/studio";
  const candidate = shareUrl.replace(/[\s\u0000-\u001f\u007f]+/g, "");
  if (/^https?:\/\//i.test(candidate)) {
    safeUrl = candidate.replace(/\(/g, "%28").replace(/\)/g, "%29");
  }

  return `[![View ${safeAlt} in ArboRoute](https://img.shields.io/badge/ArboRoute-${encodedMsg}-0ea5e9?style=for-the-badge)](${safeUrl})`;
}
