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
  const width = isHero ? 92 : 44;
  const height = isHero ? 78 : 38;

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
        className="shrink-0 drop-shadow-[0_4px_16px_rgba(99,140,255,0.22)]"
      >
        <text
          x="48"
          y="15"
          textAnchor="middle"
          fill="var(--ink-text-primary)"
          className="font-heading"
          fontSize="15"
          fontWeight="800"
          letterSpacing="0.08em"
        >
          McLM
        </text>

        <rect
          x="16"
          y="21"
          width="64"
          height="39"
          rx="5"
          fill="var(--ink-elevated)"
          stroke="var(--ink-text-primary)"
          strokeWidth="2.2"
        />

        <rect
          x="23"
          y="26"
          width="50"
          height="29"
          rx="2.5"
          fill="var(--ink-void)"
          stroke="var(--ink-border-subtle)"
          strokeWidth="1"
        />

        <rect x="27" y="30" width="24" height="3.2" rx="1.6" fill="var(--ink-accent)" />
        <rect x="27" y="36" width="22" height="2" rx="1" fill="var(--ink-text-primary)" opacity="0.6" />
        <rect x="27" y="40.5" width="18" height="2" rx="1" fill="var(--ink-text-secondary)" opacity="0.55" />
        <rect x="27" y="45" width="20" height="2" rx="1" fill="var(--ink-text-secondary)" opacity="0.55" />
        <rect x="27" y="49.5" width="14" height="2" rx="1" fill="var(--ink-text-tertiary)" opacity="0.65" />

        <rect x="53" y="41" width="3.5" height="10" rx="1" fill="var(--ink-accent)" opacity="0.78" />
        <rect x="58.5" y="36" width="3.5" height="15" rx="1" fill="var(--ink-warning)" opacity="0.9" />
        <rect x="64" y="32" width="3.5" height="19" rx="1" fill="var(--ink-success)" />

        <path
          d="M8 61.5C8 60.6716 8.67157 60 9.5 60H86.5C87.3284 60 88 60.6716 88 61.5V63.5C88 65.433 86.433 67 84.5 67H11.5C9.567 67 8 65.433 8 63.5V61.5Z"
          fill="var(--ink-text-primary)"
          opacity="0.9"
        />
        <rect x="39" y="61" width="18" height="2.2" rx="1.1" fill="var(--ink-void)" opacity="0.7" />

        <circle cx="38" cy="75.5" r="3" fill="var(--ink-danger)" />
        <circle cx="48" cy="75.5" r="3" fill="var(--ink-warning)" />
        <circle cx="58" cy="75.5" r="3" fill="var(--ink-success)" />
      </svg>
    </div>
  );
};
