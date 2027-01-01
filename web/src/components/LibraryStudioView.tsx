import React, { useMemo } from 'react';
import { ArrowLeft, FileText } from 'lucide-react';
import type { LibraryDocument, LibraryFolder } from '../types';
import { DocumentStudio } from './library/DocumentStudio';

interface LibraryStudioViewProps {
  folders: LibraryFolder[];
  documents: LibraryDocument[];
  activeDocId: string | null;
  isOwner: boolean;
  onSelectDocument: (docId: string) => void;
  onBackToHome: (folderId: string | null) => void;
  onSaveContent: (docId: string, contentText: string, title?: string) => Promise<void>;
  onSavePdfToLibrary: (sourceDoc: LibraryDocument, pdfBlob: Blob, title: string) => Promise<void>;
}

export const LibraryStudioView: React.FC<LibraryStudioViewProps> = ({
  folders,
  documents,
  activeDocId,
  isOwner,
  onSelectDocument,
  onBackToHome,
  onSaveContent,
  onSavePdfToLibrary,
}) => {
  const activeDoc = useMemo(
    () => (activeDocId ? documents.find((d) => d.id === activeDocId) || null : null),
    [documents, activeDocId]
  );

  const siblings = useMemo(() => {
    if (!activeDoc) return [];
    return documents.filter((d) => d.folderId === activeDoc.folderId);
  }, [documents, activeDoc]);

  if (!activeDoc) {
    return (
      <section className="mx-auto max-w-4xl px-4 py-16 text-center">
        <div className="mclm-card p-10 space-y-3">
          <FileText className="mx-auto h-10 w-10 text-ink-accent" />
          <h2 className="font-heading text-xl font-bold text-ink-primary">No document selected</h2>
          <button
            type="button"
            onClick={() => onBackToHome(null)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-ink-accent px-4 py-2 text-xs font-semibold text-ink-accent-contrast"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Library
          </button>
        </div>
      </section>
    );
  }

  return (
    <DocumentStudio
      doc={activeDoc}
      folders={folders}
      siblings={siblings}
      isOwner={isOwner}
      onBack={onBackToHome}
      onSelectSibling={onSelectDocument}
      onSaveContent={onSaveContent}
      onSavePdfToLibrary={isOwner ? onSavePdfToLibrary : undefined}
    />
  );
};
