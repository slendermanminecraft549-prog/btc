const MAX_RIG_PART_BITMAPS = 240;
const MAX_CONCURRENT_SVG = 8;

const rigPartCache = new Map<string, ImageBitmap | HTMLCanvasElement>();
const rigPartInFlight = new Map<string, Promise<ImageBitmap | HTMLCanvasElement | null>>();
const rigPartFailed = new Set<string>();
let activeSvgJobs = 0;
const svgJobQueue: Array<() => void> = [];

function withSvgSlot<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const run = () => {
      activeSvgJobs += 1;
      fn().then(resolve, reject).finally(() => {
        activeSvgJobs -= 1;
        const next = svgJobQueue.shift();
        if (next) next();
      });
    };
    if (activeSvgJobs < MAX_CONCURRENT_SVG) run();
    else svgJobQueue.push(run);
  });
}

export function closeBitmapSource(src: unknown): void {
  if (typeof ImageBitmap !== 'undefined' && src instanceof ImageBitmap) {
    try {
      src.close();
    } catch {
      // Ignore already-closed ImageBitmap
    }
  }
}

function parseScaledSvg(svgText: string, scale: number): { serialized: string; width: number; height: number } {
  const parser = new DOMParser();
  const xml = parser.parseFromString(svgText, 'text/xml');
  const svgEl = xml.getElementsByTagName('svg')[0];
  if (!svgEl) throw new Error('Invalid SVG document');

  const hasViewBox = svgEl.hasAttribute('viewBox');
  let svgW = parseFloat(svgEl.getAttribute('width') ?? '0');
  let svgH = parseFloat(svgEl.getAttribute('height') ?? '0');

  if (!hasViewBox && svgW > 0 && svgH > 0) {
    svgEl.setAttribute('viewBox', `0 0 ${svgW} ${svgH}`);
  } else if (hasViewBox && (!svgW || !svgH)) {
    const vb = (svgEl.getAttribute('viewBox') ?? '').trim().split(/\s+|,/);
    svgW = parseFloat(vb[2] ?? '0');
    svgH = parseFloat(vb[3] ?? '0');
  }

  const baseW = svgW > 0 ? svgW : 64;
  const baseH = svgH > 0 ? svgH : 64;
  const targetW = Math.max(1, Math.round(baseW * scale));
  const targetH = Math.max(1, Math.round(baseH * scale));

  svgEl.setAttribute('width', `${targetW}px`);
  svgEl.setAttribute('height', `${targetH}px`);

  return {
    serialized: new XMLSerializer().serializeToString(svgEl),
    width: targetW,
    height: targetH,
  };
}

function loadSvgImageFromText(serialized: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const objUrl = URL.createObjectURL(blob);
    const img = new Image();
    let retried = false;

    const cleanup = () => {
      img.onload = null;
      img.onerror = null;
    };

    img.onload = () => {
      if (!retried) URL.revokeObjectURL(objUrl);
      cleanup();
      resolve(img);
    };

    img.onerror = () => {
      if (!retried) {
        retried = true;
        URL.revokeObjectURL(objUrl);
        img.src = `data:image/svg+xml,${encodeURIComponent(serialized)}`;
      } else {
        cleanup();
        img.src = '';
        reject(new Error('Failed to decode SVG image'));
      }
    };

    img.src = objUrl;
  });
}

export function rasterizeSvgToBitmap(
  url: string,
  scale: number,
): Promise<ImageBitmap | HTMLCanvasElement> {
  return withSvgSlot(async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`SVG fetch failed (${res.status}): ${url}`);
    const svgText = await res.text();
    const { serialized, width, height } = parseScaledSvg(svgText, scale);

    const img = await loadSvgImageFromText(serialized);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
    }
    // Drop Blink SVGDocument backing immediately after rasterization
    img.src = '';

    if (typeof createImageBitmap === 'function') {
      const bmp = await createImageBitmap(canvas);
      canvas.width = 0;
      canvas.height = 0;
      return bmp;
    }
    return canvas;
  });
}

export function getRigPartBitmap(key: string): ImageBitmap | HTMLCanvasElement | undefined {
  const hit = rigPartCache.get(key);
  if (!hit) return undefined;
  rigPartCache.delete(key);
  rigPartCache.set(key, hit);
  return hit;
}

function setRigPartBitmap(key: string, bmp: ImageBitmap | HTMLCanvasElement): void {
  if (rigPartCache.has(key)) {
    const old = rigPartCache.get(key);
    rigPartCache.delete(key);
    if (old && old !== bmp) closeBitmapSource(old);
  }
  rigPartCache.set(key, bmp);

  while (rigPartCache.size > MAX_RIG_PART_BITMAPS) {
    const oldestKey = rigPartCache.keys().next().value;
    if (oldestKey === undefined) break;
    const old = rigPartCache.get(oldestKey);
    rigPartCache.delete(oldestKey);
    closeBitmapSource(old);
  }
}

export function ensureRigPartsLoaded(
  entries: Array<{ key: string; url: string }>,
  scale: number,
  onAllReady?: () => void,
): boolean {
  const missing = entries.filter((e) => !rigPartCache.has(e.key) && !rigPartFailed.has(e.key));
  if (missing.length === 0) return true;

  let remaining = missing.length;
  const finishOne = () => {
    remaining -= 1;
    if (remaining <= 0) onAllReady?.();
  };

  for (const entry of missing) {
    let task = rigPartInFlight.get(entry.key);
    if (!task) {
      task = rasterizeSvgToBitmap(entry.url, scale)
        .then((bmp) => {
          setRigPartBitmap(entry.key, bmp);
          return bmp;
        })
        .catch(() => {
          rigPartFailed.add(entry.key);
          return null;
        })
        .finally(() => {
          rigPartInFlight.delete(entry.key);
        });
      rigPartInFlight.set(entry.key, task);
    }
    void task.then(finishOne);
  }
  return false;
}
