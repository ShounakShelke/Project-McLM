import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Command,
  FileText,
  FlaskConical,
  Library,
  RefreshCw,
  Search,
  Settings,
} from 'lucide-react';
import type { AppMode, LibraryDocument, Paper, Survey } from '../../types';
import { SPRING_SNAPPY } from './MotionPrimitives';

/**
 * Ref #5 — spell.sh Keyboard-First Command Palette (`⌘K` / `Ctrl+K`)
 * Instant fuzzy search across workspace modes, papers, surveys, library docs & actions.
 */
interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigateMode: (mode: AppMode) => void;
  onSelectPaper: (id: string) => void;
  onOpenLibraryDoc: (doc: LibraryDocument) => void;
  onSync: () => Promise<void> | void;
  onOpenSettings?: () => void;
  papers: Paper[];
  surveys: Survey[];
  libraryDocs: LibraryDocument[];
  isAdmin: boolean;
}

interface CommandItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  icon: React.ReactNode;
  shortcut?: string;
  onSelect: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  open,
  onClose,
  onNavigateMode,
  onSelectPaper,
  onOpenLibraryDoc,
  onSync,
  onOpenSettings,
  papers,
  surveys,
  libraryDocs,
  isAdmin,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: CommandItem[] = [
      {
        id: 'mode-research',
        group: 'Workspace',
        label: 'Go to Research',
        subtitle: `${papers.length} papers · ${surveys.length} surveys`,
        icon: <FlaskConical className="h-4 w-4 text-ink-accent" />,
        shortcut: '1',
        onSelect: () => onNavigateMode('research'),
      },
      {
        id: 'mode-library',
        group: 'Workspace',
        label: 'Go to Library',
        subtitle: `${libraryDocs.length} documents (MD, DOCX, PDF)`,
        icon: <Library className="h-4 w-4 text-ink-warning" />,
        shortcut: '2',
        onSelect: () => onNavigateMode('library'),
      },
      {
        id: 'action-sync',
        group: 'Actions',
        label: 'Sync with Supabase',
        subtitle: 'Refresh live tracks, papers & library',
        icon: <RefreshCw className="h-4 w-4 text-ink-accent" />,
        shortcut: 'S',
        onSelect: () => void onSync(),
      },
    ];

    if (isAdmin && onOpenSettings) {
      list.push({
        id: 'action-settings',
        group: 'Actions',
        label: 'Open 4B-Instruct',
        subtitle: 'Backup vault, SQLite export & repository info',
        icon: <Settings className="h-4 w-4 text-ink-secondary" />,
        shortcut: 'B',
        onSelect: onOpenSettings,
      });
    }

    papers.slice(0, 24).forEach((p) => {
      list.push({
        id: `paper-${p.id}`,
        group: 'Papers',
        label: `${p.code ? `${p.code} · ` : ''}${p.title || 'Untitled Paper'}`,
        subtitle: `${p.status}${p.targetVenue ? ` · ${p.targetVenue}` : ''}`,
        icon: <FlaskConical className="h-3.5 w-3.5 text-ink-secondary" />,
        onSelect: () => {
          onNavigateMode('research');
          onSelectPaper(p.id);
        },
      });
    });

    const matchingDocs = q
      ? libraryDocs.filter(
          (d) =>
            (d.title || '').toLowerCase().includes(q) ||
            (d.filename || '').toLowerCase().includes(q) ||
            (d.fileType || '').toLowerCase().includes(q) ||
            (d.summary || '').toLowerCase().includes(q) ||
            (d.contentText || '').toLowerCase().includes(q)
        )
      : libraryDocs.slice(0, 16);

    matchingDocs.forEach((d) => {
      list.push({
        id: `doc-${d.id}`,
        group: 'Library Docs',
        label: d.title || d.filename,
        subtitle: `${d.fileType.toUpperCase()} · ${d.filename}${d.summary ? ` · ${d.summary.slice(0, 60)}` : ''}`,
        icon: <FileText className="h-3.5 w-3.5 text-ink-accent" />,
        onSelect: () => onOpenLibraryDoc(d),
      });
    });

    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (item) =>
          item.id.startsWith('doc-') ||
          item.label.toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [
    query,
    papers,
    surveys.length,
    libraryDocs,
    isAdmin,
    onNavigateMode,
    onSelectPaper,
    onOpenLibraryDoc,
    onSync,
    onOpenSettings,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (items.length ? (idx + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) => (items.length ? (idx - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, activeIndex, onClose]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={onClose}
          style={{ backgroundColor: 'var(--ink-scrim)' }}
          className="fixed inset-0 z-[110] flex items-start justify-center px-4 pt-[12vh] backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Command Palette"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: 'var(--ink-popover-bg)',
              boxShadow: 'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
            }}
            className="ink-noise relative w-full max-w-xl overflow-hidden rounded-2xl border border-ink-border"
          >
            {/* Search Input */}
            <div className="flex items-center gap-3 border-b border-ink-border px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-ink-accent" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Type a command, paper code, or document..."
                aria-label="Command palette search"
                className="w-full bg-transparent text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none"
              />
              <kbd className="ink-kbd">Esc</kbd>
            </div>

            {/* Results */}
            <div className="max-h-[380px] overflow-y-auto p-2 space-y-1">
              {items.length === 0 ? (
                <div className="py-10 text-center text-xs text-ink-secondary">
                  No matching commands or records for “{query}”.
                </div>
              ) : (
                items.map((item, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        item.onSelect();
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                        active
                          ? 'bg-ink-accent/15 text-ink-primary ring-1 ring-ink-accent/35'
                          : 'text-ink-secondary hover:bg-ink-base'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-ink-border bg-ink-base">
                          {item.icon}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-ink-primary">
                            {item.label}
                          </div>
                          {item.subtitle && (
                            <div className="truncate text-[11px] text-ink-secondary">
                              {item.subtitle}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-ink-tertiary">
                          {item.group}
                        </span>
                        {item.shortcut ? (
                          <kbd className="ink-kbd">{item.shortcut}</kbd>
                        ) : (
                          <ArrowRight className={`h-3.5 w-3.5 ${active ? 'text-ink-accent' : 'text-ink-tertiary'}`} />
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer Hints */}
            <div className="flex items-center justify-between border-t border-ink-border bg-ink-base/80 px-4 py-2 font-mono text-[10px] text-ink-tertiary">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <kbd className="ink-kbd">↑</kbd>
                  <kbd className="ink-kbd">↓</kbd> navigate
                </span>
                <span className="inline-flex items-center gap-1">
                  <kbd className="ink-kbd">↵</kbd> select
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-ink-secondary">
                <Command className="h-3 w-3 text-ink-accent" /> McLM v3.1
              </span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
