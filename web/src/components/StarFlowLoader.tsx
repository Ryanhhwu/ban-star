'use client';

export function StarFlowLoader({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="star-flow-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00E5FF" />
          <stop offset="100%" stopColor="#FFC800" />
        </linearGradient>
      </defs>
      {/* Subtle base 4-pointed star */}
      <path
        d="M12 2 Q12.8 11.2 22 12 Q12.8 12.8 12 22 Q11.2 12.8 2 12 Q11.2 11.2 12 2 Z"
        fill="rgba(255,255,255,0.06)"
        stroke="rgba(255,255,255,0.18)"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Flowing light streak */}
      <path
        d="M12 2 Q12.8 11.2 22 12 Q12.8 12.8 12 22 Q11.2 12.8 2 12 Q11.2 11.2 12 2 Z"
        pathLength={64}
        stroke="url(#star-flow-grad)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="18 46"
        className="animate-star-flow"
      />
    </svg>
  );
}
