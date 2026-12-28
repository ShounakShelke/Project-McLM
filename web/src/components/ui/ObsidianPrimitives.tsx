import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { SPRING_FLUID, SPRING_SNAPPY } from './MotionPrimitives';

/**
 * Ref #1 — upscayl.org Hero App-Frame & Visual Showcase
 * Crisp macOS-style bezel-framed viewport with subtle ambient cobalt glow behind it.
 */
interface HeroAppFrameProps {
  title?: string;
  badge?: string;
  children: React.ReactNode;
  className?: string;
  showBeam?: boolean;
}

export const HeroAppFrame: React.FC<HeroAppFrameProps> = ({
  title = 'Project McLM · v3.0',
  badge = 'Obsidian Ink',
  children,
  className = '',
  showBeam = true,
}) => (
  <div className={`relative ${className}`}>
    {/* Ambient cobalt aura behind frame */}
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -inset-4 -z-10 rounded-[28px] bg-gradient-to-b from-ink-accent/20 via-ink-accent/5 to-transparent blur-2xl opacity-70"
    />
    <div className="mclm-liquid-glass ink-noise relative overflow-hidden rounded-2xl border border-white/10 shadow-[0_32px_90px_rgba(0,0,0,0.68)]">
      {showBeam && <div aria-hidden="true" className="ink-border-beam-ring" />}
      {/* macOS Chrome Title Bar */}
      <div className="flex items-center justify-between border-b border-white/[0.06] bg-[#0B0D13]/80 px-4 py-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#FB7185]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#FBBF24]/80" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#34D399]/80" />
        </div>
        <span className="font-mono text-[11px] font-medium text-ink-secondary">{title}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-ink-accent/30 bg-ink-accent/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-accent">
          <LiveStatusDot color="accent" />
          {badge}
        </span>
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  </div>
);

/**
 * Ref #24 — Liquid Glass Panel
 */
interface LiquidGlassPanelProps {
  children: React.ReactNode;
  className?: string;
  noise?: boolean;
  beam?: boolean;
}

export const LiquidGlassPanel: React.FC<LiquidGlassPanelProps> = ({
  children,
  className = '',
  noise = true,
  beam = false,
}) => (
  <div
    className={`mclm-liquid-glass relative overflow-hidden rounded-2xl border border-white/[0.07] ${
      noise ? 'ink-noise' : ''
    } ${className}`}
  >
    {beam && <div aria-hidden="true" className="ink-border-beam-ring" />}
    <div className="relative z-10">{children}</div>
  </div>
);

/**
 * Ref #11 — horizonx.so Pulsing Live Status Dot
 */
export const LiveStatusDot: React.FC<{
  color?: 'success' | 'accent' | 'warning' | 'danger';
  size?: 'sm' | 'md';
}> = ({ color = 'success', size = 'sm' }) => {
  const palette =
    color === 'accent'
      ? 'bg-ink-accent'
      : color === 'warning'
        ? 'bg-ink-warning'
        : color === 'danger'
          ? 'bg-ink-danger'
          : 'bg-ink-success';
  const dim = size === 'md' ? 'h-2.5 w-2.5' : 'h-1.5 w-1.5';

  return (
    <span className="relative inline-flex shrink-0 items-center justify-center" aria-hidden="true">
      <span className={`ink-live-ring absolute rounded-full opacity-55 ${palette} ${dim}`} />
      <span className={`relative rounded-full ${palette} ${dim}`} />
    </span>
  );
};

/**
 * Ref #13 — reactbits.dev Kinetic Typography & Staggered Blur-In Reveal
 */
export const KineticText: React.FC<{
  text: string;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'span' | 'p';
  delay?: number;
}> = ({ text, className = '', as = 'h1', delay = 0 }) => {
  const MotionTag = motion[as];
  const words = text.split(' ');
  return (
    <MotionTag className={className} aria-label={text}>
      {words.map((word, idx) => (
        <motion.span
          key={`${word}-${idx}`}
          aria-hidden="true"
          initial={{ opacity: 0, y: 10, filter: 'blur(6px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          transition={{
            duration: 0.42,
            delay: delay + idx * 0.045,
            ease: [0.22, 1, 0.36, 1],
          }}
          className="inline-block mr-[0.26em] last:mr-0"
        >
          {word}
        </motion.span>
      ))}
    </MotionTag>
  );
};

/**
 * Ref #13 — reactbits.dev Smooth Animated Number Counter
 */
export const AnimatedCounter: React.FC<{
  value: number;
  className?: string;
}> = ({ value, className = '' }) => {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const start = display;
    const diff = value - start;
    if (diff === 0) return;
    const duration = 380;
    const startTime = performance.now();
    let raf = 0;

    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(start + diff * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return <span className={`tabular-nums ${className}`}>{display}</span>;
};

/**
 * Ref #6 — ui.aceternity.com Tracing Beam Workflow Pipeline
 * Shows glowing cobalt progress line connecting Paper Status stages.
 */
interface TracingBeamStepsProps {
  steps: string[];
  activeStep: string;
  onSelectStep?: (step: string) => void;
  disabled?: boolean;
}

export const TracingBeamSteps: React.FC<TracingBeamStepsProps> = ({
  steps,
  activeStep,
  onSelectStep,
  disabled = false,
}) => {
  const activeIdx = Math.max(0, steps.indexOf(activeStep));
  const pct = steps.length > 1 ? (activeIdx / (steps.length - 1)) * 100 : 100;

  return (
    <div className="relative w-full overflow-x-auto pb-1">
      <div className="relative flex min-w-[520px] items-center justify-between px-2 py-2">
        {/* Track Line */}
        <div
          aria-hidden="true"
          className="absolute inset-x-4 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-white/[0.08]"
        />
        {/* Glowing Cobalt Tracing Beam */}
        <motion.div
          aria-hidden="true"
          initial={false}
          animate={{ width: `calc(${pct}% - 24px)` }}
          transition={SPRING_FLUID}
          className="absolute left-4 top-1/2 h-[2px] -translate-y-1/2 rounded-full bg-gradient-to-r from-ink-accent/40 via-ink-accent to-ink-success shadow-[0_0_12px_rgba(99,140,255,0.75)]"
        />

        {steps.map((step, idx) => {
          const isReached = idx <= activeIdx;
          const isCurrent = idx === activeIdx;
          return (
            <button
              key={step}
              type="button"
              disabled={disabled || !onSelectStep}
              onClick={() => onSelectStep?.(step)}
              className="group relative z-10 flex flex-col items-center gap-1.5 text-center disabled:cursor-default"
            >
              <motion.span
                animate={{
                  scale: isCurrent ? 1.2 : 1,
                }}
                transition={SPRING_SNAPPY}
                className={`flex h-4 w-4 items-center justify-center rounded-full border transition-colors ${
                  isCurrent
                    ? 'border-ink-accent bg-ink-accent shadow-[0_0_14px_rgba(99,140,255,0.85)]'
                    : isReached
                      ? 'border-ink-accent/70 bg-ink-elevated'
                      : 'border-white/20 bg-ink-void group-hover:border-white/40'
                }`}
              >
                {isReached && !isCurrent && (
                  <span className="h-1.5 w-1.5 rounded-full bg-ink-accent" />
                )}
                {isCurrent && <span className="h-1.5 w-1.5 rounded-full bg-ink-void" />}
              </motion.span>
              <span
                className={`whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  isCurrent
                    ? 'bg-ink-accent/15 text-ink-accent border border-ink-accent/40'
                    : isReached
                      ? 'text-ink-primary'
                      : 'text-ink-tertiary group-hover:text-ink-secondary'
                }`}
              >
                {step}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Ref #2 — awesmos.com Bento Grid & BoardUI Structured Panel
 */
export const BentoCard: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ReactNode;
  accent?: 'cobalt' | 'emerald' | 'amber' | 'rose';
  className?: string;
}> = ({ label, value, hint, icon, accent = 'cobalt', className = '' }) => {
  const glow =
    accent === 'emerald'
      ? 'from-ink-success/12'
      : accent === 'amber'
        ? 'from-ink-warning/12'
        : accent === 'rose'
          ? 'from-ink-danger/12'
          : 'from-ink-accent/14';

  const iconColor =
    accent === 'emerald'
      ? 'text-ink-success border-ink-success/30 bg-ink-success/10'
      : accent === 'amber'
        ? 'text-ink-warning border-ink-warning/30 bg-ink-warning/10'
        : accent === 'rose'
          ? 'text-ink-danger border-ink-danger/30 bg-ink-danger/10'
          : 'text-ink-accent border-ink-accent/30 bg-ink-accent/10';

  return (
    <div
      className={`mclm-card ink-noise relative overflow-hidden p-4 transition-colors hover:border-white/[0.14] ${className}`}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-gradient-to-br ${glow} to-transparent blur-2xl`}
      />
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-tertiary">
            {label}
          </p>
          <div className="font-heading text-2xl font-bold text-ink-primary">{value}</div>
          {hint && <p className="text-[11px] text-ink-secondary">{hint}</p>}
        </div>
        {icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${iconColor}`}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * Ref #8 — cult-ui.com Floating Dynamic Dock Item
 * Smooth hover magnification spring for mobile & quick-switch dock.
 */
interface DockItemProps {
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  layoutId: string;
}

export const FloatingDockItem: React.FC<DockItemProps> = ({
  active,
  label,
  icon,
  onClick,
  layoutId,
}) => (
  <motion.button
    type="button"
    onClick={onClick}
    whileHover={{ y: -3, scale: 1.07 }}
    whileTap={{ scale: 0.94 }}
    transition={SPRING_SNAPPY}
    className={`relative flex flex-col items-center justify-center gap-0.5 rounded-xl px-4 py-1.5 text-[11px] font-semibold transition-colors ${
      active ? 'text-ink-void' : 'text-ink-secondary hover:text-ink-primary'
    }`}
  >
    {active && (
      <motion.span
        layoutId={layoutId}
        transition={SPRING_SNAPPY}
        className="absolute inset-0 rounded-xl bg-ink-accent shadow-[0_0_20px_rgba(99,140,255,0.45)]"
      />
    )}
    <span className="relative z-10">{icon}</span>
    <span className="relative z-10">{label}</span>
  </motion.button>
);

/**
 * Ref #18 — Tap Pill Glide Segmented Control
 */
export interface SegmentedTab<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  count?: number;
}

export function TapPillGlide<T extends string>({
  tabs,
  value,
  onChange,
  layoutId,
  ariaLabel,
  className = '',
}: {
  tabs: SegmentedTab<T>[];
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-[#06070A]/80 p-1 ${className}`}
    >
      {tabs.map((tab) => {
        const active = value === tab.value;
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.value)}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              active ? 'text-ink-void' : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-lg bg-ink-accent shadow-[0_0_18px_rgba(99,140,255,0.38)]"
              />
            )}
            {tab.icon && <span className="relative z-10">{tab.icon}</span>}
            <span className="relative z-10">{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`relative z-10 ml-0.5 rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                  active
                    ? 'bg-black/20 text-ink-void'
                    : 'bg-white/[0.06] text-ink-secondary'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
