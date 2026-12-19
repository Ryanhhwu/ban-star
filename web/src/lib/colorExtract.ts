'use client';

import { useEffect, useState } from 'react';
import { getBrawlerImageUrl } from '@/lib/bpScoring';

const tintCache = new Map<number, string>();

function extractDominantRgb(img: HTMLImageElement): [number, number, number] | null {
  try {
    const canvas = document.createElement('canvas');
    const size = 24;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;

    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let weightSum = 0;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;

      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Skip near-black outlines and near-white highlights
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const lum = (max + min) / 2;
      if (lum < 35 || lum > 225) continue;

      // Weight more saturated pixels higher
      const sat = max === 0 ? 0 : (max - min) / max;
      const weight = 0.3 + sat * 1.7;

      rSum += r * weight;
      gSum += g * weight;
      bSum += b * weight;
      weightSum += weight;
    }

    if (weightSum === 0) return null;
    return [
      Math.round(rSum / weightSum),
      Math.round(gSum / weightSum),
      Math.round(bSum / weightSum),
    ];
  } catch {
    return null;
  }
}

export function useBrawlerTint(brawlerId: number | null | undefined): string | undefined {
  const [tint, setTint] = useState<string | undefined>(() =>
    brawlerId ? tintCache.get(brawlerId) : undefined
  );

  useEffect(() => {
    if (!brawlerId) {
      setTint(undefined);
      return;
    }
    const cached = tintCache.get(brawlerId);
    if (cached) {
      setTint(cached);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = getBrawlerImageUrl(brawlerId);
    img.onload = () => {
      if (cancelled) return;
      const rgb = extractDominantRgb(img);
      if (!rgb) return;
      const [r, g, b] = rgb;
      // Balanced dimmed tint so each brawler card feels distinct while keeping text readable
      const gradient = `linear-gradient(155deg, rgba(${r}, ${g}, ${b}, 0.38) 0%, rgba(15, 23, 42, 0.92) 82%)`;
      tintCache.set(brawlerId, gradient);
      setTint(gradient);
    };
    return () => {
      cancelled = true;
    };
  }, [brawlerId]);

  return tint;
}
