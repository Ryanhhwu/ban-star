import { BrawlerMapStat } from '@/types/brawl';
import { getBrawlerImageUrl } from '@/lib/bpScoring';

const SIG_SIZE = 16;
const sigCache = new Map<number, Float32Array>();

async function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function extractRgbSignature(
  source: CanvasImageSource,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): Float32Array {
  const canvas = document.createElement('canvas');
  canvas.width = SIG_SIZE;
  canvas.height = SIG_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new Float32Array(SIG_SIZE * SIG_SIZE * 3);
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, SIG_SIZE, SIG_SIZE);
  const data = ctx.getImageData(0, 0, SIG_SIZE, SIG_SIZE).data;
  const out = new Float32Array(SIG_SIZE * SIG_SIZE * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    out[j] = data[i];
    out[j + 1] = data[i + 1];
    out[j + 2] = data[i + 2];
  }
  return out;
}

async function ensureSignatures(brawlers: BrawlerMapStat[]): Promise<void> {
  const missing = brawlers.filter((b) => !sigCache.has(b.id));
  if (missing.length === 0) return;

  const batchSize = 20;
  for (let i = 0; i < missing.length; i += batchSize) {
    const batch = missing.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (b) => {
        const img = await loadImage(getBrawlerImageUrl(b.id));
        if (img) {
          sigCache.set(
            b.id,
            extractRgbSignature(img, 0, 0, img.naturalWidth, img.naturalHeight)
          );
        }
      })
    );
  }
}

function colorVariance(sig: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < sig.length; i++) sum += sig[i];
  const mean = sum / sig.length;
  let v = 0;
  for (let i = 0; i < sig.length; i++) v += (sig[i] - mean) ** 2;
  return v / sig.length;
}

function matchBestBrawler(
  cropSig: Float32Array,
  brawlers: BrawlerMapStat[],
  maskBottomRight: boolean,
  usedIds: Set<number>
): { brawler: BrawlerMapStat; dist: number } | null {
  if (colorVariance(cropSig) < 450) return null; // Empty / solid background slot

  let best: BrawlerMapStat | null = null;
  let bestDist = Infinity;

  for (const b of brawlers) {
    if (usedIds.has(b.id)) continue;
    const ref = sigCache.get(b.id);
    if (!ref) continue;

    let dist = 0;
    let count = 0;
    for (let y = 0; y < SIG_SIZE; y++) {
      for (let x = 0; x < SIG_SIZE; x++) {
        if (maskBottomRight && x >= 10 && y >= 10) continue;
        const idx = (y * SIG_SIZE + x) * 3;
        const dr = cropSig[idx] - ref[idx];
        const dg = cropSig[idx + 1] - ref[idx + 1];
        const db = cropSig[idx + 2] - ref[idx + 2];
        dist += dr * dr + dg * dg + db * db;
        count += 1;
      }
    }
    const mse = dist / Math.max(1, count);
    if (mse < bestDist) {
      bestDist = mse;
      best = b;
    }
  }

  if (!best || bestDist > 14500) return null;
  return { brawler: best, dist: bestDist };
}

export interface ScreenshotDraftResult {
  ally: BrawlerMapStat[];
  enemy: BrawlerMapStat[];
  ban: BrawlerMapStat[];
}

export async function recognizeDraftFromImage(
  fileOrBlob: Blob,
  allBrawlers: BrawlerMapStat[]
): Promise<ScreenshotDraftResult> {
  await ensureSignatures(allBrawlers);

  const url = URL.createObjectURL(fileOrBlob);
  try {
    const img = await loadImage(url);
    if (!img || sigCache.size === 0) return { ally: [], enemy: [], ban: [] };

    const W = img.naturalWidth;
    const H = img.naturalHeight;
    // Left draft panel width scales proportionally to screen height (~0.64 * H)
    const panelW = Math.min(W * 0.42, H * 0.64);

    const usedIds = new Set<number>();
    const ally: BrawlerMapStat[] = [];
    const enemy: BrawlerMapStat[] = [];
    const ban: BrawlerMapStat[] = [];

    // 1. Ally 3 picks (left side of blue rows)
    const allyYs = [0.14, 0.31, 0.48];
    for (const ry of allyYs) {
      const sig = extractRgbSignature(
        img,
        panelW * 0.02,
        H * ry,
        panelW * 0.28,
        H * 0.13
      );
      const m = matchBestBrawler(sig, allBrawlers, false, usedIds);
      if (m) {
        usedIds.add(m.brawler.id);
        ally.push(m.brawler);
      }
    }

    // 2. Ally 3 bans (right side of blue rows, mask bottom-right ban icon)
    const banYs = [0.17, 0.34, 0.51];
    for (const ry of banYs) {
      const sig = extractRgbSignature(
        img,
        panelW * 0.84,
        H * ry,
        panelW * 0.12,
        H * 0.09
      );
      const m = matchBestBrawler(sig, allBrawlers, true, usedIds);
      if (m) {
        usedIds.add(m.brawler.id);
        ban.push(m.brawler);
      }
    }

    // 3. Enemy 3 picks (red boxes below VS)
    const enemyXs = [0.12, 0.39, 0.66];
    for (const rx of enemyXs) {
      const sig = extractRgbSignature(
        img,
        panelW * rx,
        H * 0.71,
        panelW * 0.22,
        H * 0.13
      );
      const m = matchBestBrawler(sig, allBrawlers, false, usedIds);
      if (m) {
        usedIds.add(m.brawler.id);
        enemy.push(m.brawler);
      }
    }

    // 4. Enemy 3 bans (small icons below red boxes)
    for (const rx of enemyXs) {
      const sig = extractRgbSignature(
        img,
        panelW * (rx + 0.04),
        H * 0.85,
        panelW * 0.13,
        H * 0.08
      );
      const m = matchBestBrawler(sig, allBrawlers, true, usedIds);
      if (m) {
        usedIds.add(m.brawler.id);
        ban.push(m.brawler);
      }
    }

    return { ally, enemy, ban };
  } finally {
    URL.revokeObjectURL(url);
  }
}
