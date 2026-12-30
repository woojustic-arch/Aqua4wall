const pixelCache = new Map<string, string>();

/**
 * Converts an uploaded hand-drawn transparent PNG into a crisp retro pixel-art PNG
 * so it blends naturally into the 《潛水員戴夫》藍洞像素風 world.
 */
export async function pixelateDataUrl(
  imageUrl: string,
  pixelWidth = 128
): Promise<string> {
  const cacheKey = `${pixelWidth}:${imageUrl.slice(0, 120)}:${imageUrl.length}`;
  const cached = pixelCache.get(cacheKey);
  if (cached) return cached;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
        const pw = Math.max(32, Math.round(pixelWidth));
        const ph = Math.max(32, Math.round(pw * aspect));

        // 1. Downscale to higher-detail pixel grid (preserves hand-drawn lines cleanly!)
        const small = document.createElement('canvas');
        small.width = pw;
        small.height = ph;
        const sctx = small.getContext('2d');
        if (!sctx) {
          resolve(imageUrl);
          return;
        }
        sctx.imageSmoothingEnabled = true;
        sctx.imageSmoothingQuality = 'high';
        sctx.drawImage(img, 0, 0, pw, ph);

        // Gentle alpha cleanup & light color quantization so drawings stay crisp without heavy blockiness
        const imgData = sctx.getImageData(0, 0, pw, ph);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 56) {
            d[i + 3] = 0;
          } else {
            d[i + 3] = d[i + 3] > 200 ? 255 : d[i + 3];
            d[i] = Math.round(d[i] / 8) * 8;
            d[i + 1] = Math.round(d[i + 1] / 8) * 8;
            d[i + 2] = Math.round(d[i + 2] / 8) * 8;
          }
        }
        sctx.putImageData(imgData, 0, 0);

        // 2. Upscale cleanly with nearest-neighbor (zero blur)
        const out = document.createElement('canvas');
        const scale = 2;
        out.width = pw * scale;
        out.height = ph * scale;
        const octx = out.getContext('2d');
        if (!octx) {
          resolve(imageUrl);
          return;
        }
        octx.imageSmoothingEnabled = false;
        octx.drawImage(small, 0, 0, out.width, out.height);

        const result = out.toDataURL('image/png');
        pixelCache.set(cacheKey, result);
        resolve(result);
      } catch {
        resolve(imageUrl);
      }
    };
    img.onerror = () => resolve(imageUrl);
    img.src = imageUrl;
  });
}
