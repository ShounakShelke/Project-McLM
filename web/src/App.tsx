import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { BackupDrawer } from './components/BackupDrawer';
import { LibraryView } from './components/LibraryView';
import { LoginPage } from './components/LoginPage';
import { Navbar } from './components/Navbar';
import { OverleafStudioView } from './components/OverleafStudioView';
import { ResearchView } from './components/ResearchView';
import { CommandPalette } from './components/ui/CommandPalette';
import {
  AmbientInkOrbs,
  SPRING_FLUID,
  WorkspaceSkeletonGrid,
} from './components/ui/MotionPrimitives';
import {
  clearLegacyIndexedDbWorkspace,
  getPreference,
  initAndLoadWorkspace,
  listLibraryDocuments,
  listLiteratureDrafts,
  putLibraryDocument,
  putLiteratureDraft,
  putPaper,
  putSurvey,
  putTrack,
  readLegacyIndexedDbWorkspace,
  removeLibraryDocument,
  removeLiteratureDraft,
  removePaper,
  removePapers,
  removeSurvey,
  removeSurveys,
  removeTrack,
  replaceWorkspaceData,
  resetToStarterSeed,
  setPreference,
  updatePapersBatch,
  updateSurveysBatch,
  upsertPapersBatch,
} from './storage/db';
import { supabase } from './storage/supabaseClient';
import type {
  AppMode,
  LibraryDocument,
  LiteratureDraft,
  Paper,
  PaperStatus,
  SessionRole,
  Survey,
  SurveyStatus,
  ThemeMode,
  Track,
  WorkspaceData,
} from './types';
import {
  convertDecodedTextToLatex,
  convertDecodedTextToMarkdown,
} from './utils/documentDecoders';

const GUEST_SESSION_KEY = 'mclm_guest_session';

function readGuestFlag(): boolean {
  try {
    return window.sessionStorage.getItem(GUEST_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function summarizeText(content: string): string {
  const plain = content
    .replace(/\\documentclass[\s\S]*?\\begin\{document\}/g, '')
    .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?/g, ' ')
    .replace(/[#>*_`{}$|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.slice(0, 180) || 'Saved from LM-Studio.';
}

export const App: React.FC = () => {
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [sessionRole, setSessionRole] = useState<SessionRole | null>(null);
  const [mode, setMode] = useState<AppMode>(() => {
    const saved = getPreference<string>('activeMode', 'research');
    return saved === 'studio' || saved === 'library' ? saved : 'research';
  });
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = getPreference<string>('theme', 'dark');
    return saved === 'light' || saved === 'eink' ? saved : 'dark';
  });
  const [backupOpen, setBackupOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [legacyData, setLegacyData] = useState<WorkspaceData | null>(null);
  const [migratingLegacy, setMigratingLegacy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [studioOpenEditorToken, setStudioOpenEditorToken] = useState(0);

  const [data, setData] = useState<WorkspaceData>({
    tracks: [],
    papers: [],
    surveys: [],
  });
  const [drafts, setDrafts] = useState<LiteratureDraft[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [libraryDocs, setLibraryDocs] = useState<LibraryDocument[]>([]);

  const inFlightMutationsRef = useRef(0);
  const mutationVersionRef = useRef(0);

  // Sync 3-way theme class (Light / Dark / E-Ink) & browser theme-color
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'eink', 'ink-theme');
    if (theme === 'dark') root.classList.add('dark');
    else if (theme === 'eink') root.classList.add('eink');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        theme === 'dark' ? '#06070A' : theme === 'eink' ? '#141413' : '#FFFFFF'
      );
    }
  }, [theme]);

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : theme === 'dark' ? 'eink' : 'light';
    setTheme(next);
    setPreference('theme', next);
  };

  // Global Cmd+K / Ctrl+K command palette shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (sessionRole) setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sessionRole]);

  const refreshWorkspace = useCallback(async (silent = false) => {
    if (silent && inFlightMutationsRef.current > 0) return;
    const versionAtStart = mutationVersionRef.current;
    if (!silent) setLoading(true);
    setSyncing(true);
    setDbError(null);
    try {
      const [workspace, loadedDraftsRes, loadedDocsRes] = await Promise.all([
        initAndLoadWorkspace(),
        listLiteratureDrafts(),
        listLibraryDocuments(),
      ]);
      if (silent && versionAtStart !== mutationVersionRef.current) return;

      setData(workspace);

      const loadedDrafts = loadedDraftsRes.items;
      setDrafts(loadedDrafts);
      setActiveDraftId((cur) =>
        cur && loadedDrafts.some((d) => d.id === cur) ? cur : loadedDrafts[0]?.id || null
      );

      setLibraryDocs(loadedDocsRes.items);
      setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      setDbError(
        err instanceof Error ? err.message : 'Failed to load workspace data from Supabase.'
      );
    } finally {
      setSyncing(false);
      if (!silent) setLoading(false);
    }
  }, []);

  const handleManualSync = useCallback(async () => {
    if (!sessionRole) return;
    if (inFlightMutationsRef.current > 0) return;
    if (sessionRole === 'shounak') {
      await supabase.auth.getSession();
    }
    await refreshWorkspace(true);
  }, [sessionRole, refreshWorkspace]);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (!active) return;

        if (session?.user?.app_metadata?.role === 'admin') {
          setSessionRole('shounak');
        } else if (readGuestFlag()) {
          setSessionRole('guest');
        } else {
          setSessionRole(null);
        }
      } finally {
        if (active) setAuthReady(true);
      }
    })();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user?.app_metadata?.role === 'admin') {
        try {
          window.sessionStorage.removeItem(GUEST_SESSION_KEY);
        } catch {
          // Ignore
        }
        setSessionRole('shounak');
      } else if (event === 'SIGNED_OUT' && !readGuestFlag()) {
        setSessionRole(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (sessionRole) {
      void refreshWorkspace(false);
    }
  }, [sessionRole, refreshWorkspace]);

  useEffect(() => {
    if (!sessionRole) return;
    const handleSync = () => {
      if (document.visibilityState === 'visible') {
        void refreshWorkspace(true);
      }
    };
    window.addEventListener('focus', handleSync);
    document.addEventListener('visibilitychange', handleSync);
    return () => {
      window.removeEventListener('focus', handleSync);
      document.removeEventListener('visibilitychange', handleSync);
    };
  }, [sessionRole, refreshWorkspace]);

  useEffect(() => {
    if (sessionRole !== 'shounak') return;
    const intervalId = window.setInterval(() => {
      void handleManualSync();
    }, 60 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [sessionRole, handleManualSync]);

  useEffect(() => {
    if (sessionRole !== 'shounak') {
      setLegacyData(null);
      return;
    }
    let active = true;
    void readLegacyIndexedDbWorkspace().then((found) => {
      if (active && found) setLegacyData(found);
    });
    return () => {
      active = false;
    };
  }, [sessionRole]);

  const isAdmin = sessionRole === 'shounak';

  // Expose structured read-only metadata for mobile wrappers & scrapers (non-destructive)
  useEffect(() => {
    const win = window as Window & {
      __MCLM_META__?: {
        app: string;
        version: string;
        theme: ThemeMode;
        mode: AppMode;
        role: SessionRole | null;
        counts: { tracks: number; papers: number; surveys: number; library: number; drafts: number };
      };
    };
    win.__MCLM_META__ = {
      app: 'Project McLM',
      version: '3.0',
      theme,
      mode,
      role: sessionRole,
      counts: {
        tracks: data.tracks.length,
        papers: data.papers.length,
        surveys: data.surveys.length,
        library: libraryDocs.length,
        drafts: drafts.length,
      },
    };
  }, [theme, mode, sessionRole, data.tracks.length, data.papers.length, data.surveys.length, libraryDocs.length, drafts.length]);

  const handleAuthenticate = (role: SessionRole) => {
    try {
      if (role === 'guest') {
        window.sessionStorage.setItem(GUEST_SESSION_KEY, '1');
      } else {
        window.sessionStorage.removeItem(GUEST_SESSION_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
    setSessionRole(role);
    setBackupOpen(false);
    setCommandOpen(false);
  };

  const handleSignOut = async () => {
    try {
      window.sessionStorage.removeItem(GUEST_SESSION_KEY);
    } catch {
      // Ignore storage access errors
    }
    await supabase.auth.signOut();
    setBackupOpen(false);
    setCommandOpen(false);
    setSelectedPaperId(null);
    setSessionRole(null);
  };

  const handleModeChange = (next: AppMode) => {
    setMode(next);
    setPreference('activeMode', next);
  };

  const runMutation = async (fn: () => Promise<void>) => {
    setDbError(null);
    inFlightMutationsRef.current += 1;
    mutationVersionRef.current += 1;
    try {
      await fn();
      mutationVersionRef.current += 1;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setDbError(msg);
      throw err;
    } finally {
      inFlightMutationsRef.current = Math.max(0, inFlightMutationsRef.current - 1);
    }
  };

  const handleMigrateLegacyData = async () => {
    if (!isAdmin || !legacyData) return;
    setMigratingLegacy(true);
    try {
      await runMutation(async () => {
        await replaceWorkspaceData(legacyData);
        await clearLegacyIndexedDbWorkspace();
        setLegacyData(null);
        await refreshWorkspace(false);
      });
    } finally {
      setMigratingLegacy(false);
    }
  };

  const handleSaveTrack = async (track: Track) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      const saved = await putTrack(track);
      setData((prev) => {
        const exists = prev.tracks.some((t) => t.id === saved.id);
        const tracks = exists
          ? prev.tracks.map((t) => (t.id === saved.id ? saved : t))
          : [...prev.tracks, saved];
        tracks.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        return { ...prev, tracks };
      });
    });
  };

  const handleDeleteTrack = async (id: string) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await removeTrack(id);
      setData((prev) => ({
        ...prev,
        tracks: prev.tracks.filter((t) => t.id !== id),
      }));
    });
  };

  const handleSavePaper = async (paper: Paper): Promise<Paper> => {
    if (!isAdmin) return paper;
    let savedRow: Paper = paper;
    await runMutation(async () => {
      savedRow = await putPaper(paper);
      setData((prev) => {
        const exists = prev.papers.some((p) => p.id === savedRow.id);
        const papers = exists
          ? prev.papers.map((p) => (p.id === savedRow.id ? savedRow : p))
          : [...prev.papers, savedRow];
        return { ...prev, papers };
      });
    });
    return savedRow;
  };

  const handleDeletePaper = async (id: string) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await removePaper(id);
      setData((prev) => ({
        ...prev,
        papers: prev.papers.filter((p) => p.id !== id),
      }));
    });
  };

  const handleBulkUpdatePapers = async (
    ids: string[],
    patch: { trackId?: string; status?: PaperStatus }
  ) => {
    if (!isAdmin || ids.length === 0) return;
    await runMutation(async () => {
      const updated = await updatePapersBatch(ids, patch);
      const updatedMap = new Map(updated.map((p) => [p.id, p]));
      setData((prev) => ({
        ...prev,
        papers: prev.papers.map((p) => updatedMap.get(p.id) || p),
      }));
    });
  };

  const handleBulkDuplicatePapers = async (newPapers: Paper[]) => {
    if (!isAdmin || newPapers.length === 0) return;
    await runMutation(async () => {
      const saved = await upsertPapersBatch(newPapers);
      setData((prev) => ({
        ...prev,
        papers: [...saved, ...prev.papers],
      }));
    });
  };

  const handleBulkDeletePapers = async (ids: string[]) => {
    if (!isAdmin || ids.length === 0) return;
    const idSet = new Set(ids);
    await runMutation(async () => {
      await removePapers(ids);
      setData((prev) => ({
        ...prev,
        papers: prev.papers.filter((p) => !idSet.has(p.id)),
      }));
      if (selectedPaperId && idSet.has(selectedPaperId)) {
        setSelectedPaperId(null);
      }
    });
  };

  const handleSaveSurvey = async (survey: Survey) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      const saved = await putSurvey(survey);
      setData((prev) => {
        const exists = prev.surveys.some((s) => s.id === saved.id);
        const surveys = exists
          ? prev.surveys.map((s) => (s.id === saved.id ? saved : s))
          : [...prev.surveys, saved];
        return { ...prev, surveys };
      });
    });
  };

  const handleDeleteSurvey = async (id: string) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await removeSurvey(id);
      setData((prev) => ({
        ...prev,
        surveys: prev.surveys.filter((s) => s.id !== id),
      }));
    });
  };

  const handleBulkUpdateSurveys = async (
    ids: string[],
    patch: { trackId?: string; status?: SurveyStatus }
  ) => {
    if (!isAdmin || ids.length === 0) return;
    await runMutation(async () => {
      const updated = await updateSurveysBatch(ids, patch);
      const updatedMap = new Map(updated.map((s) => [s.id, s]));
      setData((prev) => ({
        ...prev,
        surveys: prev.surveys.map((s) => updatedMap.get(s.id) || s),
      }));
    });
  };

  const handleBulkDeleteSurveys = async (ids: string[]) => {
    if (!isAdmin || ids.length === 0) return;
    const idSet = new Set(ids);
    await runMutation(async () => {
      await removeSurveys(ids);
      setData((prev) => ({
        ...prev,
        surveys: prev.surveys.filter((s) => !idSet.has(s.id)),
      }));
    });
  };

  const handleRestoreData = async (next: WorkspaceData) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await replaceWorkspaceData(next);
      await refreshWorkspace(false);
      setSelectedPaperId(null);
    });
  };

  const handleResetSeed = async () => {
    if (!isAdmin) return;
    await runMutation(async () => {
      const starter = await resetToStarterSeed();
      setData(starter);
      setSelectedPaperId(null);
    });
  };

  const handleSaveLibraryDoc = async (doc: LibraryDocument) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      const saved = await putLibraryDocument(doc);
      setLibraryDocs((prev) => {
        const exists = prev.some((d) => d.id === saved.id);
        return exists ? prev.map((d) => (d.id === saved.id ? saved : d)) : [saved, ...prev];
      });
    });
  };

  const handleDeleteLibraryDoc = async (id: string) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await removeLibraryDocument(id);
      setLibraryDocs((prev) => prev.filter((d) => d.id !== id));
    });
  };

  const handleSaveDraft = async (draft: LiteratureDraft, syncToLibrary = true) => {
    if (!isAdmin) return;
    const libDocId = draft.libraryDocId || `lib-studio-${draft.id}`;
    const normalizedDraft: LiteratureDraft = { ...draft, libraryDocId: libDocId };

    await runMutation(async () => {
      const savedDraft = await putLiteratureDraft(normalizedDraft);
      const mergedDraft: LiteratureDraft = {
        ...normalizedDraft,
        ...savedDraft,
        libraryDocId: libDocId,
      };
      setDrafts((prev) => {
        const exists = prev.some((d) => d.id === mergedDraft.id);
        return exists
          ? prev.map((d) => (d.id === mergedDraft.id ? mergedDraft : d))
          : [mergedDraft, ...prev];
      });
      setActiveDraftId(mergedDraft.id);

      if (syncToLibrary) {
        const primaryFile =
          mergedDraft.files.find((f) => f.language !== 'bibtex') || mergedDraft.files[0];
        if (primaryFile) {
          const isLatex = (mergedDraft.formatLock || primaryFile.language) === 'latex';
          const existingLib = libraryDocs.find((d) => d.id === libDocId);
          const now = new Date().toISOString();
          const syncedDoc: LibraryDocument = {
            id: libDocId,
            trackId: mergedDraft.trackId || existingLib?.trackId || 'track-1',
            filename:
              existingLib?.filename || primaryFile.name || (isLatex ? 'main.tex' : 'document.md'),
            title: mergedDraft.title || existingLib?.title || 'Untitled Document',
            category: existingLib?.category || 'Studio Draft',
            format: isLatex ? 'latex' : 'markdown',
            editableFormat: isLatex ? 'latex' : 'markdown',
            content: primaryFile.content,
            tags: Array.from(
              new Set([
                ...(existingLib?.tags || []),
                'LM-Studio',
                isLatex ? 'LaTeX' : 'Markdown',
              ])
            ),
            summary: existingLib?.summary || summarizeText(primaryFile.content),
            createdAt: existingLib?.createdAt || mergedDraft.createdAt || now,
            updatedAt: now,
          };
          const savedLib = await putLibraryDocument(syncedDoc);
          setLibraryDocs((prev) => {
            const exists = prev.some((d) => d.id === savedLib.id);
            return exists
              ? prev.map((d) => (d.id === savedLib.id ? savedLib : d))
              : [savedLib, ...prev];
          });
        }
      }
    });
  };

  const handleDeleteDraft = async (id: string) => {
    if (!isAdmin) return;
    await removeLiteratureDraft(id);
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    if (activeDraftId === id) setActiveDraftId(null);
  };

  const handleOpenLibraryDocInStudio = (
    doc: LibraryDocument,
    preferredFormat?: 'markdown' | 'latex'
  ) => {
    const now = new Date().toISOString();
    const targetFormat: 'markdown' | 'latex' =
      doc.format === 'latex'
        ? 'latex'
        : doc.format === 'markdown'
          ? 'markdown'
          : preferredFormat || doc.editableFormat || 'markdown';

    const existing = drafts.find(
      (d) =>
        (d.libraryDocId === doc.id || d.id === `draft-from-${doc.id}`) &&
        (d.formatLock || (d.files[0]?.language === 'latex' ? 'latex' : 'markdown')) === targetFormat
    );
    if (existing) {
      setActiveDraftId(existing.id);
      setStudioOpenEditorToken((n) => n + 1);
      handleModeChange('studio');
      return;
    }

    const baseName = doc.filename.replace(/\.(md|tex|pdf|docx|txt)$/i, '');
    const isBinarySource = doc.format === 'pdf' || doc.format === 'docx';
    const editorContent = isBinarySource
      ? targetFormat === 'latex'
        ? convertDecodedTextToLatex(doc.title, doc.content)
        : convertDecodedTextToMarkdown(doc.title, doc.content)
      : doc.content;

    const targetFilename =
      doc.format === targetFormat
        ? doc.filename
        : `${baseName}.${targetFormat === 'latex' ? 'tex' : 'md'}`;

    const draftId = `draft-from-${doc.id}-${targetFormat}`;
    const files: LiteratureDraft['files'] = [
      {
        id: `${draftId}-file`,
        name: targetFilename,
        language: targetFormat,
        content: editorContent,
        updatedAt: now,
      },
      ...(targetFormat === 'latex'
        ? [
            {
              id: `${draftId}-bib`,
              name: 'references.bib',
              language: 'bibtex' as const,
              content: '',
              updatedAt: now,
            },
          ]
        : []),
    ];

    const newDraft: LiteratureDraft = {
      id: draftId,
      trackId: doc.trackId || 'track-1',
      libraryDocId: isBinarySource ? undefined : doc.id,
      title: doc.title,
      subtitle: targetFilename,
      author: 'Shounak Shelke',
      targetVenue: targetFormat === 'latex' ? 'IEEE / Springer / ACL' : 'Markdown Manuscript',
      formatLock: targetFormat,
      template: targetFormat === 'latex' ? 'ieee' : 'springer',
      paperIds: [],
      surveyIds: [],
      markdownContent: targetFormat === 'markdown' ? editorContent : '',
      latexContent: targetFormat === 'latex' ? editorContent : '',
      bibtexContent: '',
      files,
      layoutMode: targetFormat === 'latex' ? 'twocolumn' : 'onecolumn',
      status: 'Draft',
      tags: Array.from(new Set([...doc.tags, targetFormat === 'latex' ? 'LaTeX' : 'Markdown'])),
      createdAt: now,
      updatedAt: now,
    };

    setDrafts((prev) => [newDraft, ...prev.filter((d) => d.id !== draftId)]);
    setActiveDraftId(draftId);
    setStudioOpenEditorToken((n) => n + 1);
    if (isAdmin) void putLiteratureDraft(newDraft);
    handleModeChange('studio');
  };

  if (!authReady) {
    return (
      <MotionConfig reducedMotion="user">
        <div className="min-h-screen flex items-center justify-center p-6 bg-ink-void">
          <div className="mclm-liquid-glass rounded-2xl border border-ink-border px-6 py-4 font-mono text-xs text-ink-secondary">
            Initializing Project McLM v3.0...
          </div>
        </div>
      </MotionConfig>
    );
  }

  if (!sessionRole) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginPage
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onAuthenticate={handleAuthenticate}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="relative min-h-screen flex flex-col"
        data-mclm-app="Project McLM"
        data-mclm-version="3.0"
        data-mclm-theme={theme}
        data-mclm-mode={mode}
        data-mclm-role={sessionRole}
      >
        <AmbientInkOrbs mode={mode} active={syncing} />

        <Navbar
          mode={mode}
          onModeChange={handleModeChange}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          role={sessionRole}
          syncing={syncing}
          lastSyncedAt={lastSyncedAt}
          onSync={() => handleManualSync()}
          onOpenBackup={() => {
            if (isAdmin) setBackupOpen(true);
          }}
          onOpenCommand={() => setCommandOpen(true)}
          onSignOut={handleSignOut}
        />

        <main className="mx-auto w-full max-w-none flex-1 px-3 py-4 pb-[calc(6.25rem+env(safe-area-inset-bottom))] sm:px-5 lg:px-6 sm:py-5 sm:pb-8 space-y-4">
          {isAdmin && legacyData && (
            <div className="mclm-card border-ink-accent/40 bg-ink-accent/10 px-4 py-3 text-xs text-ink-primary flex flex-wrap items-center justify-between gap-3">
              <span>
                Found unsynced local data from your earlier browser session ({legacyData.papers.length}{' '}
                papers, {legacyData.surveys.length} surveys). Push it to Supabase so it persists
                across all browsers and Guest view?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={migratingLegacy}
                  onClick={() => void handleMigrateLegacyData()}
                  className="ink-btn-primary rounded-lg px-3 py-1.5 font-bold disabled:opacity-50"
                >
                  {migratingLegacy ? 'Syncing...' : 'Sync to Supabase Now'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await clearLegacyIndexedDbWorkspace();
                    setLegacyData(null);
                  }}
                  className="rounded-lg border border-white/10 bg-ink-elevated px-2.5 py-1.5 text-ink-secondary hover:text-ink-primary"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {dbError && (
            <div className="mclm-card border-ink-danger/45 bg-ink-danger/10 px-4 py-3 text-xs text-ink-primary flex items-center justify-between gap-3">
              <span>Supabase Error: {dbError}</span>
              <button
                type="button"
                onClick={() => void refreshWorkspace(false)}
                className="rounded-lg border border-white/10 bg-ink-elevated px-2.5 py-1 font-semibold text-ink-primary hover:border-ink-accent/60"
              >
                Retry
              </button>
            </div>
          )}

          <AnimatePresence mode="wait">
            {loading ? (
              <WorkspaceSkeletonGrid key="loading-skeleton" count={6} />
            ) : mode === 'research' ? (
              <motion.div
                key="mode-research"
                initial={{ opacity: 0, y: 8, scale: 0.992 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={SPRING_FLUID}
              >
                <ResearchView
                  tracks={data.tracks}
                  papers={data.papers}
                  surveys={data.surveys}
                  theme={theme}
                  readOnly={!isAdmin}
                  selectedPaperId={selectedPaperId}
                  onSelectPaper={setSelectedPaperId}
                  onSaveTrack={handleSaveTrack}
                  onDeleteTrack={handleDeleteTrack}
                  onSavePaper={handleSavePaper}
                  onDeletePaper={handleDeletePaper}
                  onBulkUpdatePapers={handleBulkUpdatePapers}
                  onBulkDuplicatePapers={handleBulkDuplicatePapers}
                  onBulkDeletePapers={handleBulkDeletePapers}
                  onSaveSurvey={handleSaveSurvey}
                  onDeleteSurvey={handleDeleteSurvey}
                  onBulkUpdateSurveys={handleBulkUpdateSurveys}
                  onBulkDeleteSurveys={handleBulkDeleteSurveys}
                />
              </motion.div>
            ) : mode === 'studio' ? (
              <motion.div
                key="mode-studio"
                initial={{ opacity: 0, y: 8, scale: 0.992 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={SPRING_FLUID}
              >
                <OverleafStudioView
                  drafts={drafts}
                  libraryDocs={libraryDocs}
                  activeDraftId={activeDraftId}
                  openEditorToken={studioOpenEditorToken}
                  readOnly={!isAdmin}
                  onSelectDraft={setActiveDraftId}
                  onSaveDraft={handleSaveDraft}
                  onDeleteDraft={handleDeleteDraft}
                  onOpenLibraryDoc={handleOpenLibraryDocInStudio}
                  onSaveLibraryDoc={handleSaveLibraryDoc}
                />
              </motion.div>
            ) : (
              <motion.div
                key="mode-library"
                initial={{ opacity: 0, y: 8, scale: 0.992 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4 }}
                transition={SPRING_FLUID}
              >
                <LibraryView
                  documents={libraryDocs}
                  readOnly={!isAdmin}
                  onSaveDocument={handleSaveLibraryDoc}
                  onDeleteDocument={handleDeleteLibraryDoc}
                  onOpenInStudio={handleOpenLibraryDocInStudio}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        <CommandPalette
          open={commandOpen}
          onClose={() => setCommandOpen(false)}
          onNavigateMode={handleModeChange}
          onSelectPaper={(id) => {
            setSelectedPaperId(id);
            handleModeChange('research');
          }}
          onOpenLibraryDoc={(doc) => handleOpenLibraryDocInStudio(doc)}
          onSync={handleManualSync}
          onOpenSettings={isAdmin ? () => setBackupOpen(true) : undefined}
          papers={data.papers}
          surveys={data.surveys}
          libraryDocs={libraryDocs}
          isAdmin={isAdmin}
        />

        {isAdmin && (
          <BackupDrawer
            open={backupOpen}
            onClose={() => setBackupOpen(false)}
            data={data}
            libraryCount={libraryDocs.length}
            draftCount={drafts.length}
            theme={theme}
            lastSyncedAt={lastSyncedAt}
            onRestoreData={handleRestoreData}
            onResetSeed={handleResetSeed}
          />
        )}
      </div>
    </MotionConfig>
  );
};

export default App;
