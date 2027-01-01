import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { BackupDrawer } from './components/BackupDrawer';
import { HomeGalleryView } from './components/HomeGalleryView';
import { LibraryStudioView } from './components/LibraryStudioView';
import { LoginPage } from './components/LoginPage';
import { Navbar } from './components/Navbar';
import { ResearchView } from './components/ResearchView';
import { StorageTreePopover } from './components/library/StorageTreePopover';
import { CommandPalette } from './components/ui/CommandPalette';
import {
  AmbientInkOrbs,
  SPRING_FLUID,
  WorkspaceSkeletonGrid,
} from './components/ui/MotionPrimitives';
import {
  getPreference,
  initAndLoadWorkspace,
  putPaper,
  putSurvey,
  putTrack,
  removePaper,
  removePapers,
  removeSurvey,
  removeSurveys,
  removeTrack,
  replaceWorkspaceData,
  setPreference,
  updatePapersBatch,
  updateSurveysBatch,
  upsertPapersBatch,
} from './storage/db';
import {
  deleteDocumentRecord,
  deleteFolderRecord,
  generateUuid,
  loadLibraryState,
  saveDocumentRecord,
  saveFolderRecord,
  uploadBinaryToLibraryBucket,
} from './storage/libraryStore';
import { supabase } from './storage/supabaseClient';
import type {
  AppMode,
  LibraryDocType,
  LibraryDocument,
  LibraryFolder,
  LibraryFolderCategory,
  Paper,
  SessionRole,
  Survey,
  ThemeMode,
  Track,
  WorkspaceData,
} from './types';
import { blobToDataUrl } from './utils/documentExporters';

const GUEST_SESSION_KEY = 'mclm_guest_session';

function readGuestFlag(): boolean {
  try {
    return window.sessionStorage.getItem(GUEST_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function parseRouteFromLocation(): { mode: AppMode; docId: string | null } {
  const path = (window.location.pathname || '/').toLowerCase();
  if (path.startsWith('/library/')) {
    const id = decodeURIComponent(window.location.pathname.slice('/library/'.length).split('/')[0]);
    return { mode: 'library', docId: id || null };
  }
  if (path === '/library') return { mode: 'library', docId: null };
  if (path.startsWith('/research')) return { mode: 'research', docId: null };
  return { mode: 'home', docId: null };
}

export const App: React.FC = () => {
  const initialRoute = parseRouteFromLocation();

  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [sessionRole, setSessionRole] = useState<SessionRole | null>(null);
  const [mode, setMode] = useState<AppMode>(() => {
    if (initialRoute.mode !== 'home') return initialRoute.mode;
    const saved = getPreference<string>('activeMode', 'home');
    return saved === 'library' || saved === 'research' ? saved : 'home';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = getPreference<string>('theme', 'dark');
    return saved === 'light' || saved === 'eink' ? saved : 'dark';
  });
  const [backupOpen, setBackupOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [treeOpen, setTreeOpen] = useState(false);
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [data, setData] = useState<WorkspaceData>({
    tracks: [],
    papers: [],
    surveys: [],
  });
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [libraryDocs, setLibraryDocs] = useState<LibraryDocument[]>([]);
  const [syncSource, setSyncSource] = useState<'supabase' | 'local'>('local');
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [activeDocId, setActiveDocId] = useState<string | null>(initialRoute.docId);

  const inFlightMutationsRef = useRef(0);
  const mutationVersionRef = useRef(0);

  const isOwner = sessionRole === 'shounak';

  // Push URL state cleanly
  const navigateTo = useCallback((nextMode: AppMode, nextDocId: string | null = null) => {
    setMode(nextMode);
    if (nextDocId !== undefined) setActiveDocId(nextDocId);
    setPreference('activeMode', nextMode);
    try {
      const target =
        nextMode === 'library'
          ? nextDocId
            ? `/library/${encodeURIComponent(nextDocId)}`
            : '/library'
          : nextMode === 'research'
            ? '/research'
            : '/';
      if (window.location.pathname !== target) {
        window.history.pushState({ mode: nextMode, docId: nextDocId }, '', target);
      }
    } catch {
      // Ignore pushState restrictions
    }
  }, []);

  useEffect(() => {
    const onPop = () => {
      const r = parseRouteFromLocation();
      setMode(r.mode);
      if (r.docId) setActiveDocId(r.docId);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Sync 3-way theme class (Carbon Dark / Paper Light / Dark E-Ink)
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'light', 'eink');
    if (theme === 'dark') root.classList.add('dark');
    else if (theme === 'light') root.classList.add('light');
    else root.classList.add('eink');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'dark' ? '#000000' : theme === 'eink' ? '#141413' : '#FFFFFF'
      );
    }
    setPreference('theme', theme);
  }, [theme]);

  // Semantic metadata for mobile & tooling
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-mclm-app', 'Project McLM');
    root.setAttribute('data-mclm-version', '3.1');
    root.setAttribute('data-mclm-theme', theme);
    root.setAttribute('data-mclm-mode', mode);
    if (sessionRole) root.setAttribute('data-mclm-role', sessionRole);

    (window as unknown as Record<string, unknown>).__MCLM_META__ = {
      app: 'Project McLM',
      version: '3.1',
      theme,
      mode,
      role: sessionRole,
      counts: {
        folders: folders.length,
        documents: libraryDocs.length,
        tracks: data.tracks.length,
        papers: data.papers.length,
        surveys: data.surveys.length,
      },
    };
  }, [theme, mode, sessionRole, folders.length, libraryDocs.length, data]);

  // Keyboard shortcuts: Cmd/Ctrl+K (Command Palette), Cmd/Ctrl+B (Storage Tree)
  useEffect(() => {
    if (!sessionRole) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setTreeOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sessionRole]);

  // Restore session (Supabase Auth owner OR Guest flag)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (!active) return;
        if (sessionData.session?.user) {
          setSessionRole('shounak');
        } else if (readGuestFlag()) {
          setSessionRole('guest');
        }
      } catch {
        if (active && readGuestFlag()) setSessionRole('guest');
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        try {
          window.sessionStorage.removeItem(GUEST_SESSION_KEY);
        } catch {
          // ignore
        }
        setSessionRole('shounak');
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loadWorkspace = useCallback(
    async (opts?: { silent?: boolean }) => {
      const requestVersion = mutationVersionRef.current;
      if (!opts?.silent) setLoading(true);
      setSyncing(true);
      setDbError(null);
      try {
        const [wsRes, libRes] = await Promise.allSettled([
          initAndLoadWorkspace(),
          loadLibraryState(isOwner),
        ]);

        if (opts?.silent && (inFlightMutationsRef.current > 0 || requestVersion !== mutationVersionRef.current)) {
          return;
        }

        if (wsRes.status === 'fulfilled') {
          setData(wsRes.value);
        } else {
          // Non-fatal so Library & Home Gallery still work seamlessly
          console.warn('Research workspace load skipped:', wsRes.reason);
        }

        if (libRes.status === 'fulfilled') {
          setFolders(libRes.value.folders);
          setLibraryDocs(libRes.value.documents);
          setSyncSource(libRes.value.source);
        }

        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        if (!opts?.silent) {
          setDbError(err instanceof Error ? err.message : 'Failed to sync with Supabase.');
        }
      } finally {
        if (!opts?.silent) setLoading(false);
        setSyncing(false);
      }
    },
    [isOwner]
  );

  useEffect(() => {
    if (!authReady || !sessionRole) return;
    loadWorkspace();
  }, [authReady, sessionRole, loadWorkspace]);

  const handleToggleTheme = () => {
    setTheme((t) => (t === 'dark' ? 'light' : t === 'light' ? 'eink' : 'dark'));
  };

  const handleEnterGuest = () => {
    try {
      window.sessionStorage.setItem(GUEST_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    setSessionRole('guest');
  };

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    try {
      window.sessionStorage.removeItem(GUEST_SESSION_KEY);
    } catch {
      // ignore
    }
    setSessionRole(null);
    setBackupOpen(false);
    setTreeOpen(false);
    setSelectedPaperId(null);
  };

  // --- Library Folder & Document CRUD (Owner Only) ---
  const handleCreateFolder = async (
    name: string,
    category: LibraryFolderCategory,
    parentId: string | null
  ) => {
    if (!isOwner) return;
    const now = new Date().toISOString();
    const folder: LibraryFolder = {
      id: generateUuid(),
      name,
      category,
      parentId,
      colorTag: '#E80020',
      createdAt: now,
      updatedAt: now,
    };
    const next = await saveFolderRecord(folder, folders);
    setFolders(next);
  };

  const handleRenameFolder = async (
    folderId: string,
    name: string,
    category: LibraryFolderCategory
  ) => {
    if (!isOwner) return;
    const existing = folders.find((f) => f.id === folderId);
    if (!existing) return;
    const updated: LibraryFolder = {
      ...existing,
      name,
      category,
      updatedAt: new Date().toISOString(),
    };
    const next = await saveFolderRecord(updated, folders);
    setFolders(next);
  };

  const handleDeleteFolder = async (folderId: string) => {
    if (!isOwner) return;
    const res = await deleteFolderRecord(folderId, folders, libraryDocs);
    setFolders(res.folders);
    setLibraryDocs(res.documents);
    if (activeFolderId === folderId) setActiveFolderId(null);
  };

  const handleCreateDocument = async (
    title: string,
    fileType: LibraryDocType,
    folderId: string | null
  ) => {
    if (!isOwner) return;
    const now = new Date().toISOString();
    const id = generateUuid();
    const folder = folders.find((f) => f.id === folderId);
    const ext = fileType === 'pdf' ? '.pdf' : fileType === 'docx' ? '.docx' : '.md';
    const contentText =
      fileType === 'docx'
        ? `<h1>${title}</h1><p>Start editing this rich document…</p>`
        : `# ${title}\n\nStart writing in Markdown…\n`;

    const doc: LibraryDocument = {
      id,
      folderId,
      trackId: 'track-1',
      filename: `${title.replace(/[^a-zA-Z0-9._-]+/g, '_')}${ext}`,
      title,
      fileType,
      category: folder?.category || 'Notes',
      contentText,
      fileSizeBytes: contentText.length,
      isPublic: true,
      tags: [],
      summary: fileType === 'docx' ? 'New editable DOCX document.' : 'New Markdown document.',
      createdAt: now,
      updatedAt: now,
    };

    const next = await saveDocumentRecord(doc, libraryDocs);
    setLibraryDocs(next);
    navigateTo('library', doc.id);
  };

  const handleUploadDocument = async (decoded: {
    filename: string;
    title: string;
    fileType: LibraryDocType;
    contentText: string;
    summary: string;
    fileSizeBytes: number;
    sourceDataUrl?: string;
    folderId: string | null;
    category: LibraryFolderCategory;
  }) => {
    if (!isOwner) return;
    const now = new Date().toISOString();
    const id = generateUuid();
    let storagePath: string | null = null;
    if (decoded.sourceDataUrl && (decoded.fileType === 'pdf' || decoded.fileType === 'docx')) {
      storagePath = await uploadBinaryToLibraryBucket(id, decoded.filename, decoded.sourceDataUrl);
    }

    const doc: LibraryDocument = {
      id,
      folderId: decoded.folderId,
      trackId: 'track-1',
      filename: decoded.filename,
      title: decoded.title,
      fileType: decoded.fileType,
      category: decoded.category,
      contentText: decoded.contentText,
      storagePath,
      sourceDataUrl: decoded.sourceDataUrl ?? null,
      fileSizeBytes: decoded.fileSizeBytes,
      isPublic: true,
      tags: [],
      summary: decoded.summary,
      createdAt: now,
      updatedAt: now,
    };

    const next = await saveDocumentRecord(doc, libraryDocs);
    setLibraryDocs(next);
    navigateTo('library', doc.id);
  };

  const handleSaveDocContent = useCallback(
    async (docId: string, contentText: string, title?: string) => {
      if (!isOwner) return;
      const existing = libraryDocs.find((d) => d.id === docId);
      if (!existing) return;
      const updated: LibraryDocument = {
        ...existing,
        title: title?.trim() || existing.title,
        contentText,
        fileSizeBytes: new Blob([contentText]).size,
        updatedAt: new Date().toISOString(),
      };
      const next = await saveDocumentRecord(updated, libraryDocs);
      setLibraryDocs(next);
    },
    [isOwner, libraryDocs]
  );

  const handleSavePdfToLibrary = async (
    sourceDoc: LibraryDocument,
    pdfBlob: Blob,
    title: string
  ) => {
    if (!isOwner) return;
    const now = new Date().toISOString();
    const id = generateUuid();
    const safeName = `${title.replace(/[^a-zA-Z0-9._-]+/g, '_')}.pdf`;
    const [storagePath, dataUrl] = await Promise.all([
      uploadBinaryToLibraryBucket(id, safeName, pdfBlob),
      blobToDataUrl(pdfBlob),
    ]);

    const pdfDoc: LibraryDocument = {
      id,
      folderId: sourceDoc.folderId,
      trackId: sourceDoc.trackId || 'track-1',
      filename: safeName,
      title: `${title} (PDF)`,
      fileType: 'pdf',
      category: sourceDoc.category,
      contentText: sourceDoc.contentText,
      storagePath,
      sourceDataUrl: dataUrl,
      fileSizeBytes: pdfBlob.size,
      isPublic: true,
      tags: ['Converted-PDF'],
      summary: `PDF generated from ${sourceDoc.title}.`,
      createdAt: now,
      updatedAt: now,
    };

    const next = await saveDocumentRecord(pdfDoc, libraryDocs);
    setLibraryDocs(next);
  };

  const handleMoveDocFolder = async (docId: string, folderId: string | null) => {
    if (!isOwner) return;
    const existing = libraryDocs.find((d) => d.id === docId);
    if (!existing) return;
    const targetFolder = folders.find((f) => f.id === folderId);
    const updated: LibraryDocument = {
      ...existing,
      folderId,
      category: targetFolder?.category || existing.category,
      updatedAt: new Date().toISOString(),
    };
    const next = await saveDocumentRecord(updated, libraryDocs);
    setLibraryDocs(next);
  };

  const handleDeleteDocument = async (docId: string) => {
    if (!isOwner) return;
    const next = await deleteDocumentRecord(docId, libraryDocs);
    setLibraryDocs(next);
    if (activeDocId === docId) {
      setActiveDocId(next[0]?.id || null);
    }
  };

  // --- Research Workspace Mutations (Preserved) ---
  const withMutationLock = useCallback(async <T,>(fn: () => Promise<T>): Promise<T> => {
    inFlightMutationsRef.current += 1;
    mutationVersionRef.current += 1;
    try {
      const result = await fn();
      mutationVersionRef.current += 1;
      setLastSyncedAt(new Date().toISOString());
      return result;
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
    }
  }, []);

  const handleSaveTrack = async (track: Track) => {
    if (!isOwner) return;
    await withMutationLock(() => putTrack(track));
    setData((prev) => {
      const exists = prev.tracks.some((t) => t.id === track.id);
      return {
        ...prev,
        tracks: exists
          ? prev.tracks.map((t) => (t.id === track.id ? track : t))
          : [...prev.tracks, track],
      };
    });
  };

  const handleDeleteTrack = async (id: string) => {
    if (!isOwner) return;
    await withMutationLock(() => removeTrack(id));
    setData((prev) => ({
      tracks: prev.tracks.filter((t) => t.id !== id),
      papers: prev.papers.filter((p) => p.trackId !== id),
      surveys: prev.surveys.filter((s) => s.trackId !== id),
    }));
  };

  const handleSavePaper = async (paper: Paper) => {
    if (!isOwner) return;
    await withMutationLock(() => putPaper(paper));
    setData((prev) => {
      const exists = prev.papers.some((p) => p.id === paper.id);
      return {
        ...prev,
        papers: exists
          ? prev.papers.map((p) => (p.id === paper.id ? paper : p))
          : [paper, ...prev.papers],
      };
    });
  };

  const handleDeletePaper = async (id: string) => {
    if (!isOwner) return;
    await withMutationLock(() => removePaper(id));
    setData((prev) => ({ ...prev, papers: prev.papers.filter((p) => p.id !== id) }));
    if (selectedPaperId === id) setSelectedPaperId(null);
  };

  const handleBulkUpdatePapers = async (ids: string[], patch: Partial<Pick<Paper, 'status' | 'trackId'>>) => {
    if (!isOwner || ids.length === 0) return;
    await withMutationLock(() => updatePapersBatch(ids, patch));
    const updatedAt = new Date().toISOString();
    const idSet = new Set(ids);
    setData((prev) => ({
      ...prev,
      papers: prev.papers.map((p) => (idSet.has(p.id) ? { ...p, ...patch, updatedAt } : p)),
    }));
  };

  const handleBulkDeletePapers = async (ids: string[]) => {
    if (!isOwner || ids.length === 0) return;
    await withMutationLock(() => removePapers(ids));
    const idSet = new Set(ids);
    setData((prev) => ({ ...prev, papers: prev.papers.filter((p) => !idSet.has(p.id)) }));
    if (selectedPaperId && idSet.has(selectedPaperId)) setSelectedPaperId(null);
  };

  const handleSaveSurvey = async (survey: Survey) => {
    if (!isOwner) return;
    await withMutationLock(() => putSurvey(survey));
    setData((prev) => {
      const exists = prev.surveys.some((s) => s.id === survey.id);
      return {
        ...prev,
        surveys: exists
          ? prev.surveys.map((s) => (s.id === survey.id ? survey : s))
          : [survey, ...prev.surveys],
      };
    });
  };

  const handleDeleteSurvey = async (id: string) => {
    if (!isOwner) return;
    await withMutationLock(() => removeSurvey(id));
    setData((prev) => ({ ...prev, surveys: prev.surveys.filter((s) => s.id !== id) }));
  };

  const handleBulkUpdateSurveys = async (ids: string[], patch: Partial<Pick<Survey, 'status' | 'trackId'>>) => {
    if (!isOwner || ids.length === 0) return;
    await withMutationLock(() => updateSurveysBatch(ids, patch));
    const updatedAt = new Date().toISOString();
    const idSet = new Set(ids);
    setData((prev) => ({
      ...prev,
      surveys: prev.surveys.map((s) => (idSet.has(s.id) ? { ...s, ...patch, updatedAt } : s)),
    }));
  };

  const handleBulkDeleteSurveys = async (ids: string[]) => {
    if (!isOwner || ids.length === 0) return;
    await withMutationLock(() => removeSurveys(ids));
    const idSet = new Set(ids);
    setData((prev) => ({ ...prev, surveys: prev.surveys.filter((s) => !idSet.has(s.id)) }));
  };

  const handleImportWorkspace = async (next: WorkspaceData) => {
    if (!isOwner) return;
    await withMutationLock(() => replaceWorkspaceData(next));
    setData(next);
    setSelectedPaperId(null);
  };

  const handleImportPapersBatch = async (papers: Paper[]) => {
    if (!isOwner || papers.length === 0) return;
    await withMutationLock(() => upsertPapersBatch(papers));
    await loadWorkspace({ silent: true });
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ink-void">
        <div className="text-center">
          <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-ink-accent border-t-transparent" />
          <p className="mt-3 font-mono text-xs text-ink-secondary">Checking session…</p>
        </div>
      </div>
    );
  }

  if (!sessionRole) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginPage
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onAuthenticate={(role) => {
            if (role === 'guest') handleEnterGuest();
            else setSessionRole('shounak');
          }}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative flex min-h-screen flex-col overflow-x-clip">
        <AmbientInkOrbs mode={mode} active={commandOpen || backupOpen || treeOpen} />

        <Navbar
          mode={mode}
          onModeChange={(nextMode) => navigateTo(nextMode, nextMode === 'library' ? activeDocId : null)}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          role={sessionRole}
          syncing={syncing}
          lastSyncedAt={lastSyncedAt}
          onSync={() => loadWorkspace({ silent: true })}
          onOpenBackup={() => setBackupOpen(true)}
          onOpenCommand={() => setCommandOpen(true)}
          onToggleTree={() => setTreeOpen((v) => !v)}
          treeOpen={treeOpen}
          onSignOut={handleSignOut}
        />

        {/* Floating Liquid Glass Storage Tree Popup */}
        <StorageTreePopover
          open={treeOpen}
          onClose={() => setTreeOpen(false)}
          folders={folders}
          documents={libraryDocs}
          activeDocId={activeDocId}
          activeFolderId={activeFolderId}
          isOwner={isOwner}
          onSelectFolder={(fId) => {
            setActiveFolderId(fId);
            navigateTo('home');
          }}
          onSelectDocument={(docId) => navigateTo('library', docId)}
          onQuickCreateSubfolder={
            isOwner
              ? (parentId) => handleCreateFolder('New Folder', 'Research', parentId)
              : undefined
          }
          onQuickCreateDoc={
            isOwner
              ? (folderId, fileType) => handleCreateDocument('Untitled Document', fileType, folderId)
              : undefined
          }
        />

        <main className="flex-1 pb-24 sm:pb-6">
          {dbError && (
            <div className="mx-auto max-w-5xl px-4 pt-4">
              <div className="rounded-xl border border-ink-danger/35 bg-ink-danger/10 px-4 py-3 text-xs text-ink-danger">
                {dbError}
              </div>
            </div>
          )}

          {loading ? (
            <div className="mx-auto max-w-6xl px-4 py-8">
              <WorkspaceSkeletonGrid count={6} />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={mode}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={SPRING_FLUID}
              >
                {mode === 'home' && (
                  <HomeGalleryView
                    folders={folders}
                    documents={libraryDocs}
                    activeFolderId={activeFolderId}
                    isOwner={isOwner}
                    syncSource={syncSource}
                    onSelectFolder={(id) => setActiveFolderId(id)}
                    onOpenDocument={(docId) => navigateTo('library', docId)}
                    onCreateFolder={handleCreateFolder}
                    onRenameFolder={handleRenameFolder}
                    onDeleteFolder={handleDeleteFolder}
                    onCreateDocument={handleCreateDocument}
                    onUploadDocument={handleUploadDocument}
                    onDeleteDocument={handleDeleteDocument}
                  />
                )}

                {mode === 'library' && (
                  <LibraryStudioView
                    folders={folders}
                    documents={libraryDocs}
                    activeDocId={activeDocId}
                    isOwner={isOwner}
                    onSelectDocument={(docId) => navigateTo('library', docId)}
                    onBackToFolder={(fId) => {
                      setActiveFolderId(fId);
                      navigateTo('home');
                    }}
                    onOpenTree={() => setTreeOpen(true)}
                    onSaveContent={handleSaveDocContent}
                    onSavePdfToLibrary={handleSavePdfToLibrary}
                    onMoveFolder={handleMoveDocFolder}
                    onDeleteDocument={handleDeleteDocument}
                  />
                )}

                {mode === 'research' && (
                  <ResearchView
                    tracks={data.tracks}
                    papers={data.papers}
                    surveys={data.surveys}
                    theme={theme}
                    readOnly={!isOwner}
                    selectedPaperId={selectedPaperId}
                    onSelectPaper={setSelectedPaperId}
                    onSaveTrack={handleSaveTrack}
                    onDeleteTrack={handleDeleteTrack}
                    onSavePaper={handleSavePaper}
                    onDeletePaper={handleDeletePaper}
                    onBulkUpdatePapers={handleBulkUpdatePapers}
                    onBulkDuplicatePapers={handleImportPapersBatch}
                    onBulkDeletePapers={handleBulkDeletePapers}
                    onSaveSurvey={handleSaveSurvey}
                    onDeleteSurvey={handleDeleteSurvey}
                    onBulkUpdateSurveys={handleBulkUpdateSurveys}
                    onBulkDeleteSurveys={handleBulkDeleteSurveys}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          isAdmin={isOwner}
          papers={data.papers}
          surveys={data.surveys}
          libraryDocs={libraryDocs}
          onNavigateMode={(m) => navigateTo(m)}
          onSelectPaper={(id) => {
            setSelectedPaperId(id);
            navigateTo('research');
          }}
          onOpenLibraryDoc={(doc) => navigateTo('library', doc.id)}
          onSync={() => loadWorkspace({ silent: true })}
          onOpenSettings={isOwner ? () => setBackupOpen(true) : undefined}
        />

        {isOwner && (
          <BackupDrawer
            open={backupOpen}
            onClose={() => setBackupOpen(false)}
            data={data}
            theme={theme}
            lastSyncedAt={lastSyncedAt}
            libraryCount={libraryDocs.length}
            draftCount={folders.length}
            onRestoreData={handleImportWorkspace}
          />
        )}
      </div>
    </MotionConfig>
  );
};

export default App;
