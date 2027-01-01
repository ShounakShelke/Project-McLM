import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronRight,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  Search,
  X,
} from 'lucide-react';
import type { LibraryDocType, LibraryDocument, LibraryFolder } from '../../types';
import { SPRING_SNAPPY } from '../ui/MotionPrimitives';

interface StorageTreePopoverProps {
  open: boolean;
  onClose: () => void;
  folders: LibraryFolder[];
  documents: LibraryDocument[];
  activeDocId: string | null;
  activeFolderId: string | null;
  isOwner: boolean;
  onSelectFolder: (folderId: string | null) => void;
  onSelectDocument: (docId: string) => void;
  onQuickCreateSubfolder?: (parentId: string | null) => void;
  onQuickCreateDoc?: (folderId: string | null, fileType: LibraryDocType) => void;
}

function docBadgeClass(fileType: LibraryDocType): string {
  switch (fileType) {
    case 'pdf':
      return 'border-ink-accent/40 bg-ink-accent/12 text-ink-accent';
    case 'docx':
      return 'border-ink-accent-bright/35 bg-ink-base text-ink-primary';
    default:
      return 'border-ink-border bg-ink-base text-ink-secondary';
  }
}

export const StorageTreePopover: React.FC<StorageTreePopoverProps> = ({
  open,
  onClose,
  folders,
  documents,
  activeDocId,
  activeFolderId,
  isOwner,
  onSelectFolder,
  onSelectDocument,
  onQuickCreateSubfolder,
  onQuickCreateDoc,
}) => {
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(folders.map((f) => f.id)));
  const initializedRef = React.useRef(folders.length > 0);

  useEffect(() => {
    if (!initializedRef.current && folders.length > 0) {
      setExpanded(new Set(folders.map((f) => f.id)));
      initializedRef.current = true;
    }
  }, [folders]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const toggleExpand = (id: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const q = filter.trim().toLowerCase();

  const visibleFolders = useMemo(() => {
    if (!q) return folders;
    return folders.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        documents.some((d) => d.folderId === f.id && d.title.toLowerCase().includes(q))
    );
  }, [folders, documents, q]);

  const visibleDocs = useMemo(() => {
    if (!q) return documents;
    return documents.filter(
      (d) => d.title.toLowerCase().includes(q) || d.fileType.toLowerCase().includes(q)
    );
  }, [documents, q]);

  const rootFolders = visibleFolders.filter(
    (f) => !f.parentId || !visibleFolders.some((p) => p.id === f.parentId)
  );
  const unfiledDocs = visibleDocs.filter((d) => !d.folderId);

  const renderFolderNode = (folder: LibraryFolder, depth = 0): React.ReactNode => {
    const isOpen = q ? true : expanded.has(folder.id);
    const childrenFolders = visibleFolders.filter((f) => f.parentId === folder.id);
    const folderDocs = visibleDocs.filter((d) => d.folderId === folder.id);
    const isSelected = activeFolderId === folder.id;

    return (
      <div key={folder.id} className="select-none">
        <div
          className={`group flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs transition ${
            isSelected
              ? 'bg-ink-accent/12 text-ink-primary'
              : 'text-ink-primary hover:bg-ink-base/90'
          }`}
          style={{ paddingLeft: `${depth * 14 + 6}px` }}
        >
          <button
            type="button"
            onClick={() => toggleExpand(folder.id)}
            aria-label={isOpen ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
            className="rounded p-0.5 text-ink-secondary hover:text-ink-primary"
          >
            {isOpen ? (
              <ChevronDown className="h-3.5 w-3.5" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectFolder(folder.id);
              onClose();
            }}
            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
          >
            {isOpen ? (
              <FolderOpen className="h-3.5 w-3.5 shrink-0 text-ink-accent" />
            ) : (
              <Folder className="h-3.5 w-3.5 shrink-0 text-ink-accent" />
            )}
            <span className="truncate font-medium">{folder.name}</span>
          </button>

          {isOwner && (
            <div className="hidden group-hover:flex items-center gap-0.5">
              {onQuickCreateSubfolder && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickCreateSubfolder(folder.id);
                  }}
                  title="New subfolder"
                  className="rounded p-1 text-ink-secondary hover:bg-ink-elevated hover:text-ink-accent"
                >
                  <FolderPlus className="h-3 w-3" />
                </button>
              )}
              {onQuickCreateDoc && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickCreateDoc(folder.id, 'md');
                  }}
                  title="New document"
                  className="rounded p-1 text-ink-secondary hover:bg-ink-elevated hover:text-ink-accent"
                >
                  <FilePlus2 className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
        </div>

        {isOpen && (
          <div>
            {childrenFolders.map((cf) => renderFolderNode(cf, depth + 1))}
            {folderDocs.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => {
                  onSelectDocument(doc.id);
                  onClose();
                }}
                style={{ paddingLeft: `${(depth + 1) * 14 + 22}px` }}
                className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition ${
                  activeDocId === doc.id
                    ? 'bg-ink-accent/15 font-semibold text-ink-primary'
                    : 'text-ink-secondary hover:bg-ink-base/80 hover:text-ink-primary'
                }`}
              >
                <span
                  className={`inline-flex shrink-0 items-center rounded border px-1 py-0.2 font-mono text-[9px] font-bold uppercase ${docBadgeClass(
                    doc.fileType
                  )}`}
                >
                  {doc.fileType}
                </span>
                <span className="truncate">{doc.title}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Click-outside backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/25 backdrop-blur-[2px]"
          />

          {/* Floating Liquid Glass Tree Popup */}
          <motion.aside
            role="dialog"
            aria-label="Library Storage Tree"
            data-testid="storage-tree-popup"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={SPRING_SNAPPY}
            style={{
              backgroundColor: 'var(--ink-popover-bg)',
              boxShadow: 'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
              transformOrigin: 'top left',
            }}
            className="fixed left-3 right-3 sm:left-6 sm:right-auto top-[72px] z-50 flex max-h-[75vh] sm:w-[340px] flex-col rounded-2xl border border-ink-border backdrop-blur-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-ink-border px-3.5 py-3">
              <div>
                <h3 className="font-heading text-sm font-bold text-ink-primary">
                  Storage Tree
                </h3>
                <p className="font-mono text-[10px] text-ink-secondary">
                  {folders.length} folders · {documents.length} files
                </p>
              </div>
              <div className="flex items-center gap-1">
                {isOwner && onQuickCreateSubfolder && (
                  <button
                    type="button"
                    onClick={() => onQuickCreateSubfolder(null)}
                    title="New root folder"
                    className="rounded-lg p-1.5 text-ink-secondary hover:bg-ink-base hover:text-ink-accent"
                  >
                    <FolderPlus className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close storage tree"
                  className="rounded-lg p-1.5 text-ink-secondary hover:bg-ink-base hover:text-ink-primary"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Quick Filter */}
            <div className="border-b border-ink-border px-3 py-2">
              <div className="flex items-center gap-2 rounded-xl border border-ink-border bg-ink-base/80 px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-ink-secondary" />
                <input
                  type="text"
                  autoFocus
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Filter folders & files…"
                  className="w-full bg-transparent text-xs text-ink-primary outline-none placeholder:text-ink-tertiary"
                />
              </div>
            </div>

            {/* Tree Body */}
            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
              <button
                type="button"
                onClick={() => {
                  onSelectFolder(null);
                  onClose();
                }}
                className={`mb-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold transition ${
                  activeFolderId === null
                    ? 'bg-ink-accent/12 text-ink-accent'
                    : 'text-ink-secondary hover:bg-ink-base hover:text-ink-primary'
                }`}
              >
                <Folder className="h-3.5 w-3.5" />
                <span>All Folders (Home Gallery)</span>
              </button>

              {rootFolders.map((f) => renderFolderNode(f, 0))}

              {unfiledDocs.length > 0 && (
                <div className="mt-2 border-t border-ink-border pt-2">
                  <p className="px-2 pb-1 font-mono text-[9px] font-bold uppercase tracking-wider text-ink-tertiary">
                    Unfiled
                  </p>
                  {unfiledDocs.map((doc) => (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => {
                        onSelectDocument(doc.id);
                        onClose();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-ink-secondary hover:bg-ink-base hover:text-ink-primary"
                    >
                      <span
                        className={`inline-flex shrink-0 items-center rounded border px-1 font-mono text-[9px] font-bold uppercase ${docBadgeClass(
                          doc.fileType
                        )}`}
                      >
                        {doc.fileType}
                      </span>
                      <span className="truncate">{doc.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Footer shortcut hint */}
            <div className="flex items-center justify-between border-t border-ink-border bg-ink-base/40 px-3.5 py-2 font-mono text-[10px] text-ink-tertiary">
              <span>Toggle tree</span>
              <kbd className="ink-kbd">⌘B / Ctrl+B</kbd>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
