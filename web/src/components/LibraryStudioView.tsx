import React, { useMemo } from 'react';
import { ArrowLeft, ChevronRight, FileText, FolderTree } from 'lucide-react';
import type { LibraryDocument, LibraryFolder } from '../types';
import { AdobePdfReader } from './library/AdobePdfReader';
import { DocxStudio } from './library/DocxStudio';
import { MarkdownStudio } from './library/MarkdownStudio';

interface LibraryStudioViewProps {
  folders: LibraryFolder[];
  documents: LibraryDocument[];
  activeDocId: string | null;
  isOwner: boolean;
  onSelectDocument: (docId: string) => void;
  onBackToFolder: (folderId: string | null) => void;
  onOpenTree: () => void;
  onSaveContent: (docId: string, contentText: string, title?: string) => Promise<void>;
  onSavePdfToLibrary: (sourceDoc: LibraryDocument, pdfBlob: Blob, title: string) => Promise<void>;
  onMoveFolder: (docId: string, folderId: string | null) => Promise<void>;
  onDeleteDocument: (docId: string) => Promise<void>;
}

export const LibraryStudioView: React.FC<LibraryStudioViewProps> = ({
  folders,
  documents,
  activeDocId,
  isOwner,
  onSelectDocument,
  onBackToFolder,
  onOpenTree,
  onSaveContent,
  onSavePdfToLibrary,
  onMoveFolder,
  onDeleteDocument,
}) => {
  const activeDoc = useMemo(
    () =>
      (activeDocId ? documents.find((d) => d.id === activeDocId) : null) ||
      documents[0] ||
      null,
    [documents, activeDocId]
  );

  const activeFolder = useMemo(
    () => (activeDoc?.folderId ? folders.find((f) => f.id === activeDoc.folderId) || null : null),
    [activeDoc, folders]
  );

  const siblings = useMemo(() => {
    if (!activeDoc) return [];
    return documents.filter((d) => d.folderId === activeDoc.folderId);
  }, [documents, activeDoc]);

  if (!activeDoc) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="rounded-2xl border border-ink-border bg-ink-elevated p-10 space-y-3">
          <FileText className="mx-auto h-10 w-10 text-ink-accent" />
          <h2 className="font-heading text-xl font-bold text-ink-primary">No documents yet</h2>
          <p className="text-sm text-ink-secondary">
            Return to the Home Gallery to create or upload Markdown, DOCX, or PDF documents.
          </p>
          <button
            type="button"
            onClick={() => onBackToFolder(null)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ink-accent px-4 py-2 text-xs font-semibold text-ink-accent-contrast"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Home Gallery
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Library Document Studio"
      data-testid="library-studio-view"
      className="mx-auto flex w-full max-w-[1600px] flex-col gap-3 px-3 py-4 sm:px-6"
    >
      {/* Breadcrumb + Quick Sibling Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onBackToFolder(activeFolder?.id || null)}
            className="inline-flex items-center gap-1 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 font-medium text-ink-secondary hover:text-ink-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{activeFolder?.name || 'Home Gallery'}</span>
          </button>
          <ChevronRight className="h-3.5 w-3.5 text-ink-tertiary" />
          <span className="max-w-[240px] truncate font-heading font-bold text-ink-primary">
            {activeDoc.title}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenTree}
            className="inline-flex items-center gap-1.5 rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs font-semibold text-ink-secondary hover:border-ink-accent/45 hover:text-ink-primary"
          >
            <FolderTree className="h-3.5 w-3.5 text-ink-accent" />
            <span>Storage Tree</span>
          </button>

          {siblings.length > 1 && (
            <select
              aria-label="Switch document in folder"
              value={activeDoc.id}
              onChange={(e) => onSelectDocument(e.target.value)}
              className="max-w-[200px] rounded-lg border border-ink-border bg-ink-elevated px-2.5 py-1.5 text-xs font-medium text-ink-primary outline-none"
            >
              {siblings.map((s) => (
                <option key={s.id} value={s.id}>
                  [{s.fileType.toUpperCase()}] {s.title}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Unified Engine Switcher based on fileType */}
      {activeDoc.fileType === 'md' && (
        <MarkdownStudio
          doc={activeDoc}
          isOwner={isOwner}
          onSaveContent={onSaveContent}
          onSavePdfToLibrary={isOwner ? onSavePdfToLibrary : undefined}
        />
      )}

      {activeDoc.fileType === 'docx' && (
        <DocxStudio
          doc={activeDoc}
          isOwner={isOwner}
          onSaveContent={onSaveContent}
          onSavePdfToLibrary={isOwner ? onSavePdfToLibrary : undefined}
        />
      )}

      {activeDoc.fileType === 'pdf' && (
        <AdobePdfReader
          doc={activeDoc}
          folders={folders}
          isOwner={isOwner}
          onMoveFolder={isOwner ? onMoveFolder : undefined}
          onDelete={isOwner ? onDeleteDocument : undefined}
        />
      )}
    </section>
  );
};
