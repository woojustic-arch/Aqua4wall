const pixelCache = new Map<string, string>();

/**
 * Converts an uploaded hand-drawn transparent PNG into a crisp retro pixel-art PNG
 * so it blends naturally into the 《潛水員戴夫》藍洞像素風 world.
 */
export async function pixelateDataUrl(
  imageUrl: string,
  pixelWidth = 56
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
        const pw = Math.max(16, Math.round(pixelWidth));
        const ph = Math.max(16, Math.round(pw * aspect));

        // 1. Downscale to tiny pixel grid
        const small = document.createElement('canvas');
        small.width = pw;
        small.height = ph;
        const sctx = small.getContext('2d');
        if (!sctx) {
          resolve(imageUrl);
          return;
        }
        sctx.imageSmoothingEnabled = false;
        sctx.drawImage(img, 0, 0, pw, ph);

        // Snap near-transparent / near-opaque alpha for crisp pixel edges
        const imgData = sctx.getImageData(0, 0, pw, ph);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 95) {
            d[i + 3] = 0;
          } else {
            d[i + 3] = 255;
            // Subtle color quantization for authentic pixel-art feel
            d[i] = Math.round(d[i] / 24) * 24;
            d[i + 1] = Math.round(d[i + 1] / 24) * 24;
            d[i + 2] = Math.round(d[i + 2] / 24) * 24;
          }
        }
        sctx.putImageData(imgData, 0, 0);

        // 2. Upscale cleanly with nearest-neighbor (zero blur)
        const out = document.createElement('canvas');
        const scale = 4;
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
