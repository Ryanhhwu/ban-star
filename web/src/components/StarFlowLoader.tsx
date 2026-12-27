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
      {/* Sharp-edged 4-pointed star + intersecting lines */}
      <path
        d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z M12 2 L12 22 M2 12 L22 12"
        fill="rgba(255,255,255,0.05)"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth="1.4"
        strokeLinejoin="miter"
      />
      {/* Flowing light streak */}
      <path
        d="M12 2 L14.5 9.5 L22 12 L14.5 14.5 L12 22 L9.5 14.5 L2 12 L9.5 9.5 Z"
        pathLength={64}
        stroke="url(#star-flow-grad)"
        strokeWidth="1.8"
        strokeLinecap="square"
        strokeLinejoin="miter"
        strokeDasharray="18 46"
      >
        <animate
          attributeName="stroke-dashoffset"
          from="64"
          to="0"
          dur="1.2s"
          repeatCount="indefinite"
        />
      </path>
    </svg>
  );
}
