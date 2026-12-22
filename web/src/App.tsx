import React, { useCallback, useEffect, useState } from 'react';
import { BackupDrawer } from './components/BackupDrawer';
import { JournalView } from './components/JournalView';
import { LibraryView } from './components/LibraryView';
import { LoginPage } from './components/LoginPage';
import { Navbar } from './components/Navbar';
import { OverleafStudioView } from './components/OverleafStudioView';
import { ResearchView } from './components/ResearchView';
import { PRE_SEEDED_LIBRARY_DOCS } from './data/librarySeed';
import { TRACK1_JOURNALS_DEC_2026 } from './data/track1JournalsDec2026';
import {
  TRACK1_PAPERS_2025_2026,
  TRACK1_SURVEYS_2025_2026,
} from './data/track1Papers2025_2026';
import {
  clearLegacyIndexedDbWorkspace,
  getPreference,
  initAndLoadWorkspace,
  listLibraryDocuments,
  listLiteratureDrafts,
  loadPaperMetaOverlay,
  putJournalEntry,
  putLibraryDocument,
  putLiteratureDraft,
  putPaper,
  putSurvey,
  putTrack,
  readLegacyIndexedDbWorkspace,
  removeJournalEntry,
  removeLibraryDocument,
  removeLiteratureDraft,
  removePaper,
  removeSurvey,
  removeTrack,
  replaceWorkspaceData,
  resetToStarterSeed,
  savePaperMetaOverlay,
  setPreference,
} from './storage/db';
import { supabase } from './storage/supabaseClient';
import type {
  AppMode,
  JournalEntry,
  LibraryDocument,
  LiteratureDraft,
  Paper,
  SessionRole,
  Survey,
  ThemeMode,
  Track,
  WorkspaceData,
} from './types';
import { synthesizeLiteratureDraft } from './utils/litSurveyEngine';

const GUEST_SESSION_KEY = 'mclm_guest_session';

function readGuestFlag(): boolean {
  try {
    return window.sessionStorage.getItem(GUEST_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export const App: React.FC = () => {
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);
  const [sessionRole, setSessionRole] = useState<SessionRole | null>(null);
  const [mode, setMode] = useState<AppMode>(() => getPreference<AppMode>('activeMode', 'research'));
  const [theme, setTheme] = useState<ThemeMode>(() => getPreference<ThemeMode>('theme', 'light'));
  const [backupOpen, setBackupOpen] = useState(false);
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);
  const [legacyData, setLegacyData] = useState<WorkspaceData | null>(null);
  const [migratingLegacy, setMigratingLegacy] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const [data, setData] = useState<WorkspaceData>({
    tracks: [],
    papers: [],
    surveys: [],
    journalEntries: [],
  });
  const [drafts, setDrafts] = useState<LiteratureDraft[]>([]);
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [libraryDocs, setLibraryDocs] = useState<LibraryDocument[]>(PRE_SEEDED_LIBRARY_DOCS);

  const refreshWorkspace = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setSyncing(true);
    setDbError(null);
    try {
      const [workspace, loadedDrafts, loadedDocs] = await Promise.all([
        initAndLoadWorkspace(),
        listLiteratureDrafts(),
        listLibraryDocuments(),
      ]);
      const overlay = loadPaperMetaOverlay();
      const enrichedPapers = workspace.papers.map((p) => {
        const canonical = TRACK1_PAPERS_2025_2026.find((cp) => cp.id === p.id);
        const meta = overlay[p.id];
        return canonical ? { ...canonical, ...p, ...(meta || {}) } : { ...p, ...(meta || {}) };
      });
      setData({ ...workspace, papers: enrichedPapers });

      if (loadedDrafts.length > 0) {
        setDrafts(loadedDrafts);
        setActiveDraftId((cur) => cur || loadedDrafts[0].id);
      } else {
        const starterDraft = synthesizeLiteratureDraft(
          TRACK1_PAPERS_2025_2026.filter((p) => p.isTopMrls),
          TRACK1_SURVEYS_2025_2026.filter((s) => s.isTopMrls),
          {
            title: 'Paper-1 Literature Survey: Uncertainty-Aware Fact-Level Verification (2025–2026)',
            author: 'Shounak Shelke',
            targetVenue: 'EMNLP / ACL Findings',
            layoutMode: 'twocolumn',
          }
        );
        setDrafts([starterDraft]);
        setActiveDraftId(starterDraft.id);
      }

      if (loadedDocs.length > 0) {
        const byId = new Map<string, LibraryDocument>();
        for (const d of PRE_SEEDED_LIBRARY_DOCS) byId.set(d.id, d);
        for (const d of loadedDocs) byId.set(d.id, d);
        setLibraryDocs(Array.from(byId.values()));
      } else {
        setLibraryDocs(PRE_SEEDED_LIBRARY_DOCS);
      }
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

  // Keep Guest & other browsers in sync when tab regains focus or visibility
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

  // Auto-sync every 1 hour while Admin working session is active
  useEffect(() => {
    if (sessionRole !== 'shounak') return;
    const intervalId = window.setInterval(() => {
      void handleManualSync();
    }, 60 * 60 * 1000);
    return () => window.clearInterval(intervalId);
  }, [sessionRole, handleManualSync]);

  // Detect any leftover pre-Supabase IndexedDB data in this browser (Admin only)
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

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0B0F17' : '#FFFFFF');
    }
  }, [theme]);

  const isAdmin = sessionRole === 'shounak';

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
  };

  const handleSignOut = async () => {
    try {
      window.sessionStorage.removeItem(GUEST_SESSION_KEY);
    } catch {
      // Ignore storage access errors
    }
    await supabase.auth.signOut();
    setBackupOpen(false);
    setSelectedPaperId(null);
    setSessionRole(null);
  };

  const handleModeChange = (next: AppMode) => {
    setMode(next);
    setPreference('activeMode', next);
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    setPreference('theme', next);
  };

  const runMutation = async (fn: () => Promise<void>) => {
    setDbError(null);
    try {
      await fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setDbError(msg);
      throw err;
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
      await putTrack(track);
      setData((prev) => {
        const exists = prev.tracks.some((t) => t.id === track.id);
        const tracks = exists
          ? prev.tracks.map((t) => (t.id === track.id ? track : t))
          : [...prev.tracks, track];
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

  const handleSavePaper = async (paper: Paper) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await putPaper(paper);
      setData((prev) => {
        const exists = prev.papers.some((p) => p.id === paper.id);
        const papers = exists
          ? prev.papers.map((p) => (p.id === paper.id ? paper : p))
          : [...prev.papers, paper];
        return { ...prev, papers };
      });
    });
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

  const handleSaveSurvey = async (survey: Survey) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await putSurvey(survey);
      setData((prev) => {
        const exists = prev.surveys.some((s) => s.id === survey.id);
        const surveys = exists
          ? prev.surveys.map((s) => (s.id === survey.id ? survey : s))
          : [...prev.surveys, survey];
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

  const handleSaveJournal = async (entry: JournalEntry) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await putJournalEntry(entry);
      setData((prev) => {
        const exists = prev.journalEntries.some((j) => j.id === entry.id);
        const journalEntries = exists
          ? prev.journalEntries.map((j) => (j.id === entry.id ? entry : j))
          : [entry, ...prev.journalEntries];
        journalEntries.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
        return { ...prev, journalEntries };
      });
    });
  };

  const handleDeleteJournal = async (id: string) => {
    if (!isAdmin) return;
    await runMutation(async () => {
      await removeJournalEntry(id);
      setData((prev) => ({
        ...prev,
        journalEntries: prev.journalEntries.filter((j) => j.id !== id),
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

  const handleSaveDraft = async (draft: LiteratureDraft) => {
    if (!isAdmin) return;
    await putLiteratureDraft(draft);
    setDrafts((prev) => {
      const exists = prev.some((d) => d.id === draft.id);
      return exists ? prev.map((d) => (d.id === draft.id ? draft : d)) : [draft, ...prev];
    });
    setActiveDraftId(draft.id);
  };

  const handleDeleteDraft = async (id: string) => {
    if (!isAdmin) return;
    await removeLiteratureDraft(id);
    setDrafts((prev) => prev.filter((d) => d.id !== id));
    if (activeDraftId === id) setActiveDraftId(null);
  };

  const handleSaveLibraryDoc = async (doc: LibraryDocument) => {
    if (!isAdmin) return;
    await putLibraryDocument(doc);
    setLibraryDocs((prev) => {
      const exists = prev.some((d) => d.id === doc.id);
      return exists ? prev.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...prev];
    });
  };

  const handleDeleteLibraryDoc = async (id: string) => {
    if (!isAdmin) return;
    await removeLibraryDocument(id);
    setLibraryDocs((prev) => prev.filter((d) => d.id !== id));
  };

  const handleOpenDraftInStudio = (draft: LiteratureDraft) => {
    setActiveDraftId(draft.id);
    handleModeChange('studio');
  };

  const handleOpenLibraryDocInStudio = (doc: LibraryDocument) => {
    const now = new Date().toISOString();
    const draftId = `draft-from-${doc.id}`;
    const existing = drafts.find((d) => d.id === draftId);
    if (existing) {
      setActiveDraftId(existing.id);
      handleModeChange('studio');
      return;
    }
    const newDraft: LiteratureDraft = {
      id: draftId,
      trackId: doc.trackId || 'track-1',
      title: doc.title,
      subtitle: doc.filename,
      author: 'Shounak Shelke',
      targetVenue: 'EMNLP / ACL Findings',
      paperIds: [],
      surveyIds: [],
      markdownContent: doc.format === 'markdown' ? doc.content : '',
      latexContent: doc.format === 'latex' ? doc.content : '',
      bibtexContent: '',
      files: [
        {
          id: `${draftId}-file`,
          name: doc.filename,
          language: doc.format === 'latex' ? 'latex' : 'markdown',
          content: doc.content,
          updatedAt: now,
        },
      ],
      layoutMode: doc.format === 'latex' ? 'twocolumn' : 'onecolumn',
      status: 'Draft',
      tags: doc.tags,
      createdAt: now,
      updatedAt: now,
    };
    setDrafts((prev) => [newDraft, ...prev]);
    setActiveDraftId(newDraft.id);
    if (isAdmin) void putLiteratureDraft(newDraft);
    handleModeChange('studio');
  };

  const handleSeedTrack1Pack = async () => {
    if (!isAdmin) return;
    await runMutation(async () => {
      savePaperMetaOverlay(TRACK1_PAPERS_2025_2026);
      for (const p of TRACK1_PAPERS_2025_2026) {
        await putPaper(p);
      }
      for (const s of TRACK1_SURVEYS_2025_2026) {
        await putSurvey(s);
      }
      await refreshWorkspace(true);
    });
  };

  const handleSeedDecJournals = async () => {
    if (!isAdmin) return;
    await runMutation(async () => {
      for (const entry of TRACK1_JOURNALS_DEC_2026) {
        await putJournalEntry(entry);
      }
      await refreshWorkspace(true);
    });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="mclm-card px-6 py-4 text-xs text-muted">
          Checking session...
        </div>
      </div>
    );
  }

  if (!sessionRole) {
    return (
      <LoginPage
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onAuthenticate={handleAuthenticate}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        mode={mode}
        onModeChange={handleModeChange}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        role={sessionRole}
        syncing={syncing}
        lastSyncedAt={lastSyncedAt}
        onSync={() => void handleManualSync()}
        onOpenBackup={() => {
          if (isAdmin) setBackupOpen(true);
        }}
        onSignOut={handleSignOut}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-6 sm:pb-6 space-y-4">
        {isAdmin && legacyData && (
          <div className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-xs text-ink flex flex-wrap items-center justify-between gap-3">
            <span>
              Found unsynced local data from your earlier browser session ({legacyData.papers.length}{' '}
              papers, {legacyData.journalEntries.length} journal logs). Push it to Supabase so it
              persists across all browsers and Guest view?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={migratingLegacy}
                onClick={() => void handleMigrateLegacyData()}
                className="rounded-md bg-primary px-3 py-1.5 font-semibold text-white dark:text-slate-950 disabled:opacity-50"
              >
                {migratingLegacy ? 'Syncing...' : 'Sync to Supabase Now'}
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearLegacyIndexedDbWorkspace();
                  setLegacyData(null);
                }}
                className="rounded-md border border-borderc bg-surface px-2.5 py-1.5 text-muted hover:text-ink"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {dbError && (
          <div className="rounded-xl border border-accent/50 bg-accent/10 px-4 py-3 text-xs text-ink flex items-center justify-between gap-3">
            <span>Supabase Error: {dbError}</span>
            <button
              type="button"
              onClick={() => void refreshWorkspace(false)}
              className="rounded-md border border-borderc bg-surface px-2.5 py-1 font-semibold text-ink hover:border-primary"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="mclm-card p-10 text-center text-sm text-muted">
            Syncing Project McLM from Supabase...
          </div>
        ) : mode === 'research' ? (
          <ResearchView
            tracks={data.tracks}
            papers={data.papers}
            surveys={data.surveys}
            drafts={drafts}
            theme={theme}
            readOnly={!isAdmin}
            selectedPaperId={selectedPaperId}
            onSelectPaper={setSelectedPaperId}
            onSaveTrack={handleSaveTrack}
            onDeleteTrack={handleDeleteTrack}
            onSavePaper={handleSavePaper}
            onDeletePaper={handleDeletePaper}
            onSaveSurvey={handleSaveSurvey}
            onDeleteSurvey={handleDeleteSurvey}
            onSaveDraft={handleSaveDraft}
            onDeleteDraft={handleDeleteDraft}
            onOpenDraftInStudio={handleOpenDraftInStudio}
            onSeedTrack1Pack={handleSeedTrack1Pack}
          />
        ) : mode === 'studio' ? (
          <OverleafStudioView
            drafts={drafts}
            activeDraftId={activeDraftId}
            papers={TRACK1_PAPERS_2025_2026}
            surveys={TRACK1_SURVEYS_2025_2026}
            readOnly={!isAdmin}
            onSelectDraft={setActiveDraftId}
            onSaveDraft={handleSaveDraft}
            onSaveToLibrary={handleSaveLibraryDoc}
          />
        ) : mode === 'library' ? (
          <LibraryView
            documents={libraryDocs}
            readOnly={!isAdmin}
            onSaveDocument={handleSaveLibraryDoc}
            onDeleteDocument={handleDeleteLibraryDoc}
            onOpenInStudio={handleOpenLibraryDocInStudio}
          />
        ) : (
          <JournalView
            entries={data.journalEntries}
            readOnly={!isAdmin}
            onSaveEntry={handleSaveJournal}
            onDeleteEntry={handleDeleteJournal}
            onSeedDecJournals={handleSeedDecJournals}
          />
        )}
      </main>

      {isAdmin && (
        <BackupDrawer
          open={backupOpen}
          onClose={() => setBackupOpen(false)}
          data={data}
          onRestoreData={handleRestoreData}
          onResetSeed={handleResetSeed}
        />
      )}
    </div>
  );
};

export default App;
