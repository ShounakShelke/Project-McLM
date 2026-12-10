import React, { useEffect, useState } from 'react';
import { BackupDrawer } from './components/BackupDrawer';
import { JournalView } from './components/JournalView';
import { LoginPage } from './components/LoginPage';
import { Navbar } from './components/Navbar';
import { ResearchView } from './components/ResearchView';
import {
  getPreference,
  initAndLoadWorkspace,
  putJournalEntry,
  putPaper,
  putSurvey,
  putTrack,
  removeJournalEntry,
  removePaper,
  removeSurvey,
  removeTrack,
  replaceWorkspaceData,
  resetToStarterSeed,
  setPreference,
} from './storage/db';
import type {
  AppMode,
  JournalEntry,
  Paper,
  SessionRole,
  Survey,
  ThemeMode,
  Track,
  WorkspaceData,
} from './types';

const SESSION_KEY = 'mclm_session_role';

function readSessionRole(): SessionRole | null {
  try {
    const val = window.sessionStorage.getItem(SESSION_KEY);
    if (val === 'shounak' || val === 'guest') return val;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

export const App: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [sessionRole, setSessionRole] = useState<SessionRole | null>(() => readSessionRole());
  const [mode, setMode] = useState<AppMode>('research');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [backupOpen, setBackupOpen] = useState(false);
  const [selectedPaperId, setSelectedPaperId] = useState<string | null>(null);

  const [data, setData] = useState<WorkspaceData>({
    tracks: [],
    papers: [],
    surveys: [],
    journalEntries: [],
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [workspace, savedTheme, savedMode] = await Promise.all([
          initAndLoadWorkspace(),
          getPreference<ThemeMode>('theme', 'light'),
          getPreference<AppMode>('activeMode', 'research'),
        ]);
        if (!active) return;
        setData(workspace);
        setTheme(savedTheme);
        setMode(savedMode);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
  }, [theme]);

  const isAdmin = sessionRole === 'shounak';

  const handleAuthenticate = (role: SessionRole) => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, role);
    } catch {
      // Ignore storage access errors
    }
    setSessionRole(role);
    setBackupOpen(false);
  };

  const handleSignOut = () => {
    try {
      window.sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore storage access errors
    }
    setBackupOpen(false);
    setSelectedPaperId(null);
    setSessionRole(null);
  };

  const handleModeChange = async (next: AppMode) => {
    setMode(next);
    await setPreference('activeMode', next);
  };

  const handleToggleTheme = async () => {
    const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    await setPreference('theme', next);
  };

  const handleSaveTrack = async (track: Track) => {
    if (!isAdmin) return;
    await putTrack(track);
    setData((prev) => {
      const exists = prev.tracks.some((t) => t.id === track.id);
      const tracks = exists
        ? prev.tracks.map((t) => (t.id === track.id ? track : t))
        : [...prev.tracks, track];
      tracks.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      return { ...prev, tracks };
    });
  };

  const handleDeleteTrack = async (id: string) => {
    if (!isAdmin) return;
    await removeTrack(id);
    setData((prev) => ({
      ...prev,
      tracks: prev.tracks.filter((t) => t.id !== id),
    }));
  };

  const handleSavePaper = async (paper: Paper) => {
    if (!isAdmin) return;
    await putPaper(paper);
    setData((prev) => {
      const exists = prev.papers.some((p) => p.id === paper.id);
      const papers = exists
        ? prev.papers.map((p) => (p.id === paper.id ? paper : p))
        : [...prev.papers, paper];
      return { ...prev, papers };
    });
  };

  const handleDeletePaper = async (id: string) => {
    if (!isAdmin) return;
    await removePaper(id);
    setData((prev) => ({
      ...prev,
      papers: prev.papers.filter((p) => p.id !== id),
    }));
  };

  const handleSaveSurvey = async (survey: Survey) => {
    if (!isAdmin) return;
    await putSurvey(survey);
    setData((prev) => {
      const exists = prev.surveys.some((s) => s.id === survey.id);
      const surveys = exists
        ? prev.surveys.map((s) => (s.id === survey.id ? survey : s))
        : [...prev.surveys, survey];
      return { ...prev, surveys };
    });
  };

  const handleDeleteSurvey = async (id: string) => {
    if (!isAdmin) return;
    await removeSurvey(id);
    setData((prev) => ({
      ...prev,
      surveys: prev.surveys.filter((s) => s.id !== id),
    }));
  };

  const handleSaveJournal = async (entry: JournalEntry) => {
    if (!isAdmin) return;
    await putJournalEntry(entry);
    setData((prev) => {
      const exists = prev.journalEntries.some((j) => j.id === entry.id);
      const journalEntries = exists
        ? prev.journalEntries.map((j) => (j.id === entry.id ? entry : j))
        : [entry, ...prev.journalEntries];
      journalEntries.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
      return { ...prev, journalEntries };
    });
  };

  const handleDeleteJournal = async (id: string) => {
    if (!isAdmin) return;
    await removeJournalEntry(id);
    setData((prev) => ({
      ...prev,
      journalEntries: prev.journalEntries.filter((j) => j.id !== id),
    }));
  };

  const handleRestoreData = async (next: WorkspaceData) => {
    if (!isAdmin) return;
    await replaceWorkspaceData(next);
    next.tracks.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    next.journalEntries.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));
    setData(next);
    setSelectedPaperId(null);
  };

  const handleResetSeed = async () => {
    if (!isAdmin) return;
    const starter = await resetToStarterSeed();
    setData(starter);
    setSelectedPaperId(null);
  };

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
        onOpenBackup={() => {
          if (isAdmin) setBackupOpen(true);
        }}
        onSignOut={handleSignOut}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {loading ? (
          <div className="mclm-card p-10 text-center text-sm text-muted">
            Loading Project McLM from IndexedDB...
          </div>
        ) : mode === 'research' ? (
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
            onSaveSurvey={handleSaveSurvey}
            onDeleteSurvey={handleDeleteSurvey}
          />
        ) : (
          <JournalView
            entries={data.journalEntries}
            readOnly={!isAdmin}
            onSaveEntry={handleSaveJournal}
            onDeleteEntry={handleDeleteJournal}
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
