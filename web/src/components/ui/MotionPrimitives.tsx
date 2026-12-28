import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Check, Loader2, Search, X } from 'lucide-react';
import type { AppMode } from '../../types';

gsap.registerPlugin(ScrollTrigger);

/**
 * Global Project McLM v3.0 Spring Physics Tokens
 * Strictly animates GPU-composited properties (transform, opacity, clip-path, filter).
 */
export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 30,
  mass: 0.8,
};

export const SPRING_FLUID = {
  type: 'spring' as const,
  stiffness: 280,
  damping: 26,
  mass: 1,
};

export const SPRING_SQUASH = {
  type: 'spring' as const,
  stiffness: 600,
  damping: 18,
  mass: 0.6,
};

/**
 * 1. GSAP Stagger Grid Hook
 * Smoothly reveals direct `.mclm-stagger-item` cards with reduced-motion guard.
 */
export function useStaggerGrid(
  containerRef: React.RefObject<HTMLElement | null>,
  deps: React.DependencyList
): void {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const ctx = gsap.context(() => {
      const items = el.querySelectorAll('.mclm-stagger-item');
      if (items.length === 0) return;
      gsap.fromTo(
        items,
        { y: 14, opacity: 0, scale: 0.985 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.36,
          stagger: 0.032,
          ease: 'power2.out',
          clearProps: 'transform,opacity',
        }
      );
    }, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/**
 * Ref #15 — Toggle Squash Button
 * Spring squash deformation for tactical buttons and segmented actions.
 */
interface ToggleSquashButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export const ToggleSquashButton = React.forwardRef<HTMLButtonElement, ToggleSquashButtonProps>(
  ({ children, className = '', onClick, ...rest }, ref) => {
    const prefersReduced = useReducedMotion();
    return (
      <motion.button
        ref={ref}
        type={rest.type || 'button'}
        whileTap={prefersReduced ? undefined : { scaleX: 1.12, scaleY: 0.86 }}
        transition={SPRING_SQUASH}
        onClick={onClick}
        className={className}
        {...(rest as React.ComponentProps<typeof motion.button>)}
      >
        {children}
      </motion.button>
    );
  }
);
ToggleSquashButton.displayName = 'ToggleSquashButton';

/**
 * Ref #15 + #12 — Accessible Toggle Squash Switch (`role="switch"`, `aria-checked`)
 * Thumb stretches horizontally (scaleX: 1.25, scaleY: 0.85) in transit & rebounds with SPRING_SQUASH.
 */
interface ToggleSquashProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
  id?: string;
}

export const ToggleSquash: React.FC<ToggleSquashProps> = ({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className = '',
  id,
}) => {
  const prefersReduced = useReducedMotion();
  const [inTransit, setInTransit] = useState(false);
  const transitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (transitTimerRef.current) window.clearTimeout(transitTimerRef.current);
    };
  }, []);

  const handleToggle = () => {
    if (disabled) return;
    setInTransit(true);
    if (transitTimerRef.current) window.clearTimeout(transitTimerRef.current);
    transitTimerRef.current = window.setTimeout(() => setInTransit(false), 180);
    onChange(!checked);
  };

  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || 'Toggle option'}
      disabled={disabled}
      onClick={handleToggle}
      className={`group inline-flex items-center gap-2.5 text-left disabled:opacity-50 ${className}`}
    >
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-200 ${
          checked
            ? 'border-ink-accent/60 bg-ink-accent/25 shadow-[0_0_16px_var(--ink-accent-glow)]'
            : 'border-ink-border bg-ink-base'
        }`}
      >
        <motion.span
          layout
          animate={{
            x: checked ? 20 : 0,
            scaleX: !prefersReduced && inTransit ? 1.25 : 1,
            scaleY: !prefersReduced && inTransit ? 0.85 : 1,
          }}
          whileTap={prefersReduced ? undefined : { scaleX: 1.25, scaleY: 0.85 }}
          transition={SPRING_SQUASH}
          className={`block h-4.5 w-4.5 rounded-full shadow-md transition-colors ${
            checked ? 'bg-ink-accent' : 'bg-ink-secondary'
          }`}
          style={{ width: 18, height: 18 }}
        />
      </span>
      {(label || description) && (
        <span className="flex flex-col leading-tight">
          {label && <span className="text-xs font-semibold text-ink-primary">{label}</span>}
          {description && (
            <span className="text-[11px] text-ink-secondary">{description}</span>
          )}
        </span>
      )}
    </button>
  );
};

/**
 * Ref #16 — Hold to Confirm Destructive / Critical Action Button
 * Fills a smooth progress bar + ring over `holdMs` (default 800ms).
 * Releasing early cancels and springs back cleanly; completion triggers pop + callback.
 */
interface HoldToConfirmButtonProps {
  onConfirm: () => void | Promise<void>;
  label?: string;
  holdMs?: number;
  iconOnly?: boolean;
  title?: string;
  className?: string;
  icon?: React.ReactNode;
}

export const HoldToConfirmButton: React.FC<HoldToConfirmButtonProps> = ({
  onConfirm,
  label = 'Hold to Delete',
  holdMs = 800,
  iconOnly = false,
  title = 'Press and hold to confirm',
  className = '',
  icon,
}) => {
  const prefersReduced = useReducedMotion();
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completedPop, setCompletedPop] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const doneRef = useRef(false);
  const popTimerRef = useRef<number | null>(null);

  const stop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  };

  useEffect(() => {
    return () => {
      stop();
      if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
    };
  }, []);

  const begin = (e: React.PointerEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    doneRef.current = false;
    setCompletedPop(false);
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / holdMs);
      setProgress(pct);
      if (pct >= 1) {
        doneRef.current = true;
        setCompletedPop(true);
        stop();
        if (popTimerRef.current) window.clearTimeout(popTimerRef.current);
        popTimerRef.current = window.setTimeout(() => setCompletedPop(false), 320);
        void onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const cancel = (e: React.PointerEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (!doneRef.current) stop();
  };

  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <motion.button
      type="button"
      title={title}
      aria-label={label}
      data-holding={holding ? 'true' : 'false'}
      data-hold-progress={Math.round(progress * 100)}
      animate={
        prefersReduced
          ? undefined
          : completedPop
            ? { scale: [1, 1.07, 1] }
            : holding
              ? { scale: 0.975 }
              : { scale: 1 }
      }
      transition={SPRING_SNAPPY}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={begin}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onKeyDown={(e) => {
        if ((e.key === 'Enter' || e.key === ' ') && !holding && !e.repeat) {
          begin(e);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          cancel(e);
        }
      }}
      className={`relative overflow-hidden select-none touch-none transition ${className}`}
    >
      {/* Sweeping Fill Bar */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 origin-left bg-current opacity-20"
        style={{
          transform: `scaleX(${progress})`,
          transition: holding ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />

      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {holding ? (
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            className="shrink-0 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="10"
              cy="10"
              r={radius}
              stroke="currentColor"
              strokeOpacity="0.24"
              strokeWidth="2.2"
              fill="none"
            />
            <circle
              cx="10"
              cy="10"
              r={radius}
              stroke="currentColor"
              strokeWidth="2.2"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
        ) : (
          icon
        )}
        {!iconOnly && (
          <span className="whitespace-nowrap">
            {holding ? `${Math.round(progress * 100)}% · Keep Holding` : label}
          </span>
        )}
        {iconOnly && holding && (
          <span className="font-mono text-[9px] font-bold">
            {Math.round(progress * 100)}%
          </span>
        )}
      </span>
    </motion.button>
  );
};

/**
 * Ref #17 — Magnetic Button (dual-layer parallax pull for button & inner content)
 */
interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
  shimmer?: boolean;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  strength = 6,
  shimmer = false,
  className = '',
  disabled,
  ...rest
}) => {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLButtonElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, SPRING_SNAPPY);
  const y = useSpring(rawY, SPRING_SNAPPY);
  const innerX = useTransform(x, (v) => v * 0.45);
  const innerY = useTransform(y, (v) => v * 0.45);

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || prefersReduced || e.pointerType === 'touch' || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    rawX.set(Math.max(-strength, Math.min(strength, dx * strength)));
    rawY.set(Math.max(-strength, Math.min(strength, dy * strength)));
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.button
      ref={ref}
      style={prefersReduced ? undefined : { x, y }}
      disabled={disabled}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      whileTap={disabled || prefersReduced ? undefined : { scale: 0.965 }}
      className={`relative overflow-hidden ${shimmer ? 'ink-shimmer' : ''} ${className}`}
      {...(rest as React.ComponentProps<typeof motion.button>)}
    >
      <motion.span
        style={prefersReduced ? undefined : { x: innerX, y: innerY }}
        className="relative z-10 inline-flex w-full items-center justify-center gap-1.5"
      >
        {children}
      </motion.span>
    </motion.button>
  );
};

/**
 * Ref #20 — Button of Progress
 * Multi-state morphing button: Idle -> Processing -> Success (emerald pop) -> Idle.
 */
interface ProgressActionButtonProps {
  onAction: () => Promise<void> | void;
  idleIcon: React.ReactNode;
  idleLabel: string;
  loadingLabel?: string;
  successLabel?: string;
  className?: string;
  disabled?: boolean;
  title?: string;
  magnetic?: boolean;
}

export const ProgressActionButton: React.FC<ProgressActionButtonProps> = ({
  onAction,
  idleIcon,
  idleLabel,
  loadingLabel = 'Working...',
  successLabel = 'Done',
  className = '',
  disabled = false,
  title,
  magnetic = false,
}) => {
  const [phase, setPhase] = useState<'idle' | 'loading' | 'success'>('idle');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleClick = async () => {
    if (disabled || phase === 'loading') return;
    setPhase('loading');
    try {
      await Promise.resolve(onAction());
      setPhase('success');
      if (timerRef.current) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => setPhase('idle'), 1700);
    } catch {
      setPhase('idle');
    }
  };

  const inner = (
    <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
      <AnimatePresence mode="wait" initial={false}>
        {phase === 'loading' ? (
          <motion.span
            key="loading"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1.5"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin text-ink-accent" />
            <span>{loadingLabel}</span>
          </motion.span>
        ) : phase === 'success' ? (
          <motion.span
            key="success"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SPRING_SQUASH}
            className="inline-flex items-center gap-1 text-ink-success"
          >
            <Check className="h-3.5 w-3.5" />
            <span>{successLabel}</span>
          </motion.span>
        ) : (
          <motion.span
            key="idle"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="inline-flex items-center gap-1.5"
          >
            {idleIcon}
            <span>{idleLabel}</span>
          </motion.span>
        )}
      </AnimatePresence>
      {phase === 'loading' && (
        <motion.span
          aria-hidden="true"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 0.94 }}
          transition={{ duration: 0.65, ease: 'easeOut' }}
          className="absolute inset-x-0 -bottom-1 h-0.5 origin-left rounded-full bg-ink-accent/80"
        />
      )}
    </span>
  );

  const sharedClass = `relative overflow-hidden ${className} ${
    phase === 'success' ? '!border-ink-success/50 !bg-ink-success/10' : ''
  }`;

  if (magnetic) {
    return (
      <MagneticButton
        type="button"
        title={title}
        data-progress-state={phase}
        disabled={disabled || phase === 'loading'}
        onClick={() => void handleClick()}
        className={sharedClass}
      >
        {inner}
      </MagneticButton>
    );
  }

  return (
    <motion.button
      type="button"
      title={title}
      data-progress-state={phase}
      disabled={disabled || phase === 'loading'}
      whileTap={{ scale: 0.97 }}
      onClick={() => void handleClick()}
      className={sharedClass}
    >
      {inner}
    </motion.button>
  );
};

/**
 * Ref #23 + #6 — Velocity Tilt Card with Pointer-Tracking Spotlight & Specular Glare
 */
interface VelocityTiltCardProps {
  children: React.ReactNode;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  className?: string;
}

export const VelocityTiltCard: React.FC<VelocityTiltCardProps> = ({
  children,
  onClick,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const lastPosRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const [spotlight, setSpotlight] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rx = useSpring(rawRx, { stiffness: 260, damping: 24, mass: 0.65 });
  const ry = useSpring(rawRy, { stiffness: 260, damping: 24, mass: 0.65 });

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!ref.current || e.pointerType === 'touch') return;
    const rect = ref.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;

    setSpotlight({
      x: Math.round(nx * 100),
      y: Math.round(ny * 100),
      active: true,
    });

    if (prefersReduced) return;

    const now = performance.now();
    let velocityFactor = 1;
    if (lastPosRef.current) {
      const dt = Math.max(8, now - lastPosRef.current.t);
      const speed = Math.hypot(e.clientX - lastPosRef.current.x, e.clientY - lastPosRef.current.y) / dt;
      velocityFactor = Math.min(1.45, 0.9 + speed * 0.45);
    }
    lastPosRef.current = { x: e.clientX, y: e.clientY, t: now };

    const tiltX = ((0.5 - ny) * 4.5) * velocityFactor;
    const tiltY = ((nx - 0.5) * 4.5) * velocityFactor;
    rawRx.set(Math.max(-5, Math.min(5, tiltX)));
    rawRy.set(Math.max(-5, Math.min(5, tiltY)));
  };

  const handleLeave = () => {
    lastPosRef.current = null;
    rawRx.set(0);
    rawRy.set(0);
    setSpotlight((s) => ({ ...s, active: false }));
  };

  return (
    <motion.article
      ref={ref}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={
        prefersReduced
          ? undefined
          : {
              rotateX: rx,
              rotateY: ry,
              transformPerspective: 1000,
              transformStyle: 'preserve-3d',
            }
      }
      className={`mclm-stagger-item relative overflow-hidden ${className}`}
    >
      {/* Pointer-tracking Spotlight Fill & Specular Glare (aceternity.com + Velocity Tilt) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: spotlight.active ? 1 : 0,
          background: `radial-gradient(320px circle at ${spotlight.x}% ${spotlight.y}%, rgba(99, 140, 255, 0.14), rgba(255, 255, 255, 0.04) 35%, transparent 72%)`,
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300"
        style={{
          opacity: spotlight.active ? 1 : 0,
          boxShadow: 'inset 0 0 0 1px rgba(124, 156, 255, 0.28)',
        }}
      />
      <div className="relative z-10 flex h-full flex-col justify-between">{children}</div>
    </motion.article>
  );
};

/**
 * Ref #22 — Search Expand
 * Rests as a compact glass icon pill; clicking or pressing `/` expands smoothly horizontally.
 * Pressing `Esc` collapses cleanly (and clears when already expanded).
 */
interface ExpandableSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  compactByDefault?: boolean;
}

export const ExpandableSearchInput: React.FC<ExpandableSearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  className = '',
  compactByDefault = true,
}) => {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const expanded = !compactByDefault || open || value.trim().length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        setOpen(true);
        requestAnimationFrame(() => inputRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleOpen = () => {
    setOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      if (value) onChange('');
      setOpen(false);
      inputRef.current?.blur();
    }
  };

  return (
    <motion.div
      animate={{ width: expanded ? 290 : compactByDefault ? 116 : 220 }}
      transition={SPRING_FLUID}
      data-search-expanded={expanded ? 'true' : 'false'}
      className={`relative max-w-full ${className}`}
    >
      {!expanded ? (
        <button
          type="button"
          onClick={handleOpen}
          aria-label={`Open ${ariaLabel}`}
          className="mclm-liquid-glass-interactive flex h-9 w-full items-center justify-between gap-2 rounded-xl px-3 text-xs text-ink-secondary"
        >
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <Search className="h-3.5 w-3.5 shrink-0 text-ink-accent" />
            <span>Search</span>
          </span>
          <kbd className="ink-kbd shrink-0">/</kbd>
        </button>
      ) : (
        <div className="relative flex h-9 items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-accent" />
          <input
            ref={inputRef}
            type="text"
            value={value}
            aria-label={ariaLabel}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              if (!value.trim()) setOpen(false);
            }}
            onKeyDown={handleKeyDown}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="mclm-input h-9 w-full rounded-xl py-1.5 pl-8 pr-14 text-xs"
          />
          <div className="absolute right-1.5 flex items-center gap-1">
            {value ? (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onChange('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="rounded-md p-1 text-ink-secondary hover:bg-white/10 hover:text-ink-primary"
              >
                <X className="h-3 w-3" />
              </button>
            ) : (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  inputRef.current?.blur();
                }}
                aria-label="Collapse search"
                className="ink-kbd hover:text-ink-primary"
                title="Press Esc to collapse"
              >
                Esc
              </button>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
};

/**
 * Ref #21 — Origin Aware Popover Menu
 * Computes transform-origin relative to the parent trigger wrapper coordinates so the menu
 * scales & fades smoothly directly out of its trigger button.
 */
interface OriginAwarePopoverProps {
  open: boolean;
  onClose: () => void;
  origin?: 'top right' | 'top left' | 'bottom right' | 'bottom left';
  triggerRef?: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  className?: string;
}

export const OriginAwarePopover: React.FC<OriginAwarePopoverProps> = ({
  open,
  onClose,
  origin = 'top right',
  triggerRef,
  children,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [computedOrigin, setComputedOrigin] = useState<string>(origin);

  useEffect(() => {
    if (!open) return;
    if (triggerRef?.current && ref.current) {
      const trig = triggerRef.current.getBoundingClientRect();
      const menu = ref.current.getBoundingClientRect();
      const ox = Math.max(0, Math.min(menu.width, trig.left + trig.width / 2 - menu.left));
      const oy = trig.bottom <= menu.top + 12 ? 0 : menu.height;
      setComputedOrigin(`${Math.round(ox)}px ${Math.round(oy)}px`);
    } else {
      setComputedOrigin(origin);
    }

    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        ref.current &&
        !ref.current.contains(target) &&
        !(triggerRef?.current && triggerRef.current.contains(target))
      ) {
        onClose();
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose, origin, triggerRef]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          role="menu"
          initial={{ opacity: 0, scale: 0.94, y: origin.includes('top') ? -6 : 6 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: origin.includes('top') ? -4 : 4 }}
          transition={{
            opacity: { duration: 0.12, ease: 'easeOut' },
            scale: SPRING_SNAPPY,
            y: SPRING_SNAPPY,
          }}
          style={{
            transformOrigin: computedOrigin,
            backgroundColor: 'var(--ink-popover-bg)',
            backdropFilter: 'blur(24px) saturate(160%)',
            WebkitBackdropFilter: 'blur(24px) saturate(160%)',
            boxShadow:
              'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
          }}
          className={`z-[80] ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * Ref #19 — Skeleton Handoff Grid (zero CLS, shimmering theme-adaptive placeholders)
 */
export const WorkspaceSkeletonGrid: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <motion.div
    key="workspace-skeleton"
    initial={{ opacity: 0, scale: 0.985 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.985 }}
    transition={{ duration: 0.2 }}
    className="space-y-5"
    aria-busy="true"
    aria-label="Loading workspace"
  >
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-border pb-3">
      <div className="flex gap-2">
        <div className="ink-skeleton h-9 w-40 rounded-xl" />
        <div className="ink-skeleton h-9 w-44 rounded-xl" />
      </div>
      <div className="ink-skeleton h-9 w-28 rounded-xl" />
    </div>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={`kpi-${i}`} className="mclm-card p-4 space-y-2.5">
          <div className="ink-skeleton h-3 w-20 rounded" />
          <div className="ink-skeleton h-7 w-14 rounded" />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="mclm-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="ink-skeleton h-5 w-16 rounded-md" />
            <div className="ink-skeleton h-5 w-24 rounded-full" />
          </div>
          <div className="ink-skeleton h-5 w-4/5 rounded" />
          <div className="ink-skeleton h-3.5 w-3/5 rounded" />
          <div className="pt-3 border-t border-ink-border flex items-center justify-between">
            <div className="ink-skeleton h-3 w-28 rounded" />
            <div className="ink-skeleton h-3 w-14 rounded" />
          </div>
        </div>
      ))}
    </div>
  </motion.div>
);

/**
 * Ref #3 — orbui.dev Ambient Reactive Orbs
 * Slow-drifting GPU radial gradient orbs shifting hue subtly per active workspace mode.
 */
export const AmbientInkOrbs: React.FC<{ mode?: AppMode; active?: boolean }> = ({
  mode = 'research',
  active = false,
}) => {
  const accentColors =
    mode === 'studio'
      ? { a: 'rgba(52, 211, 153, 0.14)', b: 'rgba(99, 140, 255, 0.14)' }
      : mode === 'library'
        ? { a: 'rgba(139, 92, 246, 0.15)', b: 'rgba(99, 140, 255, 0.12)' }
        : { a: 'rgba(99, 140, 255, 0.18)', b: 'rgba(52, 211, 153, 0.08)' };

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="ink-orb-a absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full blur-[110px] transition-opacity duration-700"
        style={{
          background: accentColors.a,
          opacity: active ? 1 : 0.72,
        }}
      />
      <div
        className="ink-orb-b absolute -bottom-32 -right-24 h-[480px] w-[480px] rounded-full blur-[120px] transition-opacity duration-700"
        style={{
          background: accentColors.b,
          opacity: active ? 0.95 : 0.65,
        }}
      />
      <div
        className="absolute left-1/2 top-1/3 h-[300px] w-[620px] -translate-x-1/2 rounded-full blur-[130px]"
        style={{
          background: 'rgba(99, 140, 255, 0.07)',
        }}
      />
    </div>
  );
};
