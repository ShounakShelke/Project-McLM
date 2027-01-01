import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  Folder,
  FolderInput,
  FolderOpen,
  FolderPlus,
  Home,
  MoreVertical,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  LibraryDocType,
  LibraryDocument,
  LibraryFolder,
  LibraryFolderCategory,
} from '../types';
import { getLibraryFilePublicUrl } from '../storage/libraryStore';
import { decodeUploadedDocument, formatBytes } from '../utils/documentDecoders';
import {
  downloadDocxFromText,
  downloadMarkdown,
  downloadPdfFromText,
} from '../utils/documentExporters';
import { renderMarkdownToHtml, stripHtmlToPlainText } from '../utils/markdownRenderer';
import { useBackDismiss } from '../utils/useBackNavigation';
import {
  getDocumentExtension,
  sanitizeDocumentHtml,
  useIsMobileWrapper,
} from '../utils/webviewCompat';
import {
  ExpandableSearchInput,
  HoldToConfirmButton,
  SPRING_SNAPPY,
  ToggleSquash,
  VelocityTiltCard,
} from './ui/MotionPrimitives';
import { AnimatedCounter, KineticText } from './ui/ObsidianPrimitives';

interface HomeGalleryViewProps {
  folders: LibraryFolder[];
  documents: LibraryDocument[];
  activeFolderId: string | null;
  isOwner: boolean;
  onSelectFolder: (folderId: string | null) => void;
  onOpenDocument: (docId: string) => void;
  onCreateFolder: (name: string, category: LibraryFolderCategory, parentId: string | null) => Promise<void>;
  onRenameFolder: (folderId: string, name: string, category: LibraryFolderCategory) => Promise<void>;
  onDeleteFolder: (folderId: string) => Promise<void>;
  onCreateDocument: (title: string, fileType: LibraryDocType, folderId: string | null) => Promise<void>;
  onUploadDocument: (decoded: {
    filename: string;
    title: string;
    fileType: LibraryDocType;
    contentText: string;
    summary: string;
    fileSizeBytes: number;
    sourceDataUrl?: string;
    folderId: string | null;
    category: LibraryFolderCategory;
  }) => Promise<void>;
  onMoveDocument: (docId: string, folderId: string | null) => Promise<void>;
  onDeleteDocument: (docId: string) => Promise<void>;
}

function badgeStyle(type: LibraryDocType): string {
  switch (type) {
    case 'pdf':
      return 'border-ink-accent/45 bg-ink-accent/12 text-ink-accent';
    case 'docx':
      return 'border-ink-border bg-ink-base text-ink-primary';
    default:
      return 'border-ink-success/40 bg-ink-success/10 text-ink-success';
  }
}

export const HomeGalleryView: React.FC<HomeGalleryViewProps> = ({
  folders,
  documents,
  activeFolderId,
  isOwner,
  onSelectFolder,
  onOpenDocument,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onCreateDocument,
  onUploadDocument,
  onMoveDocument,
  onDeleteDocument,
}) => {
  const isMobileWrapper = useIsMobileWrapper();
  // Mobile wrapper is strictly view-only for both Admin and Guest; editing requires desktop Admin.
  const canMutateLibrary = isOwner && !isMobileWrapper;

  const [query, setQuery] = useState('');
  const [foldersVisible, setFoldersVisible] = useState(true);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [expandedSubmenu, setExpandedSubmenu] = useState<'download' | 'move' | null>(null);
  const [previewDoc, setPreviewDoc] = useState<LibraryDocument | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [bulkMoveTarget, setBulkMoveTarget] = useState('');
  const [folderModal, setFolderModal] = useState<{
    mode: 'create' | 'rename';
    parentId: string | null;
    folderId?: string;
    name: string;
    category: LibraryFolderCategory;
  } | null>(null);
  const [docModal, setDocModal] = useState<{
    title: string;
    fileType: LibraryDocType;
  } | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ filename: string; done: boolean } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Mobile hardware/gesture Back dismisses modals & quick preview cleanly
  useBackDismiss(Boolean(previewDoc), () => setPreviewDoc(null), 'doc-preview');
  useBackDismiss(Boolean(folderModal), () => setFolderModal(null), 'folder-modal');
  useBackDismiss(Boolean(docModal), () => setDocModal(null), 'doc-modal');

  useEffect(() => {
    setSelectedIds(new Set());
    setOpenMenuId(null);
    setExpandedSubmenu(null);
  }, [activeFolderId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuId(null);
        setExpandedSubmenu(null);
        setPreviewDoc(null);
      }
    };
    const onClick = () => {
      setOpenMenuId(null);
      setExpandedSubmenu(null);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('click', onClick);
    };
  }, []);

  const activeFolder = useMemo(
    () => (activeFolderId ? folders.find((f) => f.id === activeFolderId) || null : null),
    [folders, activeFolderId]
  );

  const breadcrumbs = useMemo(() => {
    const chain: LibraryFolder[] = [];
    let cursor = activeFolder;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor.id)) {
      seen.add(cursor.id);
      chain.unshift(cursor);
      cursor = cursor.parentId ? folders.find((f) => f.id === cursor!.parentId) || null : null;
    }
    return chain;
  }, [activeFolder, folders]);

  const q = query.trim().toLowerCase();

  const visibleFolders = useMemo(() => {
    return folders.filter((f) => {
      if (q) {
        return f.name.toLowerCase().includes(q) || f.category.toLowerCase().includes(q);
      }
      return (f.parentId || null) === (activeFolderId || null);
    });
  }, [folders, activeFolderId, q]);

  // Only show Documents when inside a folder OR actively searching
  const showDocsSection = Boolean(activeFolderId || q);

  const visibleDocs = useMemo(() => {
    if (!showDocsSection) return [];
    return documents.filter((d) => {
      if (q) {
        return (
          d.title.toLowerCase().includes(q) ||
          d.filename.toLowerCase().includes(q) ||
          (d.summary || '').toLowerCase().includes(q) ||
          d.fileType.toLowerCase().includes(q)
        );
      }
      return d.folderId === activeFolderId;
    });
  }, [documents, activeFolderId, q, showDocsSection]);

  const pdfCount = documents.filter((d) => d.fileType === 'pdf').length;
  const editableCount = documents.filter((d) => d.fileType === 'md' || d.fileType === 'docx').length;

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canMutateLibrary) return;
    setUploadBusy(true);
    setUploadStatus({ filename: file.name, done: false });
    setUploadError(null);
    try {
      const decoded = await decodeUploadedDocument(file);
      await onUploadDocument({
        ...decoded,
        folderId: activeFolderId,
        category: activeFolder?.category || 'Research',
      });
      setUploadStatus({ filename: file.name, done: true });
      window.setTimeout(() => setUploadStatus(null), 2600);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload file.');
      setUploadStatus(null);
    } finally {
      setUploadBusy(false);
    }
  };

  const handleDownloadAs = async (doc: LibraryDocument, format: 'md' | 'docx' | 'pdf') => {
    const safeName = doc.title.replace(/[^a-zA-Z0-9._-]+/g, '_') || 'document';
    const isHtml = doc.fileType === 'docx';
    if (format === 'pdf') {
      downloadPdfFromText(doc.title, doc.contentText || '', `${safeName}.pdf`, { isHtml });
    } else if (format === 'docx') {
      await downloadDocxFromText(doc.title, doc.contentText || '', `${safeName}.docx`, { isHtml });
    } else {
      const mdText = isHtml ? stripHtmlToPlainText(doc.contentText || '') : doc.contentText || '';
      downloadMarkdown(mdText, `${safeName}.md`);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === visibleDocs.length && visibleDocs.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(visibleDocs.map((d) => d.id)));
    }
  };

  const handleBulkMove = async () => {
    if (!canMutateLibrary || selectedIds.size === 0) return;
    const target = bulkMoveTarget || null;
    for (const id of selectedIds) {
      await onMoveDocument(id, target);
    }
    setSelectedIds(new Set());
    setBulkMoveTarget('');
  };

  const handleBulkDelete = async () => {
    if (!canMutateLibrary || selectedIds.size === 0) return;
    for (const id of selectedIds) {
      await onDeleteDocument(id);
    }
    setSelectedIds(new Set());
  };

  const previewHtml = useMemo(() => {
    if (!previewDoc) return '';
    if (previewDoc.fileType === 'docx') {
      return sanitizeDocumentHtml(previewDoc.contentText || '<p>Empty document</p>');
    }
    return renderMarkdownToHtml(previewDoc.contentText || '').html;
  }, [previewDoc]);

  return (
    <section
      aria-label="Library Home"
      data-testid="library-home-view"
      className="mx-auto w-full max-w-[1440px] space-y-6 px-4 py-6 sm:px-6 lg:px-8"
    >
      {/* Clean Header — No "Document Suite &" and No "Local Cache Ready" */}
      <div className="mclm-card relative overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5 max-w-2xl">
            <KineticText
              text="Library"
              className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-ink-primary"
            />
            <p className="text-xs sm:text-sm text-ink-secondary">
              Select a folder to browse its documents. All folders and files sync directly with Supabase.
            </p>
            {isMobileWrapper && (
              <span
                data-testid="mobile-view-only-pill"
                className="inline-flex items-center gap-1.5 rounded-full border border-ink-border bg-ink-base/85 px-2.5 py-1 font-mono text-[10px] font-semibold text-ink-secondary"
              >
                View-only on mobile · Edit on desktop
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { label: 'Folders', value: folders.length },
              { label: 'Files', value: documents.length },
              { label: 'PDFs', value: pdfCount },
              { label: 'MD / DOCX', value: editableCount },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl border border-ink-border bg-ink-base/75 px-3 py-2 min-w-[82px]"
              >
                <div className="font-heading text-xl font-bold text-ink-primary tabular-nums">
                  <AnimatedCounter value={stat.value} />
                </div>
                <div className="font-mono text-[9.5px] uppercase tracking-wider text-ink-secondary">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Search + Icon-Only CRUD Toolbar (Category pills removed) */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <div className="flex items-center gap-2">
          <ExpandableSearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search folders & docs…"
          />

          {canMutateLibrary && (
            <div className="flex items-center gap-1 rounded-xl border border-ink-border bg-ink-elevated p-1">
              <button
                type="button"
                onClick={() =>
                  setFolderModal({
                    mode: 'create',
                    parentId: activeFolderId,
                    name: '',
                    category: activeFolder?.category || 'Research',
                  })
                }
                title={activeFolder ? 'New Subfolder' : 'New Folder'}
                aria-label={activeFolder ? 'New Subfolder' : 'New Folder'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary transition hover:bg-ink-base hover:text-ink-accent"
              >
                <FolderPlus className="h-4 w-4" />
              </button>

              {activeFolderId && (
                <>
                  <button
                    type="button"
                    onClick={() => setDocModal({ title: '', fileType: 'md' })}
                    title="New Document"
                    aria-label="New Document"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-ink-accent text-ink-accent-contrast transition hover:brightness-110"
                  >
                    <FilePlus2 className="h-4 w-4" />
                  </button>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".md,.markdown,.docx,.docm,.dotx,.dotm,.doc,.rtf,.txt,.pdf,.html,.htm,.csv,.json,.odt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-word.document.macroEnabled.12,application/msword,text/markdown,text/plain,text/html,application/json,text/csv"
                    className="hidden"
                    onChange={handleFilePicked}
                  />
                  <button
                    type="button"
                    disabled={uploadBusy}
                    onClick={() => fileInputRef.current?.click()}
                    title={uploadBusy ? 'Decoding…' : 'Upload File'}
                    aria-label="Upload File"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary transition hover:bg-ink-base hover:text-ink-accent disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {uploadStatus && (
        <div
          data-testid="upload-status-bar"
          className="mclm-card flex items-center justify-between gap-3 border-ink-accent/35 bg-ink-base/80 px-3.5 py-2 text-xs"
        >
          <div className="flex min-w-0 items-center gap-2">
            <span className="truncate font-mono text-[11px] font-medium text-ink-primary">
              {uploadStatus.done ? 'Uploaded:' : 'Uploading:'} {uploadStatus.filename}
            </span>
          </div>
          <div className="h-1.5 w-28 shrink-0 overflow-hidden rounded-full bg-ink-elevated">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                uploadStatus.done ? 'w-full bg-ink-success' : 'w-2/3 animate-pulse bg-ink-accent'
              }`}
            />
          </div>
        </div>
      )}

      {uploadError && (
        <div className="rounded-xl border border-ink-danger/35 bg-ink-danger/10 px-4 py-2 text-xs text-ink-danger">
          {uploadError}
        </div>
      )}

      {/* Breadcrumbs */}
      <nav aria-label="Folder breadcrumbs" className="flex flex-wrap items-center gap-1.5 text-xs">
        <button
          type="button"
          onClick={() => onSelectFolder(null)}
          className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition ${
            activeFolderId === null
              ? 'bg-ink-accent/12 text-ink-accent'
              : 'text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary'
          }`}
        >
          <Home className="h-3.5 w-3.5" />
          <span>Folders</span>
        </button>
        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={crumb.id}>
            <ChevronRight className="h-3.5 w-3.5 text-ink-tertiary" />
            <button
              type="button"
              onClick={() => onSelectFolder(crumb.id)}
              className={`rounded-lg px-2 py-1 font-medium transition ${
                idx === breadcrumbs.length - 1
                  ? 'bg-ink-accent/12 text-ink-accent'
                  : 'text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary'
              }`}
            >
              {crumb.name}
            </button>
          </React.Fragment>
        ))}
      </nav>

      {/* Folders Grid — Collapsible ToggleSquash */}
      {(visibleFolders.length > 0 || !activeFolderId) && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink-secondary">
              {activeFolder ? 'Subfolders' : 'Folders'} ({visibleFolders.length})
            </h2>
            <ToggleSquash
              checked={foldersVisible}
              onChange={() => setFoldersVisible((v) => !v)}
              label={foldersVisible ? 'Folders Visible' : 'Folders Hidden'}
            />
          </div>
          {!foldersVisible ? null : visibleFolders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ink-border bg-ink-elevated/50 px-5 py-10 text-center text-xs text-ink-secondary">
              No folders found in Supabase yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {visibleFolders.map((folder) => {
                const subCount = folders.filter((f) => f.parentId === folder.id).length;
                const docCount = documents.filter((d) => d.folderId === folder.id).length;
                const menuKey = `folder:${folder.id}`;
                const menuOpen = openMenuId === menuKey;

                return (
                  <VelocityTiltCard key={folder.id} allowOverflow={menuOpen} className="h-full">
                    <div className="mclm-card relative flex h-full flex-col justify-between p-4 transition hover:border-ink-accent/45">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectFolder(folder.id)}
                          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink-accent/30 bg-ink-accent/10 text-ink-accent"
                        >
                          <Folder className="h-5 w-5" />
                        </button>

                        <div className="relative" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            aria-label={`Options for ${folder.name}`}
                            aria-expanded={menuOpen}
                            onClick={() => {
                              setOpenMenuId(menuOpen ? null : menuKey);
                              setExpandedSubmenu(null);
                            }}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary transition hover:bg-ink-base hover:text-ink-primary"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>

                          <AnimatePresence>
                            {menuOpen && (
                              <motion.div
                                role="menu"
                                initial={{ opacity: 0, scale: 0.94, y: -4 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.94, y: -4 }}
                                transition={SPRING_SNAPPY}
                                style={{
                                  backgroundColor: 'var(--ink-popover-bg)',
                                  boxShadow: 'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
                                  transformOrigin: 'top right',
                                }}
                                className="absolute right-0 top-9 z-30 w-48 rounded-xl border border-ink-border p-1.5 backdrop-blur-xl space-y-0.5"
                              >
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    onSelectFolder(folder.id);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                                >
                                  <FolderOpen className="h-3.5 w-3.5 text-ink-accent" /> Open Folder
                                </button>
                                {canMutateLibrary && (
                                  <>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setFolderModal({
                                          mode: 'create',
                                          parentId: folder.id,
                                          name: '',
                                          category: folder.category,
                                        });
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                                    >
                                      <FolderPlus className="h-3.5 w-3.5 text-ink-secondary" /> New Subfolder
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setFolderModal({
                                          mode: 'rename',
                                          parentId: folder.parentId,
                                          folderId: folder.id,
                                          name: folder.name,
                                          category: folder.category,
                                        });
                                      }}
                                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                                    >
                                      <Edit3 className="h-3.5 w-3.5 text-ink-secondary" /> Rename
                                    </button>
                                    <div className="my-1 border-t border-ink-border" />
                                    <HoldToConfirmButton
                                      onConfirm={async () => {
                                        setOpenMenuId(null);
                                        await onDeleteFolder(folder.id);
                                      }}
                                      label="Hold to Delete"
                                      icon={<Trash2 className="h-3.5 w-3.5" />}
                                      className="w-full justify-start rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-danger hover:bg-ink-danger/10"
                                    />
                                  </>
                                )}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectFolder(folder.id)}
                        className="mt-3 flex flex-col items-start text-left"
                      >
                        <h3 className="font-heading text-base font-bold text-ink-primary hover:text-ink-accent transition-colors">
                          {folder.name}
                        </h3>
                        <p className="mt-1 font-mono text-[11px] text-ink-secondary">
                          {docCount} file{docCount === 1 ? '' : 's'}
                          {subCount > 0 ? ` · ${subCount} sub` : ''}
                        </p>
                      </button>
                    </div>
                  </VelocityTiltCard>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Documents Section — ONLY shown after entering a folder (or searching) */}
      {showDocsSection && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <h2 className="font-mono text-[11px] font-bold uppercase tracking-widest text-ink-secondary">
                Documents ({visibleDocs.length})
              </h2>
              {canMutateLibrary && visibleDocs.length > 0 && (
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="inline-flex items-center gap-1.5 rounded-full border border-ink-border bg-ink-elevated px-2.5 py-0.5 text-[11px] font-semibold text-ink-secondary hover:text-ink-primary"
                >
                  <span
                    className={`flex h-3.5 w-3.5 items-center justify-center rounded border ${
                      selectedIds.size === visibleDocs.length && visibleDocs.length > 0
                        ? 'border-ink-accent bg-ink-accent text-ink-accent-contrast'
                        : 'border-ink-border'
                    }`}
                  >
                    {selectedIds.size === visibleDocs.length && visibleDocs.length > 0 && (
                      <Check className="h-2.5 w-2.5" />
                    )}
                  </span>
                  {selectedIds.size === visibleDocs.length ? 'Clear All' : 'Select All'}
                </button>
              )}
            </div>
          </div>

          {/* Bulk Action Bar (mirrors Research section) */}
          {canMutateLibrary && selectedIds.size > 0 && (
            <div className="mclm-card flex flex-wrap items-center justify-between gap-2 border-ink-accent/40 bg-ink-accent/5 px-4 py-2.5">
              <span className="font-mono text-xs font-semibold text-ink-primary">
                {selectedIds.size} selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {canMutateLibrary && (
                  <>
                    <select
                      aria-label="Bulk move target folder"
                      value={bulkMoveTarget}
                      onChange={(e) => setBulkMoveTarget(e.target.value)}
                      className="rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1 text-xs text-ink-primary outline-none"
                    >
                      <option value="">Move to…</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!bulkMoveTarget}
                      onClick={handleBulkMove}
                      className="inline-flex items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1 text-xs font-semibold text-ink-primary hover:border-ink-accent/45 disabled:opacity-40"
                    >
                      <FolderInput className="h-3.5 w-3.5" /> Move
                    </button>
                    <HoldToConfirmButton
                      onConfirm={handleBulkDelete}
                      label="Hold to Delete Selected"
                      icon={<Trash2 className="h-3.5 w-3.5" />}
                      className="rounded-lg border border-ink-danger/35 bg-ink-danger/10 px-2.5 py-1 text-xs font-semibold text-ink-danger"
                    />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-ink-secondary hover:text-ink-primary"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {visibleDocs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ink-border bg-ink-elevated/50 px-5 py-10 text-center text-xs text-ink-secondary">
              No documents in this folder yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleDocs.map((doc) => {
                const parentFolder = folders.find((f) => f.id === doc.folderId);
                const menuKey = `doc:${doc.id}`;
                const menuOpen = openMenuId === menuKey;
                const isSelected = selectedIds.has(doc.id);

                return (
                  <div
                    key={doc.id}
                    className={`mclm-card relative flex flex-col justify-between p-4 transition ${
                      menuOpen ? 'z-20 ' : ''
                    }${
                      isSelected ? 'border-ink-accent ring-1 ring-ink-accent/40' : 'hover:border-ink-accent/45'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {canMutateLibrary && (
                          <button
                            type="button"
                            aria-label={`Select ${doc.title}`}
                            onClick={() => toggleSelect(doc.id)}
                            className={`flex h-5 w-5 items-center justify-center rounded border-2 transition ${
                              isSelected
                                ? 'border-ink-accent bg-ink-accent text-ink-accent-contrast'
                                : 'border-ink-border bg-ink-base hover:border-ink-accent/60'
                            }`}
                          >
                            {isSelected && <Check className="h-3 w-3" />}
                          </button>
                        )}
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider ${badgeStyle(
                            doc.fileType
                          )}`}
                        >
                          {(() => {
                            const ext = getDocumentExtension(doc.filename);
                            return ext === 'docm' || ext === 'dotm' ? ext : doc.fileType;
                          })()}
                        </span>
                      </div>

                      <div className="relative" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          aria-label={`Options for ${doc.title}`}
                          aria-expanded={menuOpen}
                          onClick={() => {
                            setOpenMenuId(menuOpen ? null : menuKey);
                            setExpandedSubmenu(null);
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-secondary transition hover:bg-ink-base hover:text-ink-primary"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>

                        <AnimatePresence>
                          {menuOpen && (
                            <motion.div
                              role="menu"
                              initial={{ opacity: 0, scale: 0.94, y: -4 }}
                              animate={{ opacity: 1, scale: 1, y: 0 }}
                              exit={{ opacity: 0, scale: 0.94, y: -4 }}
                              transition={SPRING_SNAPPY}
                              style={{
                                backgroundColor: 'var(--ink-popover-bg)',
                                boxShadow: 'inset 0 1px 0 var(--ink-border-specular), var(--ink-popover-shadow)',
                                transformOrigin: 'top right',
                              }}
                              className="absolute right-0 top-9 z-30 w-56 rounded-xl border border-ink-border p-1.5 backdrop-blur-xl space-y-0.5"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setPreviewDoc(doc);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                              >
                                <Eye className="h-3.5 w-3.5 text-ink-accent" /> Show Preview
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  onOpenDocument(doc.id);
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                              >
                                <ExternalLink className="h-3.5 w-3.5 text-ink-secondary" />
                                {canMutateLibrary && doc.fileType !== 'pdf' ? 'Open in Editor' : 'Open Reader'}
                              </button>
                              {canMutateLibrary && (
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuId(null);
                                    toggleSelect(doc.id);
                                  }}
                                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                                >
                                  <Check className="h-3.5 w-3.5 text-ink-secondary" />
                                  {isSelected ? 'Deselect' : 'Select'}
                                </button>
                              )}

                              {/* Download Format Picker */}
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSubmenu(expandedSubmenu === 'download' ? null : 'download')
                                }
                                className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                              >
                                <span className="inline-flex items-center gap-2">
                                  <Download className="h-3.5 w-3.5 text-ink-secondary" /> Download as…
                                </span>
                                <ChevronRight
                                  className={`h-3.5 w-3.5 transition-transform ${
                                    expandedSubmenu === 'download' ? 'rotate-90' : ''
                                  }`}
                                />
                              </button>
                              {expandedSubmenu === 'download' && (
                                <div className="ml-4 space-y-0.5 rounded-lg border border-ink-border bg-ink-base/70 p-1">
                                  {(['md', 'docx', 'pdf'] as const).map((fmt) => (
                                    <button
                                      key={fmt}
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        setExpandedSubmenu(null);
                                        void handleDownloadAs(doc, fmt);
                                      }}
                                      className="flex w-full items-center justify-between rounded px-2 py-1 text-[11px] font-medium text-ink-primary hover:bg-ink-elevated"
                                    >
                                      <span>Download .{fmt}</span>
                                      <span className="font-mono text-[9px] uppercase text-ink-accent">{fmt}</span>
                                    </button>
                                  ))}
                                </div>
                              )}

                              {/* Move to Folder (Owner only) */}
                              {canMutateLibrary && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedSubmenu(expandedSubmenu === 'move' ? null : 'move')
                                    }
                                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink-primary hover:bg-ink-base"
                                  >
                                    <span className="inline-flex items-center gap-2">
                                      <FolderInput className="h-3.5 w-3.5 text-ink-secondary" /> Move to Folder
                                    </span>
                                    <ChevronRight
                                      className={`h-3.5 w-3.5 transition-transform ${
                                        expandedSubmenu === 'move' ? 'rotate-90' : ''
                                      }`}
                                    />
                                  </button>
                                  {expandedSubmenu === 'move' && (
                                    <div className="ml-4 max-h-36 overflow-y-auto space-y-0.5 rounded-lg border border-ink-border bg-ink-base/70 p-1">
                                      {folders
                                        .filter((f) => f.id !== doc.folderId)
                                        .map((f) => (
                                          <button
                                            key={f.id}
                                            type="button"
                                            onClick={async () => {
                                              setOpenMenuId(null);
                                              setExpandedSubmenu(null);
                                              await onMoveDocument(doc.id, f.id);
                                            }}
                                            className="flex w-full items-center gap-1.5 rounded px-2 py-1 text-left text-[11px] text-ink-primary hover:bg-ink-elevated truncate"
                                          >
                                            <Folder className="h-3 w-3 shrink-0 text-ink-accent" />
                                            <span className="truncate">{f.name}</span>
                                          </button>
                                        ))}
                                    </div>
                                  )}

                                  <div className="my-1 border-t border-ink-border" />
                                  <HoldToConfirmButton
                                    onConfirm={async () => {
                                      setOpenMenuId(null);
                                      await onDeleteDocument(doc.id);
                                    }}
                                    label="Hold to Delete"
                                    icon={<Trash2 className="h-3.5 w-3.5" />}
                                    className="w-full justify-start rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-danger hover:bg-ink-danger/10"
                                  />
                                </>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenDocument(doc.id)}
                      className="mt-2.5 flex flex-1 flex-col items-start text-left"
                    >
                      <h3 className="font-heading text-sm sm:text-base font-bold text-ink-primary hover:text-ink-accent transition-colors line-clamp-2">
                        {doc.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-ink-secondary line-clamp-2">
                        {doc.summary || 'Click to open document.'}
                      </p>
                    </button>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-ink-border pt-2 font-mono text-[10px] text-ink-tertiary">
                      <span className="inline-flex items-center gap-1 truncate">
                        <FileText className="h-3 w-3 shrink-0" />
                        {parentFolder?.name || 'Root'}
                      </span>
                      <span>{formatBytes(doc.fileSizeBytes)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Show Preview Modal */}
      <AnimatePresence>
        {previewDoc && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setPreviewDoc(null)}
            style={{ backgroundColor: 'var(--ink-scrim)' }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
          >
            <motion.div
              role="dialog"
              aria-label={`Preview ${previewDoc.title}`}
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={SPRING_SNAPPY}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[88dvh] sm:max-h-[82vh] w-full max-w-3xl flex-col rounded-2xl border border-ink-border bg-ink-elevated shadow-2xl overflow-hidden"
            >
              <div className="flex items-center justify-between gap-2 border-b border-ink-border bg-ink-base/80 px-4 py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${badgeStyle(previewDoc.fileType)}`}>
                    {(() => {
                      const ext = getDocumentExtension(previewDoc.filename);
                      return ext === 'docm' || ext === 'dotm' ? ext : previewDoc.fileType;
                    })()}
                  </span>
                  <h3 className="truncate font-heading text-sm font-bold text-ink-primary">
                    {previewDoc.title}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  {!isMobileWrapper && previewDoc.fileType === 'pdf' && previewDoc.storagePath && (
                    <a
                      href={getLibraryFilePublicUrl(previewDoc.storagePath)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-ink-border bg-ink-elevated px-3 py-1.5 text-xs font-semibold text-ink-primary"
                    >
                      <Download className="h-3.5 w-3.5" /> Original PDF
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const id = previewDoc.id;
                      setPreviewDoc(null);
                      onOpenDocument(id);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-ink-accent px-3 py-1.5 text-xs font-semibold text-ink-accent-contrast"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    {canMutateLibrary && previewDoc.fileType !== 'pdf' ? 'Open in Editor' : 'Open Reader'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(null)}
                    aria-label="Close preview"
                    className="rounded-lg p-1.5 text-ink-secondary hover:bg-ink-elevated hover:text-ink-primary"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div className="flex-1 overflow-auto overscroll-contain p-4 sm:p-6 space-y-3">
                {previewDoc.fileType === 'pdf' && previewDoc.storagePath && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-ink-accent/30 bg-ink-accent/10 px-3 py-2 text-xs text-ink-primary">
                    <span>Extracted text preview — tap <strong>Open Reader</strong> for the built-in PDF reader.</span>
                    {!isMobileWrapper && (
                      <a
                        href={getLibraryFilePublicUrl(previewDoc.storagePath)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-accent"
                      >
                        <Download className="h-3 w-3" /> Original PDF
                      </a>
                    )}
                  </div>
                )}
                <div
                  className={previewDoc.fileType === 'docx' ? 'mclm-docx-sheet overflow-x-auto break-words rounded-xl bg-white p-4 sm:p-6 text-[#111827]' : 'mclm-md-prose overflow-x-auto break-words'}
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create / Rename Folder Modal */}
      {folderModal && canMutateLibrary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-ink-border bg-ink-elevated p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-ink-primary">
                {folderModal.mode === 'create'
                  ? folderModal.parentId
                    ? 'Create Subfolder'
                    : 'Create Folder'
                  : 'Rename Folder'}
              </h3>
              <button
                type="button"
                onClick={() => setFolderModal(null)}
                className="rounded-lg p-1 text-ink-secondary hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!folderModal.name.trim()) return;
                if (folderModal.mode === 'create') {
                  await onCreateFolder(folderModal.name.trim(), folderModal.category, folderModal.parentId);
                } else if (folderModal.folderId) {
                  await onRenameFolder(folderModal.folderId, folderModal.name.trim(), folderModal.category);
                }
                setFolderModal(null);
              }}
            >
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                  Folder Name
                </span>
                <input
                  type="text"
                  autoFocus
                  required
                  value={folderModal.name}
                  onChange={(e) => setFolderModal({ ...folderModal, name: e.target.value })}
                  placeholder="e.g. Literature Reviews"
                  className="w-full rounded-xl border border-ink-border bg-ink-base px-3 py-2 text-sm text-ink-primary outline-none focus:border-ink-accent"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFolderModal(null)}
                  className="rounded-xl border border-ink-border px-3.5 py-2 text-xs font-semibold text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-ink-accent px-4 py-2 text-xs font-semibold text-ink-accent-contrast"
                >
                  {folderModal.mode === 'create' ? 'Create' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Document Modal */}
      {docModal && canMutateLibrary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-ink-border bg-ink-elevated p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-ink-primary">
                Create New Document
              </h3>
              <button
                type="button"
                onClick={() => setDocModal(null)}
                className="rounded-lg p-1 text-ink-secondary hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!docModal.title.trim()) return;
                await onCreateDocument(docModal.title.trim(), docModal.fileType, activeFolderId);
                setDocModal(null);
              }}
            >
              <label className="block space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-secondary">
                  Document Title
                </span>
                <input
                  type="text"
                  autoFocus
                  required
                  value={docModal.title}
                  onChange={(e) => setDocModal({ ...docModal, title: e.target.value })}
                  placeholder="e.g. Architecture Notes"
                  className="w-full rounded-xl border border-ink-border bg-ink-base px-3 py-2 text-sm text-ink-primary outline-none focus:border-ink-accent"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { type: 'md', label: 'Markdown (.md)', desc: 'Split editor & A4 preview' },
                    { type: 'docx', label: 'Document (.docx)', desc: 'Rich WYSIWYG A4 editor' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => setDocModal({ ...docModal, fileType: opt.type })}
                    className={`rounded-xl border p-3 text-left transition ${
                      docModal.fileType === opt.type
                        ? 'border-ink-accent bg-ink-accent/12'
                        : 'border-ink-border bg-ink-base hover:border-ink-accent/40'
                    }`}
                  >
                    <div className="font-heading text-xs font-bold text-ink-primary">{opt.label}</div>
                    <div className="mt-0.5 text-[10px] text-ink-secondary">{opt.desc}</div>
                  </button>
                ))}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDocModal(null)}
                  className="rounded-xl border border-ink-border px-3.5 py-2 text-xs font-semibold text-ink-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-ink-accent px-4 py-2 text-xs font-semibold text-ink-accent-contrast"
                >
                  Create &amp; Open
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
