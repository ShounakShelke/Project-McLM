import React from 'react';

interface McLMLogoProps {
  variant?: 'compact' | 'hero';
  className?: string;
}

export const McLMLogo: React.FC<McLMLogoProps> = ({
  variant = 'compact',
  className = '',
}) => {
  const isHero = variant === 'hero';
  const width = isHero ? 88 : 46;
  const height = isHero ? 74 : 40;

  return (
    <div
      className={`inline-flex flex-col items-center justify-center select-none ${className}`}
      aria-label="McLM Research Logo"
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 96 82"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        {/* Top Heading: McLM */}
        <text
          x="48"
          y="15"
          textAnchor="middle"
          fill="currentColor"
          className="font-heading"
          fontSize="15"
          fontWeight="800"
          letterSpacing="0.06em"
        >
          McLM
        </text>

        {/* Laptop Screen Frame */}
        <rect
          x="16"
          y="21"
          width="64"
          height="39"
          rx="4.5"
          fill="var(--bg-surface)"
          stroke="currentColor"
          strokeWidth="2.4"
        />

        {/* Research Paper Sheet Inside Laptop Screen */}
        <rect
          x="23"
          y="26"
          width="50"
          height="29"
          rx="2"
          fill="var(--bg-canvas)"
          stroke="var(--border-color)"
          strokeWidth="1.2"
        />

        {/* Paper Title Bar */}
        <rect x="27" y="30" width="24" height="3.2" rx="1.5" fill="var(--color-primary)" />
        {/* Abstract / Body Text Lines */}
        <rect x="27" y="36" width="22" height="2" rx="1" fill="currentColor" opacity="0.55" />
        <rect x="27" y="40.5" width="18" height="2" rx="1" fill="currentColor" opacity="0.45" />
        <rect x="27" y="45" width="20" height="2" rx="1" fill="currentColor" opacity="0.45" />
        <rect x="27" y="49.5" width="14" height="2" rx="1" fill="currentColor" opacity="0.35" />

        {/* Mini Research Figure / Benchmark Bars on Paper */}
        <rect x="53" y="41" width="3.5" height="10" rx="1" fill="var(--color-primary)" opacity="0.7" />
        <rect x="58.5" y="36" width="3.5" height="15" rx="1" fill="var(--color-accent)" opacity="0.85" />
        <rect x="64" y="32" width="3.5" height="19" rx="1" fill="var(--color-positive)" />

        {/* Laptop Base / Keyboard Deck */}
        <path
          d="M8 61.5C8 60.6716 8.67157 60 9.5 60H86.5C87.3284 60 88 60.6716 88 61.5V63.5C88 65.433 86.433 67 84.5 67H11.5C9.567 67 8 65.433 8 63.5V61.5Z"
          fill="currentColor"
          opacity="0.9"
        />
        <rect x="39" y="61" width="18" height="2.2" rx="1.1" fill="var(--bg-surface)" opacity="0.85" />

        {/* Centered Three Dots Below (Red, Yellow, Green) */}
        <circle cx="38" cy="75.5" r="3.2" fill="#EF4444" />
        <circle cx="48" cy="75.5" r="3.2" fill="#F59E0B" />
        <circle cx="58" cy="75.5" r="3.2" fill="#22C55E" />
      </svg>
    </div>
  );
};
