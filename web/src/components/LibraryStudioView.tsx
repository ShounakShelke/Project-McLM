import React, { useMemo } from 'react';
import { AlertTriangle, ArrowLeft, Download, FileText } from 'lucide-react';
import type { LibraryDocument, LibraryFolder } from '../types';
import { getLibraryFilePublicUrl } from '../storage/libraryStore';
import { useIsMobileWrapper } from '../utils/webviewCompat';
import { DocumentStudio } from './library/DocumentStudio';
import { MobileLibraryReader } from './library/MobileLibraryReader';

interface DocBoundaryProps {
  doc: LibraryDocument;
  onBack: (folderId: string | null) => void;
  children: React.ReactNode;
}

interface DocBoundaryState {
  error: Error | null;
}

class DocumentErrorBoundary extends React.Component<DocBoundaryProps, DocBoundaryState> {
  constructor(props: DocBoundaryProps) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error: Error): DocBoundaryState {
    return { error };
  }

  componentDidUpdate(prevProps: DocBoundaryProps) {
    if (prevProps.doc.id !== this.props.doc.id && this.state.error) {
      this.setState({ error: null });
    }
  }

  render() {
    if (this.state.error) {
      const { doc, onBack } = this.props;
      const originalUrl = doc.storagePath ? getLibraryFilePublicUrl(doc.storagePath) : null;
      return (
        <section
          aria-label="Document recovery"
          className="mx-auto max-w-2xl px-4 py-10"
        >
          <div className="mclm-card space-y-4 border-ink-danger/35 p-6 text-center">
            <AlertTriangle className="mx-auto h-9 w-9 text-ink-danger" />
            <div className="space-y-1">
              <h2 className="font-heading text-lg font-bold text-ink-primary">
                Unable to render this document
              </h2>
              <p className="text-xs text-ink-secondary">
                {doc.filename} could not be opened inline on this device. You can safely go back or download the original file.
              </p>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-ink-base p-2.5 text-left font-mono text-[11px] text-ink-secondary">
              {this.state.error.message}
            </pre>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onBack(doc.folderId)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-ink-border bg-ink-elevated px-4 py-2 text-xs font-semibold text-ink-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Folder
              </button>
              {originalUrl && (
                <a
                  href={originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={doc.filename}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-ink-accent px-4 py-2 text-xs font-semibold text-ink-accent-contrast"
                >
                  <Download className="h-3.5 w-3.5" /> Download Original
                </a>
              )}
            </div>
          </div>
        </section>
      );
    }
    return this.props.children;
  }
}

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
  const isMobileWrapper = useIsMobileWrapper();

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
    <DocumentErrorBoundary doc={activeDoc} onBack={onBackToHome}>
      {isMobileWrapper ? (
        <MobileLibraryReader
          doc={activeDoc}
          folders={folders}
          onBack={onBackToHome}
        />
      ) : (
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
      )}
    </DocumentErrorBoundary>
  );
};
