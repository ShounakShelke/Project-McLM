import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  Moon,
  Snowflake,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../../types';
import {
  HoldToConfirmButton,
  MagneticButton,
  OriginAwarePopover,
  SPRING_SNAPPY,
  ToggleSquashButton,
} from './MotionPrimitives';

/**
 * 0. Three-State Animated Theme Cycle Button (Exact v2.1 symbols):
 *    Light (Sun) -> Dark (Moon) -> Dark E-Ink Paper (rotating Snowflake winter icon)
 */
interface ThemeCycleButtonProps {
  theme: ThemeMode;
  onToggle: () => void;
  showLabel?: boolean;
  className?: string;
}

export const ThemeCycleButton: React.FC<ThemeCycleButtonProps> = ({
  theme,
  onToggle,
  showLabel = true,
  className = '',
}) => {
  const nextLabel =
    theme === 'light'
      ? 'Switch to Studio Dark Theme'
      : theme === 'dark'
        ? 'Switch to Dark E-Ink Paper Mode'
        : 'Switch to General Light Theme';

  return (
    <ToggleSquashButton
      onClick={onToggle}
      title={nextLabel}
      aria-label={`Theme: ${theme}. ${nextLabel}`}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-ink-border bg-ink-elevated text-ink-primary transition hover:border-ink-accent/60 hover:text-ink-accent ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {theme === 'light' ? (
          <motion.span
            key="theme-sun"
            initial={{ rotate: -65, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: 65, scale: 0.65, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="inline-flex items-center gap-1.5"
          >
            <Sun className="h-4 w-4 text-ink-accent" />
            {showLabel && <span className="hidden md:inline font-semibold">Light</span>}
          </motion.span>
        ) : theme === 'dark' ? (
          <motion.span
            key="theme-moon"
            initial={{ rotate: 45, scale: 0.65, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: -45, scale: 0.65, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="inline-flex items-center gap-1.5"
          >
            <Moon className="h-4 w-4 text-ink-accent" />
            {showLabel && <span className="hidden md:inline font-semibold">Dark</span>}
          </motion.span>
        ) : (
          <motion.span
            key="theme-eink"
            initial={{ rotate: -120, scale: 0.55, opacity: 0 }}
            animate={{ rotate: 0, scale: 1, opacity: 1 }}
            exit={{ rotate: 120, scale: 0.55, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            className="inline-flex items-center gap-1.5"
          >
            <motion.span
              animate={{ rotate: [0, 360] }}
              transition={{ duration: 16, repeat: Infinity, ease: 'linear' }}
              className="inline-flex"
            >
              <Snowflake className="h-4 w-4 text-ink-accent" />
            </motion.span>
            {showLabel && <span className="hidden md:inline font-semibold">E-Ink</span>}
          </motion.span>
        )}
      </AnimatePresence>
    </ToggleSquashButton>
  );
};

/**
 * 1. Confirm Delete Button + Liquid Glass Popup Modal with Hold-to-Confirm (800ms)
 */
interface ConfirmDeleteButtonProps {
  itemTitle: string;
  itemType?: string;
  description?: string;
  onConfirm: () => void | Promise<void>;
  iconOnly?: boolean;
  label?: string;
  title?: string;
  className?: string;
}

export const ConfirmDeleteButton: React.FC<ConfirmDeleteButtonProps> = ({
  itemTitle,
  itemType = 'item',
  description,
  onConfirm,
  iconOnly = false,
  label = 'Delete',
  title = 'Delete',
  className = '',
}) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <ToggleSquashButton
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={title}
        aria-label={title}
        className={className}
      >
        <Trash2 className="h-3.5 w-3.5" />
        {!iconOnly && <span>{label}</span>}
      </ToggleSquashButton>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpen(false);
                }}
                style={{ backgroundColor: 'var(--ink-scrim)' }}
                className="fixed inset-0 z-[90] flex items-center justify-center p-4 backdrop-blur-md"
                role="dialog"
                aria-modal="true"
                aria-label={`Confirm delete ${itemType}`}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.93, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 8 }}
                  transition={SPRING_SNAPPY}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    backgroundColor: 'var(--ink-popover-bg)',
                    boxShadow: 'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
                  }}
                  className="w-full max-w-md rounded-2xl border border-ink-border p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-ink-danger/40 bg-ink-danger/12 text-ink-danger">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-heading text-base font-bold text-ink-primary">
                          Delete {itemType}?
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-ink-secondary break-words">
                          {description || (
                            <>
                              You are about to permanently remove{' '}
                              <span className="font-semibold text-ink-primary">“{itemTitle}”</span>.
                              Press and hold for <code className="font-mono text-ink-primary">800ms</code> to confirm.
                            </>
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close modal"
                      className="rounded-lg p-1.5 text-ink-secondary hover:bg-white/[0.06] hover:text-ink-primary"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-ink-border">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="rounded-xl border border-ink-border bg-ink-base px-3.5 py-2 text-xs font-semibold text-ink-primary hover:border-ink-accent/60"
                    >
                      Cancel
                    </button>
                    <HoldToConfirmButton
                      holdMs={800}
                      label="Hold to Delete"
                      title="Press and hold for 800ms to delete"
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      onConfirm={async () => {
                        setOpen(false);
                        await onConfirm();
                      }}
                      className="rounded-xl border border-ink-danger/50 bg-ink-danger/15 px-4 py-2 text-xs font-bold text-ink-danger hover:bg-ink-danger/22"
                    />
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};

/**
 * 2. Single Unified Download Button -> Origin-Aware File-Type Menu -> Hold-to-Confirm (800ms)
 */
export interface DownloadOption {
  id: string;
  label: string;
  ext: string;
  description?: string;
  onDownload: () => void | Promise<void>;
}

interface DownloadMenuButtonProps {
  options: DownloadOption[];
  buttonLabel?: string;
  origin?: 'top right' | 'top left' | 'bottom right' | 'bottom left';
  className?: string;
  disabled?: boolean;
  magnetic?: boolean;
}

export const DownloadMenuButton: React.FC<DownloadMenuButtonProps> = ({
  options,
  buttonLabel = 'Download',
  origin = 'top right',
  className = '',
  disabled = false,
  magnetic = false,
}) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [doneLabel, setDoneLabel] = useState<string | null>(null);

  const selected = options.find((o) => o.id === selectedId) || null;

  const closeMenu = () => {
    setOpen(false);
    window.setTimeout(() => setSelectedId(null), 160);
  };

  const triggerBtn = (
    <>
      {doneLabel ? (
        <>
          <Check className="h-3.5 w-3.5 text-ink-success" />
          <span className="text-ink-success">{doneLabel}</span>
        </>
      ) : (
        <>
          <Download className="h-3.5 w-3.5" />
          <span>{buttonLabel}</span>
        </>
      )}
    </>
  );

  return (
    <div className="relative inline-block">
      {magnetic ? (
        <span ref={triggerRef as React.RefObject<HTMLSpanElement>} className="inline-block">
          <MagneticButton
            type="button"
            disabled={disabled}
            aria-expanded={open}
            aria-haspopup="menu"
            onClick={() => {
              if (open) closeMenu();
              else setOpen(true);
            }}
            className={className}
          >
            {triggerBtn}
          </MagneticButton>
        </span>
      ) : (
        <ToggleSquashButton
          ref={triggerRef as React.RefObject<HTMLButtonElement>}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="menu"
          onClick={() => {
            if (open) closeMenu();
            else setOpen(true);
          }}
          className={className}
        >
          {triggerBtn}
        </ToggleSquashButton>
      )}

      <OriginAwarePopover
        open={open}
        onClose={closeMenu}
        origin={origin}
        triggerRef={triggerRef}
        className={`absolute ${
          origin.includes('right') ? 'right-0' : 'left-0'
        } ${
          origin.includes('top') ? 'top-full mt-2' : 'bottom-full mb-2'
        } w-64 rounded-2xl border border-ink-border p-2`}
      >
        <AnimatePresence mode="wait" initial={false}>
          {!selected ? (
            <motion.div
              key="pick-format"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -6 }}
              transition={{ duration: 0.14 }}
              className="space-y-1"
            >
              <div className="px-2 py-1 flex items-center justify-between border-b border-ink-border mb-1">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">
                  Choose file type
                </span>
                <button
                  type="button"
                  onClick={closeMenu}
                  aria-label="Close download menu"
                  className="text-ink-secondary hover:text-ink-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              {options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitem"
                  onClick={() => setSelectedId(opt.id)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition hover:bg-ink-base"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-ink-primary">{opt.label}</div>
                    {opt.description && (
                      <div className="text-[10px] text-ink-secondary truncate">{opt.description}</div>
                    )}
                  </div>
                  <span className="shrink-0 rounded-md border border-ink-accent/35 bg-ink-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-accent">
                    {opt.ext}
                  </span>
                </button>
              ))}
            </motion.div>
          ) : (
            <motion.div
              key="confirm-download"
              initial={{ opacity: 0, x: 6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 6 }}
              transition={{ duration: 0.14 }}
              className="p-1.5 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-ink-secondary hover:text-ink-primary"
                >
                  <ArrowLeft className="h-3 w-3" /> Back
                </button>
                <span className="rounded border border-ink-accent/40 bg-ink-accent/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-accent">
                  {selected.ext}
                </span>
              </div>
              <div className="text-xs text-ink-secondary leading-snug">
                Ready to download <strong className="text-ink-primary">{selected.label}</strong>. Press and hold below.
              </div>
              <HoldToConfirmButton
                holdMs={800}
                label={`Hold to Download ${selected.ext}`}
                title="Press and hold for 800ms to start download"
                icon={<Download className="h-3.5 w-3.5" />}
                onConfirm={async () => {
                  const ext = selected.ext;
                  closeMenu();
                  await Promise.resolve(selected.onDownload());
                  setDoneLabel(`Saved ${ext}`);
                  window.setTimeout(() => setDoneLabel(null), 1800);
                }}
                className="w-full rounded-xl border border-ink-accent/50 bg-ink-accent/15 px-3 py-2 text-xs font-bold text-ink-accent hover:bg-ink-accent/22"
              />
            </motion.div>
          )}
        </AnimatePresence>
      </OriginAwarePopover>
    </div>
  );
};
