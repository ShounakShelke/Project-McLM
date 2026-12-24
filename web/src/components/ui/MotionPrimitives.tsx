import React, { useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Check, Loader2, Search, X } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

/**
 * 1. GSAP Stagger Grid Hook
 * Animates direct `.mclm-stagger-item` cards smoothly with ScrollTrigger-safe cleanup.
 */
export function useStaggerGrid(
  containerRef: React.RefObject<HTMLElement | null>,
  deps: React.DependencyList
): void {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const ctx = gsap.context(() => {
      const items = el.querySelectorAll('.mclm-stagger-item');
      if (items.length === 0) return;
      gsap.fromTo(
        items,
        { y: 12, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.34,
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
 * 2. Toggle Squash Button
 * Tactile spring squash deformation for theme, show/hide tracks, and view toggles.
 */
interface ToggleSquashButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
}

export const ToggleSquashButton: React.FC<ToggleSquashButtonProps> = ({
  children,
  className = '',
  onClick,
  ...rest
}) => (
  <motion.button
    type={rest.type || 'button'}
    whileTap={{ scaleX: 1.09, scaleY: 0.89 }}
    transition={{ type: 'spring', stiffness: 520, damping: 24 }}
    onClick={onClick}
    className={className}
    {...(rest as React.ComponentProps<typeof motion.button>)}
  >
    {children}
  </motion.button>
);

/**
 * 3. Hold-to-Confirm Destructive Action Button
 * Sweeps a subtle fill bar over `holdMs` (default 750ms). Releasing early cancels cleanly.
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
  holdMs = 750,
  iconOnly = false,
  title = 'Press and hold to delete',
  className = '',
  icon,
}) => {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);
  const doneRef = useRef(false);

  const stop = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  };

  useEffect(() => () => stop(), []);

  const begin = (e: React.PointerEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    doneRef.current = false;
    setHolding(true);
    startRef.current = performance.now();

    const tick = (now: number) => {
      const pct = Math.min(1, (now - startRef.current) / holdMs);
      setProgress(pct);
      if (pct >= 1) {
        doneRef.current = true;
        stop();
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

  return (
    <button
      type="button"
      title={title}
      aria-label={label}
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
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-accent/25 transition-none"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
        {icon}
        {!iconOnly && (
          <span className="whitespace-nowrap">
            {holding ? `${Math.round(progress * 100)}% · Hold` : label}
          </span>
        )}
        {iconOnly && holding && (
          <span className="font-mono text-[9px] font-bold text-accent">
            {Math.round(progress * 100)}%
          </span>
        )}
      </span>
    </button>
  );
};

/**
 * 4. Magnetic Button
 * Subtle cursor-following spring pull capped at ±4px.
 */
interface MagneticButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  strength?: number;
}

export const MagneticButton: React.FC<MagneticButtonProps> = ({
  children,
  strength = 4,
  className = '',
  disabled,
  ...rest
}) => {
  const ref = useRef<HTMLButtonElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const x = useSpring(rawX, { stiffness: 350, damping: 22 });
  const y = useSpring(rawY, { stiffness: 350, damping: 22 });

  const handleMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || !ref.current) return;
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
      style={{ x, y }}
      disabled={disabled}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      whileTap={disabled ? undefined : { scale: 0.97 }}
      className={className}
      {...(rest as React.ComponentProps<typeof motion.button>)}
    >
      {children}
    </motion.button>
  );
};

/**
 * 5. Button-to-Progress Action Button
 * Smoothly transitions between idle -> loading -> success (1.6s) -> idle.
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
      timerRef.current = window.setTimeout(() => setPhase('idle'), 1600);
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
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>{loadingLabel}</span>
          </motion.span>
        ) : phase === 'success' ? (
          <motion.span
            key="success"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            className="inline-flex items-center gap-1"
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
          animate={{ scaleX: 0.92 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="absolute inset-x-0 bottom-0 h-0.5 origin-left bg-current opacity-40"
        />
      )}
    </span>
  );

  const sharedClass = `relative overflow-hidden ${className} ${
    phase === 'success' ? 'ring-1 ring-positive/50' : ''
  }`;

  if (magnetic) {
    return (
      <MagneticButton
        type="button"
        title={title}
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
 * 6. Velocity Tilt Card
 * Ultra-subtle 3D card tilt capped at ±2.5deg, zero glare/glow, springs cleanly to 0 on leave.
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
  const ref = useRef<HTMLElement>(null);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const springCfg = { stiffness: 260, damping: 24, mass: 0.6 };
  const rx = useSpring(useTransform(rawY, [-0.5, 0.5], [2.4, -2.4]), springCfg);
  const ry = useSpring(useTransform(rawX, [-0.5, 0.5], [-2.4, 2.4]), springCfg);

  const handleMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!ref.current || e.pointerType === 'touch') return;
    const rect = ref.current.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    rawX.set(Math.max(-0.5, Math.min(0.5, nx)));
    rawY.set(Math.max(-0.5, Math.min(0.5, ny)));
  };

  const handleLeave = () => {
    rawX.set(0);
    rawY.set(0);
  };

  return (
    <motion.article
      ref={ref}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      style={{
        rotateX: rx,
        rotateY: ry,
        transformPerspective: 1000,
      }}
      className={`mclm-stagger-item ${className}`}
    >
      {children}
    </motion.article>
  );
};

/**
 * 7. Expandable Search Input
 * Smoothly expands from compact width on focus/query with `/` shortcut hint and clear button.
 */
interface ExpandableSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export const ExpandableSearchInput: React.FC<ExpandableSearchInputProps> = ({
  value,
  onChange,
  placeholder = 'Search...',
  ariaLabel = 'Search',
  className = '',
}) => {
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const expanded = focused || value.trim().length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <motion.div
      animate={{ width: expanded ? 288 : 176 }}
      transition={{ type: 'spring', stiffness: 360, damping: 30 }}
      className={`relative max-w-full ${className}`}
    >
      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" />
      <input
        ref={inputRef}
        type="text"
        value={value}
        aria-label={ariaLabel}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mclm-input w-full py-1.5 pl-8 pr-8 text-xs"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Clear search"
          className="absolute right-2 top-1.5 rounded p-0.5 text-muted hover:text-ink"
        >
          <X className="h-3 w-3" />
        </button>
      ) : (
        <span className="pointer-events-none absolute right-2 top-1.5 hidden sm:inline-flex h-4 w-4 items-center justify-center rounded border border-borderc bg-surface-alt font-mono text-[9px] text-muted">
          /
        </span>
      )}
    </motion.div>
  );
};

/**
 * 8. Origin-Aware Popover Menu
 */
interface OriginAwarePopoverProps {
  open: boolean;
  onClose: () => void;
  origin?: 'top right' | 'top left' | 'bottom right' | 'bottom left';
  children: React.ReactNode;
  className?: string;
}

export const OriginAwarePopover: React.FC<OriginAwarePopoverProps> = ({
  open,
  onClose,
  origin = 'top right',
  children,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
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
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          initial={{ opacity: 0, scale: 0.94, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: -3 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: origin }}
          className={`z-40 ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * 9. N × 3 Skeleton Handoff Grid
 * Clean architectural neutral pulse cards matching light/dark surface tokens.
 */
export const WorkspaceSkeletonGrid: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <motion.div
    key="workspace-skeleton"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2 }}
    className="space-y-5"
  >
    <div className="flex items-center justify-between border-b border-borderc pb-3">
      <div className="flex gap-2">
        <div className="h-8 w-36 rounded-lg bg-surface-alt animate-pulse" />
        <div className="h-8 w-40 rounded-lg bg-surface-alt animate-pulse" />
      </div>
      <div className="h-8 w-24 rounded-lg bg-surface-alt animate-pulse" />
    </div>
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="mclm-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="h-5 w-16 rounded bg-surface-alt animate-pulse" />
            <div className="h-5 w-24 rounded-full bg-surface-alt animate-pulse" />
          </div>
          <div className="h-5 w-4/5 rounded bg-surface-alt animate-pulse" />
          <div className="h-3.5 w-3/5 rounded bg-surface-alt animate-pulse" />
          <div className="pt-3 border-t border-borderc flex items-center justify-between">
            <div className="h-3 w-28 rounded bg-surface-alt animate-pulse" />
            <div className="h-3 w-14 rounded bg-surface-alt animate-pulse" />
          </div>
        </div>
      ))}
    </div>
  </motion.div>
);
