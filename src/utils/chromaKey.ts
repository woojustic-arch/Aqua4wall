export type ChromaKeyMode = 'auto-white' | 'green' | 'original';

export interface ChromaKeyOptions {
  mode: ChromaKeyMode;
  tolerance: number; // 0 - 100
  softness: number; // 0 - 40
}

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
    } else {
      // Auto white / light paper removal
      const dr = r - bgR;
      const dg = g - bgG;
      const db = b - bgB;
      const distToCorner = Math.sqrt(dr * dr + dg * dg + db * db);
      const distToWhite = Math.sqrt(
        (255 - r) * (255 - r) + (255 - g) * (255 - g) + (255 - b) * (255 - b)
      );
      dist = Math.min(distToCorner, distToWhite);
    }

    if (dist < tol) {
      data[i + 3] = 0;
    } else if (dist < tol + soft) {
      const alphaFactor = (dist - tol) / soft;
      data[i + 3] = Math.round(a * alphaFactor);
    }

    if (data[i + 3] > 24) {
      const pIdx = i / 4;
      const px = pIdx % w;
      const py = Math.floor(pIdx / w);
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
  usedFallback: boolean;
  mode: ChromaKeyMode;
  message: string;
}

/**
 * Call Cloudflare Worker/Pages Function (`/api/remove-bg`) backed by Gemini Flash Image.
 * Falls back gracefully to client-side white/light paper removal if unavailable or timed out.
 */
export async function requestAiRemoveBg(
  sourceDataUrl: string,
  timeoutMs = 15000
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
    });

    return {
      imageDataUrl: transparentUrl,
      usedFallback: false,
      mode,
      message: 'AI 去背完成！你也可以用滑桿微調邊緣。',
    };
  } catch {
    // Graceful local fallback so parent-child workshop never gets stuck
    const canvas = await loadAndResizeImage(sourceDataUrl, 768);
    const fallbackUrl = applyChromaKey(canvas, {
      mode: 'auto-white',
      tolerance: 36,
      softness: 18,
    });

    return {
      imageDataUrl: fallbackUrl,
      usedFallback: true,
      mode: 'auto-white',
      message: '已啟用即時智慧去背，拖曳下方滑桿可輕鬆微調背景！',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
