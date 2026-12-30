export type ChromaKeyMode = 'auto-white' | 'green' | 'original';

export interface ChromaKeyOptions {
  mode: ChromaKeyMode;
  tolerance: number; // 0 - 100
  softness: number; // 0 - 40
  autoColorize?: boolean; // Tastefully tints uncolored white interiors so line-art fish pop underwater!
}

const PASTEL_PALETTES: Array<[[number, number, number], [number, number, number]]> = [
  [[255, 166, 118], [255, 224, 150]], // Coral Gold
  [[104, 212, 248], [168, 238, 226]], // Aqua Mint
  [[250, 148, 188], [255, 214, 186]], // Sakura Peach
  [[178, 148, 250], [134, 214, 250]], // Lavender Sky
  [[118, 222, 168], [248, 234, 148]], // Seafoam Sun
];

/**
 * Downscale an uploaded image file or dataUrl to a crisp max dimension for fast processing and storage.
 */
export async function loadAndResizeImage(
  source: File | string,
  maxDimension = 768
): Promise<HTMLCanvasElement> {
  const dataUrl =
    typeof source === 'string'
      ? source
      : await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('讀取圖片失敗'));
          reader.readAsDataURL(source);
        });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = 'anonymous';
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('無法載入圖片'));
    el.src = dataUrl;
  });

  let { naturalWidth: w, naturalHeight: h } = img;
  if (w > maxDimension || h > maxDimension) {
    const ratio = Math.min(maxDimension / w, maxDimension / h);
    w = Math.round(w * ratio);
    h = Math.round(h * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, w);
  canvas.height = Math.max(1, h);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('無法建立畫布');
  ctx.drawImage(img, 0, 0, w, h);
  return canvas;
}

/**
 * Client-side chroma key & light/white paper background removal.
 * Also gently trims empty transparent margins so the creature fills its swimming box nicely.
 */
export function applyChromaKey(
  sourceCanvas: HTMLCanvasElement,
  options: ChromaKeyOptions
): string {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d');
  if (!outCtx) return sourceCanvas.toDataURL('image/png');

  outCtx.drawImage(sourceCanvas, 0, 0);

  if (options.mode === 'original') {
    return outCanvas.toDataURL('image/png');
  }

  const imageData = outCtx.getImageData(0, 0, w, h);
  const data = imageData.data;

  // Tolerance mapped to color distance
  const tol = (options.tolerance / 100) * 210 + 18;
  const soft = Math.max(4, (options.softness / 40) * 60);

  // Sample corners for auto-white paper tint detection (handles slightly warm/cool paper photos)
  let bgR = 255;
  let bgG = 255;
  let bgB = 255;
  if (options.mode === 'auto-white') {
    const sampleCoords = [
      [2, 2],
      [w - 3, 2],
      [2, h - 3],
      [w - 3, h - 3],
    ];
    let sr = 0;
    let sg = 0;
    let sb = 0;
    let count = 0;
    for (const [cx, cy] of sampleCoords) {
      if (cx >= 0 && cy >= 0 && cx < w && cy < h) {
        const idx = (cy * w + cx) * 4;
        const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
        if (lum > 140) {
          sr += data[idx];
          sg += data[idx + 1];
          sb += data[idx + 2];
          count++;
        }
      }
    }
    if (count > 0) {
      bgR = sr / count;
      bgG = sg / count;
      bgB = sb / count;
    }
  }

  // For auto-white mode, flood-fill background ONLY from the image borders
  // so uncolored white areas INSIDE a line-art fish stay solid and never turn hollow!
  let exteriorMask: Uint8Array | null = null;
  if (options.mode === 'auto-white') {
    const total = w * h;
    exteriorMask = new Uint8Array(total);
    const visited = new Uint8Array(total);
    const stack: number[] = [];

    const isPaperLike = (idx: number): boolean => {
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const dr = r - bgR;
      const dg = g - bgG;
      const db = b - bgB;
      const distToCorner = Math.sqrt(dr * dr + dg * dg + db * db);
      const distToWhite = Math.sqrt(
        (255 - r) * (255 - r) + (255 - g) * (255 - g) + (255 - b) * (255 - b)
      );
      return Math.min(distToCorner, distToWhite) < tol + soft * 0.7;
    };

    for (let x = 0; x < w; x++) {
      stack.push(x);
      stack.push((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      stack.push(y * w);
      stack.push(y * w + (w - 1));
    }

    while (stack.length > 0) {
      const p = stack.pop()!;
      if (visited[p]) continue;
      visited[p] = 1;
      const p4 = p * 4;
      if (data[p4 + 3] === 0 || isPaperLike(p4)) {
        exteriorMask[p] = 1;
        const px = p % w;
        const py = (p - px) / w;
        if (px > 0 && !visited[p - 1]) stack.push(p - 1);
        if (px < w - 1 && !visited[p + 1]) stack.push(p + 1);
        if (py > 0 && !visited[p - w]) stack.push(p - w);
        if (py < h - 1 && !visited[p + w]) stack.push(p + w);
      }
    }
  }

  // Optional auto-colorization for uncolored interior pixels (line-art drawings!)
  const paletteIdx = (w * 7 + h * 13) % PASTEL_PALETTES.length;
  const [colTop, colBot] = PASTEL_PALETTES[paletteIdx];

  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a === 0) continue;

    const pIdx = i / 4;
    const px = pIdx % w;
    const py = (pIdx - px) / w;
    let dist = 999;

    if (options.mode === 'green') {
      // Pure green (#00FF00) chroma key distance + green dominance check
      const dr = r - 0;
      const dg = g - 255;
      const db = b - 0;
      const euclid = Math.sqrt(dr * dr + dg * dg + db * db);
      const greenExcess = g - Math.max(r, b);
      if (greenExcess > 28 && g > 70) {
        dist = Math.min(euclid * 0.72, Math.max(0, 120 - greenExcess));
      } else {
        dist = euclid;
      }

      // Mild green spill suppression on semi-transparent edges
      if (dist < tol + soft && greenExcess > 8) {
        data[i + 1] = Math.round(Math.max(r, b) * 0.92 + g * 0.08);
      }
    } else if (exteriorMask) {
      if (exteriorMask[pIdx]) {
        const dr = r - bgR;
        const dg = g - bgG;
        const db = b - bgB;
        const distToCorner = Math.sqrt(dr * dr + dg * dg + db * db);
        const distToWhite = Math.sqrt(
          (255 - r) * (255 - r) + (255 - g) * (255 - g) + (255 - b) * (255 - b)
        );
        dist = Math.min(distToCorner, distToWhite);
      } else if (options.autoColorize) {
        // Interior protected pixel! If it's plain white/uncolored paper, apply cheerful pastel gradient
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        const sat = maxC - minC;
        const lum = (r + g + b) / 3;
        if (lum > 188 && sat < 34) {
          const gradT = Math.max(0, Math.min(1, (py / Math.max(1, h)) * 0.85 + (px / Math.max(1, w)) * 0.15));
          const tr = colTop[0] * (1 - gradT) + colBot[0] * gradT;
          const tg = colTop[1] * (1 - gradT) + colBot[1] * gradT;
          const tb = colTop[2] * (1 - gradT) + colBot[2] * gradT;
          const blend = 0.78;
          data[i] = Math.round(r * (1 - blend) + tr * blend);
          data[i + 1] = Math.round(g * (1 - blend) + tg * blend);
          data[i + 2] = Math.round(b * (1 - blend) + tb * blend);
        }
      }
    }

    if (dist < tol) {
      data[i + 3] = 0;
    } else if (dist < tol + soft) {
      const alphaFactor = (dist - tol) / soft;
      data[i + 3] = Math.round(a * alphaFactor);
    }

    if (data[i + 3] > 24) {
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
  }

  outCtx.putImageData(imageData, 0, 0);

  // Auto-crop transparent padding if a valid subject exists
  if (maxX > minX + 12 && maxY > minY + 12) {
    const pad = 12;
    const cx = Math.max(0, minX - pad);
    const cy = Math.max(0, minY - pad);
    const cw = Math.min(w - cx, maxX - minX + pad * 2);
    const ch = Math.min(h - cy, maxY - minY + pad * 2);

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = cw;
    cropCanvas.height = ch;
    const cropCtx = cropCanvas.getContext('2d');
    if (cropCtx) {
      cropCtx.drawImage(outCanvas, cx, cy, cw, ch, 0, 0, cw, ch);
      return cropCanvas.toDataURL('image/png');
    }
  }

  return outCanvas.toDataURL('image/png');
}

export interface RemoveBgResult {
  imageDataUrl: string;
  sourceCanvas?: HTMLCanvasElement;
  usedFallback: boolean;
  mode: ChromaKeyMode;
  message: string;
}

/**
 * Call Cloudflare Worker/Pages Function (`/api/remove-bg`) backed by Gemini Flash Image.
 * Falls back gracefully to edge-safe white/light paper removal + optional pastel auto-coloring.
 */
export async function requestAiRemoveBg(
  sourceDataUrl: string,
  timeoutMs = 20000
): Promise<RemoveBgResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('/api/remove-bg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: sourceDataUrl }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`API status ${res.status}`);
    }

    const payload = (await res.json()) as {
      image?: string;
      background?: 'green' | 'white' | 'transparent';
    };

    if (!payload.image) {
      throw new Error('Missing processed image');
    }

    if (payload.background === 'transparent') {
      return {
        imageDataUrl: payload.image,
        usedFallback: false,
        mode: 'original',
        message: 'AI 去背完成！',
      };
    }

    const canvas = await loadAndResizeImage(payload.image, 768);
    const mode: ChromaKeyMode = payload.background === 'green' ? 'green' : 'auto-white';
    const transparentUrl = applyChromaKey(canvas, {
      mode,
      tolerance: mode === 'green' ? 48 : 34,
      softness: 16,
      autoColorize: true,
    });

    return {
      imageDataUrl: transparentUrl,
      sourceCanvas: canvas,
      usedFallback: false,
      mode,
      message: 'AI 已自動修飾補色並去背完成！',
    };
  } catch {
    // Graceful local fallback with border flood-fill + pastel interior tint
    const canvas = await loadAndResizeImage(sourceDataUrl, 768);
    const fallbackUrl = applyChromaKey(canvas, {
      mode: 'auto-white',
      tolerance: 36,
      softness: 18,
      autoColorize: true,
    });

    return {
      imageDataUrl: fallbackUrl,
      sourceCanvas: canvas,
      usedFallback: true,
      mode: 'auto-white',
      message: '已啟用邊緣保護去背＋自動補色！可拖曳滑桿微調。',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
