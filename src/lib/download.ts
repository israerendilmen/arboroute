export function sanitizeDownloadFilename(
  raw: string,
  fallback = "arboroute-export"
): string {
  const cleaned = raw
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\.\.+/g, "-")
    .replace(/[/\\:*?"<>|]+/g, "-")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/^\.+/, "");

  const trimmed = cleaned.slice(0, 80).replace(/[-.]+$/, "");
  return trimmed || fallback;
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const safeName = sanitizeDownloadFilename(filename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = safeName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export function downloadTextFile(
  content: string,
  filename: string,
  mime = "application/json"
): void {
  const blob = new Blob([content], { type: mime });
  downloadBlobFile(blob, filename);
}

function parseSvgDimensions(svgMarkup: string): { width: number; height: number } {
  const tagMatch = svgMarkup.match(/<svg\b[^>]*>/i);
  const tag = tagMatch?.[0] ?? "";
  const wMatch = tag.match(/\bwidth\s*=\s*["']?(\d+(?:\.\d+)?)/i);
  const hMatch = tag.match(/\bheight\s*=\s*["']?(\d+(?:\.\d+)?)/i);
  const width = wMatch ? Number(wMatch[1]) : 1200;
  const height = hMatch ? Number(hMatch[1]) : 720;
  return {
    width: Number.isFinite(width) && width > 0 ? width : 1200,
    height: Number.isFinite(height) && height > 0 ? height : 720,
  };
}

export async function exportSvgToPngBlob(
  svgMarkup: string,
  scale = 2
): Promise<Blob> {
  const { width, height } = parseSvgDimensions(svgMarkup);
  const maxDim = 4096;
  const clampedScale = Math.max(
    1,
    Math.min(scale, maxDim / Math.max(width, 1), maxDim / Math.max(height, 1))
  );
  const outW = Math.max(1, Math.round(width * clampedScale));
  const outH = Math.max(1, Math.round(height * clampedScale));

  const svgBlob = new Blob([svgMarkup], {
    type: "image/svg+xml;charset=utf-8",
  });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.decoding = "async";
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Failed to render SVG diagram to image."));
      el.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Could not initialize 2D canvas context.");
    }
    ctx.scale(clampedScale, clampedScale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to encode PNG blob."));
      }, "image/png");
    });
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
