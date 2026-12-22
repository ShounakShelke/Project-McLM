import React, { useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Edit3,
  ExternalLink as ExternalLinkIcon,
  FileSpreadsheet,
  FlaskConical,
  FolderKanban,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  LiteratureDraft,
  Paper,
  PaperStatus,
  ResearchSubTab,
  Survey,
  SurveyStatus,
  ThemeMode,
  Track,
} from '../types';
import { normalizeExternalUrl, uid } from '../utils/helpers';
import { LitSurveyPipeline } from './LitSurveyPipeline';
import { PaperDetailView } from './PaperDetailView';

interface ResearchViewProps {
  tracks: Track[];
  papers: Paper[];
  surveys: Survey[];
  drafts: LiteratureDraft[];
  theme: ThemeMode;
  readOnly?: boolean;
  selectedPaperId: string | null;
  onSelectPaper: (id: string | null) => void;
  onSaveTrack: (track: Track) => Promise<void>;
  onDeleteTrack: (id: string) => Promise<void>;
  onSavePaper: (paper: Paper) => Promise<void>;
  onDeletePaper: (id: string) => Promise<void>;
  onSaveSurvey: (survey: Survey) => Promise<void>;
  onDeleteSurvey: (id: string) => Promise<void>;
  onSaveDraft: (draft: LiteratureDraft) => Promise<void>;
  onDeleteDraft: (id: string) => Promise<void>;
  onOpenDraftInStudio: (draft: LiteratureDraft) => void;
}

const SURVEY_STATUSES: SurveyStatus[] = ['To Read', 'Reading', 'Summarized'];
const PAPER_STATUSES: PaperStatus[] = [
  'Literature Review',
  'Resurrecting Baseline',
  'Modifying',
  'Writing',
  'Submitted',
];

function statusBadgeClass(status: string): string {
  switch (status) {
    case 'Resurrecting Baseline':
    case 'Modifying':
    case 'Reading':
      return 'border-primary/40 bg-primary/10 text-primary';
    case 'Submitted':
    case 'Summarized':
      return 'border-positive/40 bg-positive/10 text-positive';
    case 'Writing':
      return 'border-accent/40 bg-accent/10 text-accent';
    default:
      return 'border-borderc bg-surface-alt text-muted';
  }
}

export const ResearchView: React.FC<ResearchViewProps> = ({
  tracks,
  papers,
  surveys,
  drafts,
  theme,
  readOnly = false,
  selectedPaperId,
  onSelectPaper,
  onSaveTrack,
  onDeleteTrack,
  onSavePaper,
  onDeletePaper,
  onSaveSurvey,
  onDeleteSurvey,
  onSaveDraft,
  onDeleteDraft,
  onOpenDraftInStudio,
}) => {
  const [subTab, setSubTab] = useState<ResearchSubTab>('tracks');
  const trackRowRef = useRef<HTMLDivElement>(null);

  const sortedTracks = useMemo(
    () => [...tracks].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [tracks]
  );

  const scrollTrackRow = (dir: 'left' | 'right') => {
    const el = trackRowRef.current;
    if (!el) return;
    const step = 300;
    if (dir === 'right') {
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: step, behavior: 'smooth' });
      }
    } else {
      if (el.scrollLeft <= 8) {
        el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: -step, behavior: 'smooth' });
      }
    }
  };

  const handleMoveTrack = async (trackId: string, dir: -1 | 1) => {
    if (readOnly) return;
    const idx = sortedTracks.findIndex((t) => t.id === trackId);
    const swapIdx = idx + dir;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sortedTracks.length) return;
    const a = sortedTracks[idx];
    const b = sortedTracks[swapIdx];
    await Promise.all([
      onSaveTrack({ ...a, order: swapIdx }),
      onSaveTrack({ ...b, order: idx }),
    ]);
  };
  const [selectedTrackId, setSelectedTrackId] = useState<string>('all');

  // Track modal
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [editingTrack, setEditingTrack] = useState<Track | null>(null);
  const [trackName, setTrackName] = useState('');
  const [trackDesc, setTrackDesc] = useState('');
  const [trackActive, setTrackActive] = useState(false);

  // Paper create modal
  const [paperModalOpen, setPaperModalOpen] = useState(false);
  const [newPaperCode, setNewPaperCode] = useState('');
  const [newPaperTitle, setNewPaperTitle] = useState('');
  const [newPaperTrackId, setNewPaperTrackId] = useState('');
  const [newPaperStatus, setNewPaperStatus] = useState<PaperStatus>('Literature Review');
  const [newPaperUrl, setNewPaperUrl] = useState('');

  // Survey Hub filters & modal
  const [surveyQuery, setSurveyQuery] = useState('');
  const [surveyTrackFilter, setSurveyTrackFilter] = useState<string>('all');
  const [surveyStatusFilter, setSurveyStatusFilter] = useState<string>('all');
  const [surveyModalOpen, setSurveyModalOpen] = useState(false);
  const [editingSurvey, setEditingSurvey] = useState<Survey | null>(null);
  const [surveyDraft, setSurveyDraft] = useState<Omit<Survey, 'id' | 'updatedAt'>>({
    trackId: '',
    title: '',
    url: '',
    status: 'To Read',
    zoteroKey: '',
    takeaways: '',
  });

  const activePaper = useMemo(
    () => papers.find((p) => p.id === selectedPaperId) || null,
    [papers, selectedPaperId]
  );

  const trackMap = useMemo(() => {
    const map = new Map<string, Track>();
    tracks.forEach((t) => map.set(t.id, t));
    return map;
  }, [tracks]);

  const filteredPapers = useMemo(() => {
    const list =
      selectedTrackId === 'all'
        ? [...papers]
        : papers.filter((p) => p.trackId === selectedTrackId);
    return list.sort((a, b) =>
      (a.code || a.title || '').localeCompare(b.code || b.title || '', undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );
  }, [papers, selectedTrackId]);

  const filteredSurveys = useMemo(() => {
    const q = surveyQuery.trim().toLowerCase();
    return surveys.filter((s) => {
      if (surveyTrackFilter !== 'all' && s.trackId !== surveyTrackFilter) return false;
      if (surveyStatusFilter !== 'all' && s.status !== surveyStatusFilter) return false;
      if (!q) return true;
      return (
        (s.title || '').toLowerCase().includes(q) ||
        (s.zoteroKey || '').toLowerCase().includes(q) ||
        (s.takeaways || '').toLowerCase().includes(q) ||
        (s.url || '').toLowerCase().includes(q)
      );
    });
  }, [surveys, surveyQuery, surveyTrackFilter, surveyStatusFilter]);

  const openTrackModal = (track?: Track) => {
    if (track) {
      setEditingTrack(track);
      setTrackName(track.name);
      setTrackDesc(track.description);
      setTrackActive(track.isActive);
    } else {
      setEditingTrack(null);
      setTrackName('');
      setTrackDesc('');
      setTrackActive(false);
    }
    setTrackModalOpen(true);
  };

  const handleSaveTrackForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Track = editingTrack
      ? {
          ...editingTrack,
          name: trackName,
          description: trackDesc,
          isActive: trackActive,
        }
      : {
          id: uid('track'),
          name: trackName,
          description: trackDesc,
          isActive: trackActive,
          order: tracks.length + 1,
          createdAt: new Date().toISOString(),
        };
    await onSaveTrack(next);
    setTrackModalOpen(false);
  };

  const openCreatePaperModal = (defaultTrackId?: string) => {
    const targetTrack = defaultTrackId && defaultTrackId !== 'all' ? defaultTrackId : tracks[0]?.id || '';
    const countInTrack = papers.filter((p) => p.trackId === targetTrack).length;
    setNewPaperCode(`Paper-${countInTrack + 1}`);
    setNewPaperTitle('');
    setNewPaperTrackId(targetTrack);
    setNewPaperStatus('Literature Review');
    setNewPaperUrl('');
    setPaperModalOpen(true);
  };

  const handleCreatePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = uid('paper');
    const created: Paper = {
      id,
      trackId: newPaperTrackId,
      code: newPaperCode,
      title: newPaperTitle,
      status: newPaperStatus,
      targetVenue: '',
      paperUrl: newPaperUrl,
      benchmarkName: '',
      benchmarkUrl: '',
      repoUrl: '',
      colabUrl: '',
      driveUrl: '',
      githubUrl: '',
      overleafUrl: '',
      datasetNotes: '',
      methodologyNotes: '',
      links: [],
      benchmark: { paper_id: id, dataset: '', seeds: [], runs: [] },
      updatedAt: new Date().toISOString(),
    };
    await onSavePaper(created);
    setPaperModalOpen(false);
    onSelectPaper(id);
  };

  const openSurveyModal = (survey?: Survey) => {
    if (survey) {
      setEditingSurvey(survey);
      setSurveyDraft({
        trackId: survey.trackId,
        title: survey.title,
        url: survey.url,
        status: survey.status,
        zoteroKey: survey.zoteroKey,
        takeaways: survey.takeaways,
      });
    } else {
      setEditingSurvey(null);
      setSurveyDraft({
        trackId: selectedTrackId !== 'all' ? selectedTrackId : tracks[0]?.id || '',
        title: '',
        url: '',
        status: 'To Read',
        zoteroKey: '',
        takeaways: '',
      });
    }
    setSurveyModalOpen(true);
  };

  const handleSaveSurveyForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Survey = {
      id: editingSurvey?.id || uid('survey'),
      ...surveyDraft,
      updatedAt: new Date().toISOString(),
    };
    await onSaveSurvey(next);
    setSurveyModalOpen(false);
  };

  if (activePaper) {
    return (
      <PaperDetailView
        paper={activePaper}
        tracks={tracks}
        theme={theme}
        readOnly={readOnly}
        onBack={() => onSelectPaper(null)}
        onSavePaper={onSavePaper}
        onDeletePaper={async (id) => {
          await onDeletePaper(id);
          onSelectPaper(null);
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Research Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderc pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('tracks')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              subTab === 'tracks'
                ? 'bg-primary text-white dark:text-slate-950 shadow-sm'
                : 'border border-borderc bg-surface text-muted hover:text-ink'
            }`}
          >
            <FolderKanban className="h-3.5 w-3.5" />
            Tracks &amp; Papers
          </button>
          <button
            type="button"
            onClick={() => setSubTab('surveys')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              subTab === 'surveys'
                ? 'bg-primary text-white dark:text-slate-950 shadow-sm'
                : 'border border-borderc bg-surface text-muted hover:text-ink'
            }`}
          >
            <BookMarked className="h-3.5 w-3.5" />
            Literature Surveys Hub
            <span className="ml-1 rounded-full bg-black/15 dark:bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">
              {surveys.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('lit-pipeline')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              subTab === 'lit-pipeline'
                ? 'bg-primary text-white dark:text-slate-950 shadow-sm'
                : 'border border-borderc bg-surface text-muted hover:text-ink'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            LIT-Writer
            <span className="ml-1 rounded-full bg-black/15 dark:bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">
              {drafts.length}
            </span>
          </button>
        </div>

        {!readOnly && (
          <div className="flex flex-wrap items-center gap-2">
            {subTab === 'tracks' ? (
              <>
                <button
                  type="button"
                  onClick={() => openTrackModal()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                >
                  <Plus className="h-3.5 w-3.5" /> New Track
                </button>
                <button
                  type="button"
                  onClick={() => openCreatePaperModal(selectedTrackId)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" /> New Paper
                </button>
              </>
            ) : subTab === 'surveys' ? (
              <button
                type="button"
                onClick={() => openSurveyModal()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" /> Add Survey
              </button>
            ) : null}
          </div>
        )}
      </div>

      {subTab === 'lit-pipeline' ? (
        <LitSurveyPipeline
          papers={papers}
          surveys={surveys}
          drafts={drafts}
          readOnly={readOnly}
          onSaveDraft={onSaveDraft}
          onDeleteDraft={onDeleteDraft}
          onOpenInStudio={onOpenDraftInStudio}
        />
      ) : subTab === 'tracks' ? (
        <div className="space-y-6">
          {/* Top Section: RESEARCH TRACKS — Horizontal Scrollable & Rearrangeable Row */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <h2 className="font-heading text-sm font-bold uppercase tracking-wider text-muted">
                  Research Tracks
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedTrackId('all')}
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${
                    selectedTrackId === 'all'
                      ? 'bg-primary/15 text-primary border border-primary/40'
                      : 'border border-borderc bg-surface text-muted hover:text-ink'
                  }`}
                >
                  Show All ({papers.length})
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="hidden sm:inline font-mono text-[10px] text-muted mr-1">
                  {readOnly ? 'Scroll tracks' : 'Scroll or use ◀ ▶ to rearrange'}
                </span>
                <button
                  type="button"
                  onClick={() => scrollTrackRow('left')}
                  aria-label="Scroll tracks left"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-borderc bg-surface text-ink hover:border-primary hover:text-primary"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrackRow('right')}
                  aria-label="Scroll tracks right"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-borderc bg-surface text-ink hover:border-primary hover:text-primary"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div
              ref={trackRowRef}
              className="flex items-stretch gap-3 overflow-x-auto px-1 py-2 scroll-smooth snap-x snap-mandatory"
            >
              {sortedTracks.map((track, idx) => {
                const trackPapers = papers.filter((p) => p.trackId === track.id);
                const trackSurveys = surveys.filter((s) => s.trackId === track.id);
                const isSelected = selectedTrackId === track.id;

                return (
                  <div
                    key={track.id}
                    onClick={() => setSelectedTrackId(isSelected ? 'all' : track.id)}
                    className={`snap-start shrink-0 w-[290px] sm:w-[320px] min-h-[138px] rounded-xl cursor-pointer p-4 transition-all flex flex-col justify-between bg-surface ${
                      isSelected
                        ? 'border-2 border-primary bg-primary/5 shadow-sm'
                        : 'border-2 border-borderc hover:border-primary/50 hover:shadow-sm'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-heading text-sm font-bold text-ink truncate">
                              {track.name?.trim() || '(Untitled Track)'}
                            </span>
                            {track.isActive && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-positive/40 bg-positive/10 px-2 py-0.5 text-[10px] font-semibold text-positive">
                                <Sparkles className="h-2.5 w-2.5" /> Active
                              </span>
                            )}
                          </div>
                          {track.description && (
                            <p className="text-xs leading-relaxed text-muted line-clamp-2">
                              {track.description}
                            </p>
                          )}
                        </div>

                        {!readOnly && (
                          <div
                            className="flex shrink-0 items-center gap-0.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => openTrackModal(track)}
                              className="rounded p-1 text-muted hover:bg-surface-alt hover:text-primary"
                              title="Edit track"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (selectedTrackId === track.id) setSelectedTrackId('all');
                                onDeleteTrack(track.id);
                              }}
                              className="rounded p-1 text-muted hover:bg-surface-alt hover:text-accent"
                              title="Delete track"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 font-mono text-[11px] text-muted">
                      <span>
                        {trackPapers.length} papers · {trackSurveys.length} surveys
                      </span>
                      {!readOnly && (
                        <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void handleMoveTrack(track.id, -1)}
                            title="Move left"
                            className="rounded border border-borderc p-0.5 hover:border-primary hover:text-primary disabled:opacity-30"
                          >
                            <ChevronLeft className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sortedTracks.length - 1}
                            onClick={() => void handleMoveTrack(track.id, 1)}
                            title="Move right"
                            className="rounded border border-borderc p-0.5 hover:border-primary hover:text-primary disabled:opacity-30"
                          >
                            <ChevronRight className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Bottom Section: Research Papers Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                <h2 className="font-heading text-base font-bold text-ink">
                  {selectedTrackId === 'all'
                    ? 'All Research Papers'
                    : trackMap.get(selectedTrackId)?.name || 'Track Papers'}
                </h2>
              </div>
              <span className="font-mono text-xs text-muted">{filteredPapers.length} items</span>
            </div>

            {filteredPapers.length === 0 ? (
              <div className="mclm-card border-dashed p-8 text-center">
                <p className="text-sm font-medium text-ink">No papers in this track yet.</p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => openCreatePaperModal(selectedTrackId)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Paper
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredPapers.map((paper) => {
                  const track = trackMap.get(paper.trackId);
                  const runCount = paper.benchmark?.runs?.length || 0;
                  const latestRun = runCount > 0 ? paper.benchmark.runs[runCount - 1] : null;

                  return (
                    <article
                      key={paper.id}
                      onClick={() => onSelectPaper(paper.id)}
                      className="mclm-card group cursor-pointer p-4 transition hover:border-primary hover:shadow-md flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="rounded-md border border-borderc bg-surface-alt px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                            {paper.code?.trim() || 'Paper'}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusBadgeClass(
                              paper.status
                            )}`}
                          >
                            {paper.status}
                          </span>
                        </div>

                        <h3 className="font-heading text-base font-bold text-ink group-hover:text-primary transition">
                          {paper.title?.trim() || '(Untitled Paper)'}
                        </h3>

                        <div className="text-xs text-muted">
                          {track?.name || 'Unassigned Track'}
                          {paper.targetVenue?.trim() ? ` · ${paper.targetVenue}` : ''}
                        </div>

                        {paper.benchmarkName?.trim() && (
                          <div className="inline-flex items-center gap-1.5 rounded-md bg-surface-alt px-2 py-1 font-mono text-[11px] text-ink">
                            <FlaskConical className="h-3 w-3 text-primary" />
                            <span>Benchmark: {paper.benchmarkName}</span>
                          </div>
                        )}
                      </div>

                      <div className="border-t border-borderc pt-3 flex items-center justify-between text-xs">
                        {runCount > 0 && latestRun ? (
                          <div className="font-mono text-[11px] text-ink">
                            {runCount} runs · AUROC{' '}
                            <span className="font-semibold text-primary">
                              {latestRun.auroc_mean !== null && latestRun.auroc_mean !== undefined
                                ? latestRun.auroc_mean.toFixed(3)
                                : '—'}
                            </span>
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-muted">
                            Metrics empty · Ready for JSON
                          </span>
                        )}

                        <span className="font-semibold text-primary group-hover:underline">
                          Open →
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Literature Surveys Hub */
        <div className="space-y-4">
          <div className="mclm-card flex flex-wrap items-center gap-3 p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
              <input
                type="text"
                value={surveyQuery}
                onChange={(e) => setSurveyQuery(e.target.value)}
                placeholder="Search survey title, Zotero key, takeaways, or URL..."
                className="mclm-input w-full py-2 pl-9 pr-3 text-xs"
              />
            </div>

            <select
              value={surveyTrackFilter}
              onChange={(e) => setSurveyTrackFilter(e.target.value)}
              className="mclm-input px-3 py-2 text-xs"
            >
              <option value="all">All Tracks</option>
              {tracks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name || t.id}
                </option>
              ))}
            </select>

            <select
              value={surveyStatusFilter}
              onChange={(e) => setSurveyStatusFilter(e.target.value)}
              className="mclm-input px-3 py-2 text-xs"
            >
              <option value="all">All Statuses</option>
              {SURVEY_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="mclm-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-borderc bg-surface-alt text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3">Survey</th>
                  <th className="px-4 py-3">Track</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Zotero Key</th>
                  <th className="px-4 py-3">Key Takeaways</th>
                  {!readOnly && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-borderc">
                {filteredSurveys.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-muted">
                      No matching literature surveys.
                    </td>
                  </tr>
                ) : (
                  filteredSurveys.map((survey) => (
                    <tr key={survey.id} className="hover:bg-surface-alt/50 align-top">
                      <td className="px-4 py-3 max-w-xs">
                        <div className="font-semibold text-ink">
                          {survey.title?.trim() || '(Untitled Survey)'}
                        </div>
                        {survey.url?.trim() && (
                          <a
                            href={normalizeExternalUrl(survey.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 font-mono text-[11px] text-primary hover:underline break-all"
                          >
                            <ExternalLinkIcon className="h-3 w-3 shrink-0" />
                            <span>{survey.url}</span>
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3 text-muted whitespace-nowrap">
                        {trackMap.get(survey.trackId)?.name || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3">
                        {readOnly ? (
                          <span
                            className={`inline-block rounded-full border px-2.5 py-1 text-[11px] font-semibold ${statusBadgeClass(
                              survey.status
                            )}`}
                          >
                            {survey.status}
                          </span>
                        ) : (
                          <select
                            value={survey.status}
                            onChange={(e) =>
                              onSaveSurvey({
                                ...survey,
                                status: e.target.value as SurveyStatus,
                                updatedAt: new Date().toISOString(),
                              })
                            }
                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold focus:outline-none ${statusBadgeClass(
                              survey.status
                            )}`}
                          >
                            {SURVEY_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-ink whitespace-nowrap">
                        {survey.zoteroKey?.trim() ? (
                          <span className="inline-flex items-center gap-1 rounded bg-surface-alt px-2 py-0.5 border border-borderc">
                            <FileSpreadsheet className="h-3 w-3 text-primary" />
                            {survey.zoteroKey}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-4 py-3 max-w-md text-ink/90 leading-relaxed">
                        {survey.takeaways?.trim() || <span className="italic text-muted">—</span>}
                      </td>
                      {!readOnly && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openSurveyModal(survey)}
                              className="rounded p-1.5 text-muted hover:bg-surface-alt hover:text-primary"
                              title="Edit survey"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSurvey(survey.id)}
                              className="rounded p-1.5 text-muted hover:bg-surface-alt hover:text-accent"
                              title="Delete survey"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Track Modal (All fields optional) */}
      {trackModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleSaveTrackForm} className="mclm-card w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-ink">
                {editingTrack ? 'Edit Research Track' : 'New Research Track'}
              </h3>
              <button
                type="button"
                onClick={() => setTrackModalOpen(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted">All fields are optional.</p>
            <div className="space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-medium text-muted">Track Name</span>
                <input
                  type="text"
                  value={trackName}
                  onChange={(e) => setTrackName(e.target.value)}
                  placeholder="e.g. Track 5 — Multimodal Grounding"
                  className="mclm-input w-full px-3 py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-muted">Description</span>
                <textarea
                  rows={3}
                  value={trackDesc}
                  onChange={(e) => setTrackDesc(e.target.value)}
                  placeholder="Scope, datasets, goals..."
                  className="mclm-input w-full p-3"
                />
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={trackActive}
                  onChange={(e) => setTrackActive(e.target.checked)}
                  className="rounded border-borderc accent-primary"
                />
                <span className="font-medium text-ink">Mark as Active Primary Track</span>
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTrackModalOpen(false)}
                className="rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
              >
                Save Track
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Paper Modal (All fields optional) */}
      {paperModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreatePaper} className="mclm-card w-full max-w-md p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-ink">New Paper Record</h3>
              <button
                type="button"
                onClick={() => setPaperModalOpen(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted">All fields are optional — fill details anytime.</p>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="font-medium text-muted">Code</span>
                  <input
                    type="text"
                    value={newPaperCode}
                    onChange={(e) => setNewPaperCode(e.target.value)}
                    placeholder="Paper-2"
                    className="mclm-input w-full px-3 py-2 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-muted">Status</span>
                  <select
                    value={newPaperStatus}
                    onChange={(e) => setNewPaperStatus(e.target.value as PaperStatus)}
                    className="mclm-input w-full px-3 py-2"
                  >
                    {PAPER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="font-medium text-muted">Title</span>
                <input
                  type="text"
                  value={newPaperTitle}
                  onChange={(e) => setNewPaperTitle(e.target.value)}
                  placeholder="Paper title"
                  className="mclm-input w-full px-3 py-2"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-muted">Track</span>
                <select
                  value={newPaperTrackId}
                  onChange={(e) => setNewPaperTrackId(e.target.value)}
                  className="mclm-input w-full px-3 py-2"
                >
                  <option value="">Unassigned Track</option>
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name || t.id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="font-medium text-muted">arXiv / Paper URL</span>
                <input
                  type="url"
                  value={newPaperUrl}
                  onChange={(e) => setNewPaperUrl(e.target.value)}
                  placeholder="https://arxiv.org/abs/..."
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPaperModalOpen(false)}
                className="rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
              >
                Create &amp; Open
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Survey Modal (All fields optional) */}
      {surveyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <form onSubmit={handleSaveSurveyForm} className="mclm-card w-full max-w-lg p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base font-bold text-ink">
                {editingSurvey ? 'Edit Literature Survey' : 'Add Literature Survey'}
              </h3>
              <button
                type="button"
                onClick={() => setSurveyModalOpen(false)}
                className="rounded p-1 text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs text-muted">All fields are optional.</p>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="col-span-2 space-y-1">
                <span className="font-medium text-muted">Survey Title</span>
                <input
                  type="text"
                  value={surveyDraft.title}
                  onChange={(e) => setSurveyDraft({ ...surveyDraft, title: e.target.value })}
                  placeholder="Survey title"
                  className="mclm-input w-full px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-muted">Track</span>
                <select
                  value={surveyDraft.trackId}
                  onChange={(e) => setSurveyDraft({ ...surveyDraft, trackId: e.target.value })}
                  className="mclm-input w-full px-3 py-2"
                >
                  <option value="">Unassigned Track</option>
                  {tracks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name || t.id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-muted">Status</span>
                <select
                  value={surveyDraft.status}
                  onChange={(e) =>
                    setSurveyDraft({ ...surveyDraft, status: e.target.value as SurveyStatus })
                  }
                  className="mclm-input w-full px-3 py-2"
                >
                  {SURVEY_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-muted">Zotero Key</span>
                <input
                  type="text"
                  value={surveyDraft.zoteroKey}
                  onChange={(e) => setSurveyDraft({ ...surveyDraft, zoteroKey: e.target.value })}
                  placeholder="e.g. ji-survey-2025"
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-muted">Survey URL</span>
                <input
                  type="url"
                  value={surveyDraft.url}
                  onChange={(e) => setSurveyDraft({ ...surveyDraft, url: e.target.value })}
                  placeholder="https://arxiv.org/..."
                  className="mclm-input w-full px-3 py-2 font-mono"
                />
              </label>
              <label className="col-span-2 space-y-1">
                <span className="font-medium text-muted">Key Takeaways</span>
                <textarea
                  rows={4}
                  value={surveyDraft.takeaways}
                  onChange={(e) => setSurveyDraft({ ...surveyDraft, takeaways: e.target.value })}
                  placeholder="Core taxonomy, open gaps, benchmark datasets..."
                  className="mclm-input w-full p-3"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSurveyModalOpen(false)}
                className="rounded-lg border border-borderc px-3 py-1.5 text-xs font-medium text-ink"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-950"
              >
                Save Survey
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
