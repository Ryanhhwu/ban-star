'use client';

import { useEffect, useRef, useState } from 'react';

interface RollingNumberProps {
  value: number | null;
  decimals?: number;
  suffix?: string;
  showSign?: boolean;
  smallDecimals?: boolean;
  durationMs?: number;
  className?: string;
}

export function RollingNumber({
  value,
  decimals = 1,
  suffix = '',
  showSign = false,
  smallDecimals = false,
  durationMs = 360,
  className = '',
}: RollingNumberProps) {
  const [display, setDisplay] = useState<number | null>(value);
  const prevValueRef = useRef<number | null>(null);

  useEffect(() => {
    if (value === null) {
      setDisplay(null);
      prevValueRef.current = null;
      return;
    }

    const startVal = prevValueRef.current ?? Math.max(0, value * 0.4);
    prevValueRef.current = value;

    const startTime = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);

      if (progress < 1) {
        const eased = 1 - Math.pow(1 - progress, 3);
        const interp = startVal + (value - startVal) * eased;
        const jitter =
          (Math.random() - 0.5) *
          Math.max(4, Math.abs(value) * 0.15) *
          (1 - progress);
        setDisplay(interp + jitter);
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  if (display === null) {
    return <span className={`font-dseg ${className}`}>--</span>;
  }

  const formatted = display.toFixed(decimals);
  const sign = showSign && display >= 0 ? '+' : '';

  if (smallDecimals && formatted.includes('.')) {
    const [intPart, decPart] = formatted.split('.');
    return (
      <span className={`font-dseg inline-flex items-baseline ${className}`}>
        <span>
          {sign}
          {intPart}
        </span>
        <span className="text-[0.5em] leading-none opacity-90">
          .{decPart}
          {suffix}
        </span>
      </span>
    );
  }

  return (
    <span className={`font-dseg ${className}`}>
      {sign}
      {formatted}
      {suffix}
    </span>
  );
}
