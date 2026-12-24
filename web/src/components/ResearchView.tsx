import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookMarked,
  Check,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit3,
  ExternalLink as ExternalLinkIcon,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FlaskConical,
  FolderInput,
  FolderKanban,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type {
  Paper,
  PaperStatus,
  ResearchSubTab,
  Survey,
  SurveyStatus,
  ThemeMode,
  Track,
} from '../types';
import { triggerFileDownload } from '../storage/backup';
import { downloadBibtex, downloadCsv, downloadMarkdown } from '../utils/documentExporters';
import { normalizeExternalUrl, uid } from '../utils/helpers';
import { filterAndRankPapersNlp } from '../utils/nlpSearch';
import { PaperDetailView } from './PaperDetailView';
import { ConfirmDeleteButton, DownloadMenuButton } from './ui/ActionDialogs';
import {
  ExpandableSearchInput,
  MagneticButton,
  OriginAwarePopover,
  ToggleSquashButton,
  VelocityTiltCard,
  useStaggerGrid,
} from './ui/MotionPrimitives';

interface ResearchViewProps {
  tracks: Track[];
  papers: Paper[];
  surveys: Survey[];
  theme: ThemeMode;
  readOnly?: boolean;
  selectedPaperId: string | null;
  onSelectPaper: (id: string | null) => void;
  onSaveTrack: (track: Track) => Promise<void>;
  onDeleteTrack: (id: string) => Promise<void>;
  onSavePaper: (paper: Paper) => Promise<Paper | void>;
  onDeletePaper: (id: string) => Promise<void>;
  onBulkUpdatePapers?: (
    ids: string[],
    patch: { trackId?: string; status?: PaperStatus }
  ) => Promise<void>;
  onBulkDuplicatePapers?: (newPapers: Paper[]) => Promise<void>;
  onBulkDeletePapers?: (ids: string[]) => Promise<void>;
  onSaveSurvey: (survey: Survey) => Promise<void>;
  onDeleteSurvey: (id: string) => Promise<void>;
  onBulkUpdateSurveys?: (
    ids: string[],
    patch: { trackId?: string; status?: SurveyStatus }
  ) => Promise<void>;
  onBulkDeleteSurveys?: (ids: string[]) => Promise<void>;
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

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

function buildPapersMarkdown(items: Paper[], trackMap: Map<string, Track>): string {
  const lines = [
    `# Selected Research Papers (${items.length})`,
    '',
    '| Code | Title | Track | Status | Venue | Benchmark | Runs |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const p of items) {
    const trackName = trackMap.get(p.trackId)?.name || 'Unassigned';
    lines.push(
      `| ${p.code || '—'} | ${(p.title || '(Untitled)').replace(/\|/g, '/')} | ${trackName.replace(/\|/g, '/')} | ${p.status} | ${(p.targetVenue || '—').replace(/\|/g, '/')} | ${(p.benchmarkName || '—').replace(/\|/g, '/')} | ${p.benchmark?.runs?.length || 0} |`
    );
  }
  lines.push('');
  for (const p of items) {
    lines.push(`## ${p.code ? `${p.code}: ` : ''}${p.title || '(Untitled Paper)'}`);
    lines.push(`- **Track:** ${trackMap.get(p.trackId)?.name || 'Unassigned'}`);
    lines.push(`- **Status:** ${p.status}`);
    if (p.targetVenue) lines.push(`- **Target Venue:** ${p.targetVenue}`);
    if (p.paperUrl) lines.push(`- **Paper URL:** ${p.paperUrl}`);
    if (p.benchmarkName) lines.push(`- **Benchmark:** ${p.benchmarkName}`);
    if (p.repoUrl) lines.push(`- **Repo:** ${p.repoUrl}`);
    if (p.colabUrl) lines.push(`- **Colab:** ${p.colabUrl}`);
    if (p.datasetNotes) lines.push(`\n**Dataset Notes**\n\n${p.datasetNotes}`);
    if (p.methodologyNotes) lines.push(`\n**Methodology Notes**\n\n${p.methodologyNotes}`);
    lines.push('');
  }
  return lines.join('\n');
}

function buildPapersCsv(items: Paper[], trackMap: Map<string, Track>): string {
  const header = [
    'Code',
    'Title',
    'Track',
    'Status',
    'Target Venue',
    'Paper URL',
    'Benchmark',
    'Runs',
    'Latest AUROC',
    'Latest F1',
    'Repo URL',
    'Colab URL',
  ];
  const rows = items.map((p) => {
    const runs = p.benchmark?.runs || [];
    const latest = runs.length > 0 ? runs[runs.length - 1] : null;
    return [
      p.code,
      p.title,
      trackMap.get(p.trackId)?.name || 'Unassigned',
      p.status,
      p.targetVenue,
      p.paperUrl,
      p.benchmarkName,
      runs.length,
      latest?.auroc_mean ?? '',
      latest?.f1_mean ?? '',
      p.repoUrl,
      p.colabUrl,
    ]
      .map(csvCell)
      .join(',');
  });
  return [header.map(csvCell).join(','), ...rows].join('\n');
}

function buildPapersBibtex(items: Paper[]): string {
  return items
    .map((p) => {
      const key = (p.bibtexKey || p.code || p.id)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');
      const year = p.year || new Date(p.updatedAt || Date.now()).getFullYear();
      const lines = [
        `@article{${key || 'paper'},`,
        `  title = {${p.title || 'Untitled Paper'}},`,
        ...(p.authors ? [`  author = {${p.authors}},`] : []),
        ...(p.targetVenue ? [`  journal = {${p.targetVenue}},`] : []),
        `  year = {${year}},`,
        ...(p.paperUrl ? [`  url = {${p.paperUrl}},`] : []),
        `}`,
      ];
      return lines.join('\n');
    })
    .join('\n\n');
}

function buildSurveysMarkdown(items: Survey[], trackMap: Map<string, Track>): string {
  const lines = [
    `# Selected Survey Collections (${items.length})`,
    '',
    '| Title | Track | Status | Zotero Key | URL |',
    '| --- | --- | --- | --- | --- |',
  ];
  for (const s of items) {
    lines.push(
      `| ${(s.title || '(Untitled)').replace(/\|/g, '/')} | ${(trackMap.get(s.trackId)?.name || 'Unassigned').replace(/\|/g, '/')} | ${s.status} | ${s.zoteroKey || '—'} | ${s.url || '—'} |`
    );
  }
  lines.push('');
  for (const s of items) {
    if (s.takeaways?.trim()) {
      lines.push(`## ${s.title || '(Untitled Survey)'}\n\n${s.takeaways}\n`);
    }
  }
  return lines.join('\n');
}

function buildSurveysCsv(items: Survey[], trackMap: Map<string, Track>): string {
  const header = ['Title', 'Track', 'Status', 'Zotero Key', 'URL', 'Takeaways'];
  const rows = items.map((s) =>
    [
      s.title,
      trackMap.get(s.trackId)?.name || 'Unassigned',
      s.status,
      s.zoteroKey,
      s.url,
      s.takeaways,
    ]
      .map(csvCell)
      .join(',')
  );
  return [header.map(csvCell).join(','), ...rows].join('\n');
}

interface BulkPickerOption {
  id: string;
  label: string;
  badge?: string;
}

const BulkPickerMenu: React.FC<{
  label: string;
  icon: React.ReactNode;
  header: string;
  options: BulkPickerOption[];
  disabled?: boolean;
  onSelect: (id: string) => void | Promise<void>;
}> = ({ label, icon, header, options, disabled = false, onSelect }) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <ToggleSquashButton
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-45"
      >
        {icon}
        <span>{label}</span>
      </ToggleSquashButton>

      <OriginAwarePopover
        open={open}
        onClose={() => setOpen(false)}
        origin="top left"
        className="absolute left-0 top-full mt-2 z-[80] w-60 max-h-72 overflow-y-auto rounded-xl border border-borderc bg-surface p-1.5 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-borderc px-2 py-1 mb-1">
          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-muted">
            {header}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="space-y-0.5">
          {options.map((opt) => (
            <button
              key={opt.id || '__empty__'}
              type="button"
              onClick={async () => {
                setOpen(false);
                await onSelect(opt.id);
              }}
              className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-ink transition hover:bg-surface-alt hover:text-primary"
            >
              <span className="truncate">{opt.label}</span>
              {opt.badge && (
                <span className="shrink-0 rounded border border-borderc bg-surface-alt px-1.5 py-0.5 font-mono text-[10px] text-muted">
                  {opt.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </OriginAwarePopover>
    </div>
  );
};

export const ResearchView: React.FC<ResearchViewProps> = ({
  tracks,
  papers,
  surveys,
  theme,
  readOnly = false,
  selectedPaperId,
  onSelectPaper,
  onSaveTrack,
  onDeleteTrack,
  onSavePaper,
  onDeletePaper,
  onBulkUpdatePapers,
  onBulkDuplicatePapers,
  onBulkDeletePapers,
  onSaveSurvey,
  onDeleteSurvey,
  onBulkUpdateSurveys,
  onBulkDeleteSurveys,
}) => {
  const [subTab, setSubTab] = useState<ResearchSubTab>('tracks');
  const [tracksVisible, setTracksVisible] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('mclm_pref_tracks_visible') !== '0';
    } catch {
      return true;
    }
  });
  const trackRowRef = useRef<HTMLDivElement>(null);
  const papersGridRef = useRef<HTMLDivElement>(null);

  const toggleTracksVisible = () => {
    setTracksVisible((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('mclm_pref_tracks_visible', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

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

  // Survey Collections filters & modal
  const [paperQuery, setPaperQuery] = useState('');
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

  // Bulk selection state — Papers
  const [paperSelectMode, setPaperSelectMode] = useState(false);
  const [selectedPaperIds, setSelectedPaperIds] = useState<string[]>([]);
  const lastClickedPaperIdxRef = useRef<number | null>(null);

  // Bulk selection state — Survey Collections
  const [surveySelectMode, setSurveySelectMode] = useState(false);
  const [selectedSurveyIds, setSelectedSurveyIds] = useState<string[]>([]);
  const lastClickedSurveyIdxRef = useRef<number | null>(null);

  // Bulk action progress / toast
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkFeedback, setBulkFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const feedbackTimerRef = useRef<number | null>(null);

  const showBulkFeedback = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setBulkFeedback({ kind, text });
    if (feedbackTimerRef.current) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setBulkFeedback(null), 3200);
  };

  const activePaper = useMemo(
    () => papers.find((p) => p.id === selectedPaperId) || null,
    [papers, selectedPaperId]
  );

  const trackMap = useMemo(() => {
    const map = new Map<string, Track>();
    tracks.forEach((t) => map.set(t.id, t));
    return map;
  }, [tracks]);

  const trackPapersBase = useMemo(
    () =>
      selectedTrackId === 'all'
        ? papers
        : papers.filter((p) => p.trackId === selectedTrackId),
    [papers, selectedTrackId]
  );

  const { papers: filteredPapers, matchedTerms: paperMatchedTerms } = useMemo(
    () => filterAndRankPapersNlp(trackPapersBase, paperQuery, trackMap),
    [trackPapersBase, paperQuery, trackMap]
  );

  useStaggerGrid(papersGridRef, [subTab, selectedTrackId, paperQuery, filteredPapers.length]);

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

  const selectedPaperIdSet = useMemo(() => new Set(selectedPaperIds), [selectedPaperIds]);
  const selectedPaperObjects = useMemo(
    () => papers.filter((p) => selectedPaperIdSet.has(p.id)),
    [papers, selectedPaperIdSet]
  );
  const allVisiblePapersSelected =
    filteredPapers.length > 0 && filteredPapers.every((p) => selectedPaperIdSet.has(p.id));

  const selectedSurveyIdSet = useMemo(() => new Set(selectedSurveyIds), [selectedSurveyIds]);
  const selectedSurveyObjects = useMemo(
    () => surveys.filter((s) => selectedSurveyIdSet.has(s.id)),
    [surveys, selectedSurveyIdSet]
  );
  const allVisibleSurveysSelected =
    filteredSurveys.length > 0 && filteredSurveys.every((s) => selectedSurveyIdSet.has(s.id));

  const togglePaperSelectMode = () => {
    setPaperSelectMode((prev) => {
      if (prev) {
        setSelectedPaperIds([]);
        lastClickedPaperIdxRef.current = null;
      }
      return !prev;
    });
  };

  const togglePaperSelection = (paperId: string, index: number, shiftKey: boolean) => {
    setSelectedPaperIds((prev) => {
      const next = new Set(prev);
      if (shiftKey && lastClickedPaperIdxRef.current !== null) {
        const [start, end] = [
          Math.min(lastClickedPaperIdxRef.current, index),
          Math.max(lastClickedPaperIdxRef.current, index),
        ];
        const shouldSelect = !next.has(paperId);
        for (let i = start; i <= end; i += 1) {
          const item = filteredPapers[i];
          if (!item) continue;
          if (shouldSelect) next.add(item.id);
          else next.delete(item.id);
        }
      } else if (next.has(paperId)) {
        next.delete(paperId);
      } else {
        next.add(paperId);
      }
      lastClickedPaperIdxRef.current = index;
      return Array.from(next);
    });
  };

  const toggleSelectAllVisiblePapers = () => {
    if (allVisiblePapersSelected) {
      const visibleSet = new Set(filteredPapers.map((p) => p.id));
      setSelectedPaperIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedPaperIds, ...filteredPapers.map((p) => p.id)]);
      setSelectedPaperIds(Array.from(merged));
    }
  };

  const runBulkPapersMove = async (targetTrackId: string) => {
    const ids = selectedPaperObjects.map((p) => p.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (onBulkUpdatePapers) {
        await onBulkUpdatePapers(ids, { trackId: targetTrackId });
      } else {
        await Promise.all(
          selectedPaperObjects.map((p) =>
            onSavePaper({ ...p, trackId: targetTrackId, updatedAt: new Date().toISOString() })
          )
        );
      }
      const trackLabel = targetTrackId
        ? trackMap.get(targetTrackId)?.name || targetTrackId
        : 'Unassigned Track';
      showBulkFeedback(`Moved ${ids.length} paper${ids.length === 1 ? '' : 's'} to ${trackLabel}`);
      setSelectedPaperIds([]);
    } catch (err) {
      showBulkFeedback(err instanceof Error ? err.message : 'Failed to move papers', 'err');
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkPapersStatus = async (status: PaperStatus) => {
    const ids = selectedPaperObjects.map((p) => p.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (onBulkUpdatePapers) {
        await onBulkUpdatePapers(ids, { status });
      } else {
        await Promise.all(
          selectedPaperObjects.map((p) =>
            onSavePaper({ ...p, status, updatedAt: new Date().toISOString() })
          )
        );
      }
      showBulkFeedback(`Set status to "${status}" for ${ids.length} paper${ids.length === 1 ? '' : 's'}`);
      setSelectedPaperIds([]);
    } catch (err) {
      showBulkFeedback(err instanceof Error ? err.message : 'Failed to update status', 'err');
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkPapersDuplicate = async () => {
    if (selectedPaperObjects.length === 0) return;
    setBulkBusy(true);
    try {
      const now = new Date().toISOString();
      const clones: Paper[] = selectedPaperObjects.map((p) => {
        const newId = uid('paper');
        return {
          ...p,
          id: newId,
          code: p.code ? `${p.code}-copy` : 'Paper-copy',
          title: p.title ? `${p.title} (Copy)` : '(Copy)',
          benchmark: {
            ...(p.benchmark || { runs: [] }),
            paper_id: newId,
            runs: Array.isArray(p.benchmark?.runs) ? p.benchmark.runs : [],
          },
          updatedAt: now,
        };
      });
      if (onBulkDuplicatePapers) {
        await onBulkDuplicatePapers(clones);
      } else {
        await Promise.all(clones.map((c) => onSavePaper(c)));
      }
      showBulkFeedback(`Duplicated ${clones.length} paper${clones.length === 1 ? '' : 's'} in DB`);
      setSelectedPaperIds([]);
    } catch (err) {
      showBulkFeedback(err instanceof Error ? err.message : 'Failed to duplicate papers', 'err');
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkPapersDelete = async () => {
    const ids = selectedPaperObjects.map((p) => p.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (onBulkDeletePapers) {
        await onBulkDeletePapers(ids);
      } else {
        await Promise.all(ids.map((id) => onDeletePaper(id)));
      }
      showBulkFeedback(`Deleted ${ids.length} paper${ids.length === 1 ? '' : 's'} from DB`);
      setSelectedPaperIds([]);
      setPaperSelectMode(false);
    } catch (err) {
      showBulkFeedback(err instanceof Error ? err.message : 'Failed to delete papers', 'err');
    } finally {
      setBulkBusy(false);
    }
  };

  const toggleSurveySelectMode = () => {
    setSurveySelectMode((prev) => {
      if (prev) {
        setSelectedSurveyIds([]);
        lastClickedSurveyIdxRef.current = null;
      }
      return !prev;
    });
  };

  const toggleSurveySelection = (surveyId: string, index: number, shiftKey: boolean) => {
    setSelectedSurveyIds((prev) => {
      const next = new Set(prev);
      if (shiftKey && lastClickedSurveyIdxRef.current !== null) {
        const [start, end] = [
          Math.min(lastClickedSurveyIdxRef.current, index),
          Math.max(lastClickedSurveyIdxRef.current, index),
        ];
        const shouldSelect = !next.has(surveyId);
        for (let i = start; i <= end; i += 1) {
          const item = filteredSurveys[i];
          if (!item) continue;
          if (shouldSelect) next.add(item.id);
          else next.delete(item.id);
        }
      } else if (next.has(surveyId)) {
        next.delete(surveyId);
      } else {
        next.add(surveyId);
      }
      lastClickedSurveyIdxRef.current = index;
      return Array.from(next);
    });
  };

  const toggleSelectAllVisibleSurveys = () => {
    if (allVisibleSurveysSelected) {
      const visibleSet = new Set(filteredSurveys.map((s) => s.id));
      setSelectedSurveyIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      const merged = new Set([...selectedSurveyIds, ...filteredSurveys.map((s) => s.id)]);
      setSelectedSurveyIds(Array.from(merged));
    }
  };

  const runBulkSurveysMove = async (targetTrackId: string) => {
    const ids = selectedSurveyObjects.map((s) => s.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (onBulkUpdateSurveys) {
        await onBulkUpdateSurveys(ids, { trackId: targetTrackId });
      } else {
        await Promise.all(
          selectedSurveyObjects.map((s) =>
            onSaveSurvey({ ...s, trackId: targetTrackId, updatedAt: new Date().toISOString() })
          )
        );
      }
      const trackLabel = targetTrackId
        ? trackMap.get(targetTrackId)?.name || targetTrackId
        : 'Unassigned Track';
      showBulkFeedback(`Moved ${ids.length} survey${ids.length === 1 ? '' : 's'} to ${trackLabel}`);
      setSelectedSurveyIds([]);
    } catch (err) {
      showBulkFeedback(err instanceof Error ? err.message : 'Failed to move surveys', 'err');
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkSurveysStatus = async (status: SurveyStatus) => {
    const ids = selectedSurveyObjects.map((s) => s.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (onBulkUpdateSurveys) {
        await onBulkUpdateSurveys(ids, { status });
      } else {
        await Promise.all(
          selectedSurveyObjects.map((s) =>
            onSaveSurvey({ ...s, status, updatedAt: new Date().toISOString() })
          )
        );
      }
      showBulkFeedback(`Set status to "${status}" for ${ids.length} survey${ids.length === 1 ? '' : 's'}`);
      setSelectedSurveyIds([]);
    } catch (err) {
      showBulkFeedback(err instanceof Error ? err.message : 'Failed to update status', 'err');
    } finally {
      setBulkBusy(false);
    }
  };

  const runBulkSurveysDelete = async () => {
    const ids = selectedSurveyObjects.map((s) => s.id);
    if (ids.length === 0) return;
    setBulkBusy(true);
    try {
      if (onBulkDeleteSurveys) {
        await onBulkDeleteSurveys(ids);
      } else {
        await Promise.all(ids.map((id) => onDeleteSurvey(id)));
      }
      showBulkFeedback(`Deleted ${ids.length} survey${ids.length === 1 ? '' : 's'} from DB`);
      setSelectedSurveyIds([]);
      setSurveySelectMode(false);
    } catch (err) {
      showBulkFeedback(err instanceof Error ? err.message : 'Failed to delete surveys', 'err');
    } finally {
      setBulkBusy(false);
    }
  };

  const moveTrackOptions: BulkPickerOption[] = useMemo(
    () => [
      ...sortedTracks.map((t) => ({
        id: t.id,
        label: t.name?.trim() || t.id,
        badge: `${papers.filter((p) => p.trackId === t.id).length}`,
      })),
      { id: '', label: 'Unassigned Track' },
    ],
    [sortedTracks, papers]
  );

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
      {/* Research Sub-Tabs with Tab Pill Glide */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-borderc pb-3">
        <div className="inline-flex items-center rounded-xl border border-borderc bg-surface-alt p-1 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('tracks')}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'tracks' ? 'text-white dark:text-slate-950' : 'text-muted hover:text-ink'
            }`}
          >
            {subTab === 'tracks' && (
              <motion.span
                layoutId="research-subtab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-primary shadow-sm"
              />
            )}
            <FolderKanban className="relative z-10 h-3.5 w-3.5" />
            <span className="relative z-10">Tracks &amp; Papers</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('surveys')}
            className={`relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              subTab === 'surveys' ? 'text-white dark:text-slate-950' : 'text-muted hover:text-ink'
            }`}
          >
            {subTab === 'surveys' && (
              <motion.span
                layoutId="research-subtab-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-lg bg-primary shadow-sm"
              />
            )}
            <BookMarked className="relative z-10 h-3.5 w-3.5" />
            <span className="relative z-10">Survey Collections</span>
            <span className="relative z-10 ml-1 rounded-full bg-black/15 dark:bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">
              {surveys.length}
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
                <MagneticButton
                  type="button"
                  onClick={() => openCreatePaperModal(selectedTrackId)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" /> New Paper
                </MagneticButton>
              </>
            ) : (
              <MagneticButton
                type="button"
                onClick={() => openSurveyModal()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 hover:opacity-90"
              >
                <Plus className="h-3.5 w-3.5" /> Add to Collections
              </MagneticButton>
            )}
          </div>
        )}
      </div>

      {subTab === 'tracks' ? (
        <div className="space-y-6">
          {/* Top Section: RESEARCH TRACKS — Collapsible Horizontal Scrollable & Rearrangeable Row */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2.5">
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
                <ToggleSquashButton
                  onClick={toggleTracksVisible}
                  aria-expanded={tracksVisible}
                  className="inline-flex items-center gap-1.5 rounded-full border border-borderc bg-surface px-2.5 py-0.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary"
                >
                  {tracksVisible ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-muted" />
                      <span>Hide Tracks</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 text-primary" />
                      <span>Show Tracks</span>
                    </>
                  )}
                </ToggleSquashButton>
                {!tracksVisible && selectedTrackId !== 'all' && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    Filtered: {trackMap.get(selectedTrackId)?.name || 'Selected Track'}
                    <button
                      type="button"
                      onClick={() => setSelectedTrackId('all')}
                      className="underline hover:opacity-80"
                    >
                      Clear
                    </button>
                  </span>
                )}
              </div>
              {tracksVisible && (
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
              )}
            </div>

            <AnimatePresence initial={false}>
              {tracksVisible && (
                <motion.div
                  key="tracks-carousel"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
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
                                  <ConfirmDeleteButton
                                    iconOnly
                                    itemTitle={track.name || 'Untitled Track'}
                                    itemType="track"
                                    title="Delete track"
                                    onConfirm={() => {
                                      if (selectedTrackId === track.id) setSelectedTrackId('all');
                                      return onDeleteTrack(track.id);
                                    }}
                                    className="rounded p-1 text-muted hover:bg-surface-alt hover:text-accent inline-flex items-center"
                                  />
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
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          {/* Bottom Section: Research Papers Grid with NLP Keyword Search Expand & Bulk Select */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Layers className="h-4 w-4 text-primary" />
                <h2 className="font-heading text-base font-bold text-ink">
                  {selectedTrackId === 'all'
                    ? 'All Research Papers'
                    : trackMap.get(selectedTrackId)?.name || 'Track Papers'}
                </h2>
                <span className="font-mono text-xs text-muted">
                  ({filteredPapers.length} items)
                </span>
                {paperMatchedTerms.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 font-mono text-[10px] font-semibold text-primary">
                    NLP: {paperMatchedTerms.slice(0, 3).join(', ')}
                    {paperMatchedTerms.length > 3 ? ` +${paperMatchedTerms.length - 3}` : ''}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!readOnly && (
                  <ToggleSquashButton
                    onClick={togglePaperSelectMode}
                    aria-pressed={paperSelectMode}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      paperSelectMode
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-borderc bg-surface text-ink hover:border-primary hover:text-primary'
                    }`}
                  >
                    {paperSelectMode ? (
                      <>
                        <X className="h-3.5 w-3.5" />
                        <span>Done</span>
                      </>
                    ) : (
                      <>
                        <CheckSquare className="h-3.5 w-3.5" />
                        <span>Select</span>
                      </>
                    )}
                  </ToggleSquashButton>
                )}

                <ExpandableSearchInput
                  value={paperQuery}
                  onChange={setPaperQuery}
                  ariaLabel="Search research papers with NLP"
                  placeholder="Search papers, topics, metrics..."
                />
              </div>
            </div>

            {/* Bulk Feedback Toast */}
            <AnimatePresence>
              {bulkFeedback && subTab === 'tracks' && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
                    bulkFeedback.kind === 'err'
                      ? 'border-accent/40 bg-accent/10 text-accent'
                      : 'border-positive/40 bg-positive/10 text-positive'
                  }`}
                >
                  <span>{bulkFeedback.text}</span>
                  <button
                    type="button"
                    onClick={() => setBulkFeedback(null)}
                    className="opacity-70 hover:opacity-100"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Papers Bulk Action Bar */}
            <AnimatePresence initial={false}>
              {!readOnly && paperSelectMode && (
                <motion.div
                  key="paper-bulk-bar"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="relative z-30 mclm-card border-primary/40 bg-primary/5 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-surface px-2.5 py-1 font-mono text-xs font-bold text-primary">
                      {bulkBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                      {selectedPaperObjects.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={toggleSelectAllVisiblePapers}
                      disabled={filteredPapers.length === 0 || bulkBusy}
                      className="rounded-lg border border-borderc bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-45"
                    >
                      {allVisiblePapersSelected
                        ? 'Deselect All'
                        : `Select All (${filteredPapers.length})`}
                    </button>
                    {selectedPaperObjects.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedPaperIds([])}
                        disabled={bulkBusy}
                        className="text-xs font-medium text-muted hover:text-ink underline"
                      >
                        Clear
                      </button>
                    )}
                    <span className="hidden sm:inline font-mono text-[10px] text-muted">
                      Tip: Shift+Click for range
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <BulkPickerMenu
                      label="Move to Track"
                      icon={<FolderInput className="h-3.5 w-3.5" />}
                      header="Move selected to track"
                      options={moveTrackOptions}
                      disabled={selectedPaperObjects.length === 0 || bulkBusy}
                      onSelect={runBulkPapersMove}
                    />

                    <BulkPickerMenu
                      label="Set Status"
                      icon={<Tag className="h-3.5 w-3.5" />}
                      header="Update status"
                      options={PAPER_STATUSES.map((st) => ({ id: st, label: st }))}
                      disabled={selectedPaperObjects.length === 0 || bulkBusy}
                      onSelect={(st) => runBulkPapersStatus(st as PaperStatus)}
                    />

                    <ToggleSquashButton
                      disabled={selectedPaperObjects.length === 0 || bulkBusy}
                      onClick={() => void runBulkPapersDuplicate()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-45"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Duplicate</span>
                    </ToggleSquashButton>

                    <DownloadMenuButton
                      disabled={selectedPaperObjects.length === 0 || bulkBusy}
                      buttonLabel="Download"
                      origin="top right"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-45"
                      options={[
                        {
                          id: 'papers-json',
                          label: 'Papers Backup JSON',
                          ext: '.json',
                          description: `${selectedPaperObjects.length} papers with benchmarks`,
                          onDownload: () => {
                            const blob = new Blob(
                              [JSON.stringify(selectedPaperObjects, null, 2)],
                              { type: 'application/json' }
                            );
                            triggerFileDownload(
                              blob,
                              `mclm_selected_papers_${selectedPaperObjects.length}.json`
                            );
                          },
                        },
                        {
                          id: 'papers-md',
                          label: 'Markdown Summary',
                          ext: '.md',
                          description: 'Table + paper notes',
                          onDownload: () =>
                            downloadMarkdown(
                              buildPapersMarkdown(selectedPaperObjects, trackMap),
                              `mclm_selected_papers_${selectedPaperObjects.length}.md`
                            ),
                        },
                        {
                          id: 'papers-csv',
                          label: 'Spreadsheet CSV',
                          ext: '.csv',
                          description: 'Metrics & links matrix',
                          onDownload: () =>
                            downloadCsv(
                              buildPapersCsv(selectedPaperObjects, trackMap),
                              `mclm_selected_papers_${selectedPaperObjects.length}.csv`
                            ),
                        },
                        {
                          id: 'papers-bib',
                          label: 'BibTeX Citations',
                          ext: '.bib',
                          description: 'Ready for Overleaf / LM-Studio',
                          onDownload: () =>
                            downloadBibtex(
                              buildPapersBibtex(selectedPaperObjects),
                              `mclm_selected_papers_${selectedPaperObjects.length}.bib`
                            ),
                        },
                      ]}
                    />

                    {selectedPaperObjects.length > 0 && !bulkBusy && (
                      <ConfirmDeleteButton
                        label={`Delete (${selectedPaperObjects.length})`}
                        itemTitle={`${selectedPaperObjects.length} selected paper${
                          selectedPaperObjects.length === 1 ? '' : 's'
                        }`}
                        itemType="selected papers"
                        description={`You are about to permanently delete ${selectedPaperObjects.length} selected paper${
                          selectedPaperObjects.length === 1 ? '' : 's'
                        } from Supabase. Press and hold to confirm.`}
                        title="Delete selected papers"
                        onConfirm={runBulkPapersDelete}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20"
                      />
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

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
              <div
                ref={papersGridRef}
                className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
              >
                {filteredPapers.map((paper, idx) => {
                  const track = trackMap.get(paper.trackId);
                  const runCount = paper.benchmark?.runs?.length || 0;
                  const latestRun = runCount > 0 ? paper.benchmark.runs[runCount - 1] : null;
                  const isChecked = selectedPaperIdSet.has(paper.id);

                  return (
                    <VelocityTiltCard
                      key={paper.id}
                      onClick={(e) => {
                        if (paperSelectMode && !readOnly) {
                          togglePaperSelection(paper.id, idx, e.shiftKey);
                        } else {
                          onSelectPaper(paper.id);
                        }
                      }}
                      className={`mclm-card group cursor-pointer p-4 transition-colors flex flex-col justify-between gap-3 ${
                        paperSelectMode && isChecked
                          ? 'border-2 border-primary bg-primary/5 ring-1 ring-primary/20'
                          : 'hover:border-primary'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {paperSelectMode && !readOnly && (
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={isChecked}
                                aria-label={`Select ${paper.title || paper.code || 'paper'}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  togglePaperSelection(paper.id, idx, e.shiftKey);
                                }}
                                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${
                                  isChecked
                                    ? 'border-primary bg-primary text-white dark:text-slate-950'
                                    : 'border-borderc bg-surface hover:border-primary'
                                }`}
                              >
                                {isChecked && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                              </button>
                            )}
                            <span className="rounded-md border border-borderc bg-surface-alt px-2 py-0.5 font-mono text-[11px] font-semibold text-ink">
                              {paper.code?.trim() || 'Paper'}
                            </span>
                          </div>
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
                          {paperSelectMode && !readOnly
                            ? isChecked
                              ? 'Selected'
                              : 'Select'
                            : 'Open →'}
                        </span>
                      </div>
                    </VelocityTiltCard>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Survey Collections */
        <div className="space-y-4">
          <div className="mclm-card flex flex-wrap items-center justify-between gap-3 p-4">
            <ExpandableSearchInput
              value={surveyQuery}
              onChange={setSurveyQuery}
              ariaLabel="Search survey collections"
              placeholder="Search survey collections..."
            />

            <div className="flex flex-wrap items-center gap-2">
              {!readOnly && (
                <ToggleSquashButton
                  onClick={toggleSurveySelectMode}
                  aria-pressed={surveySelectMode}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    surveySelectMode
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-borderc bg-surface text-ink hover:border-primary hover:text-primary'
                  }`}
                >
                  {surveySelectMode ? (
                    <>
                      <X className="h-3.5 w-3.5" />
                      <span>Done</span>
                    </>
                  ) : (
                    <>
                      <CheckSquare className="h-3.5 w-3.5" />
                      <span>Select</span>
                    </>
                  )}
                </ToggleSquashButton>
              )}

              <select
                value={surveyTrackFilter}
                onChange={(e) => setSurveyTrackFilter(e.target.value)}
                className="mclm-input px-3 py-1.5 text-xs"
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
                className="mclm-input px-3 py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                {SURVEY_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Bulk Feedback Toast — Surveys */}
          <AnimatePresence>
            {bulkFeedback && subTab === 'surveys' && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
                  bulkFeedback.kind === 'err'
                    ? 'border-accent/40 bg-accent/10 text-accent'
                    : 'border-positive/40 bg-positive/10 text-positive'
                }`}
              >
                <span>{bulkFeedback.text}</span>
                <button
                  type="button"
                  onClick={() => setBulkFeedback(null)}
                  className="opacity-70 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Survey Bulk Action Bar */}
          <AnimatePresence initial={false}>
            {!readOnly && surveySelectMode && (
              <motion.div
                key="survey-bulk-bar"
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-30 mclm-card border-primary/40 bg-primary/5 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-surface px-2.5 py-1 font-mono text-xs font-bold text-primary">
                    {bulkBusy && <Loader2 className="h-3 w-3 animate-spin" />}
                    {selectedSurveyObjects.length} selected
                  </span>
                  <button
                    type="button"
                    onClick={toggleSelectAllVisibleSurveys}
                    disabled={filteredSurveys.length === 0 || bulkBusy}
                    className="rounded-lg border border-borderc bg-surface px-2.5 py-1 text-xs font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-45"
                  >
                    {allVisibleSurveysSelected
                      ? 'Deselect All'
                      : `Select All (${filteredSurveys.length})`}
                  </button>
                  {selectedSurveyObjects.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedSurveyIds([])}
                      disabled={bulkBusy}
                      className="text-xs font-medium text-muted hover:text-ink underline"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <BulkPickerMenu
                    label="Move to Track"
                    icon={<FolderInput className="h-3.5 w-3.5" />}
                    header="Move selected to track"
                    options={moveTrackOptions}
                    disabled={selectedSurveyObjects.length === 0 || bulkBusy}
                    onSelect={runBulkSurveysMove}
                  />

                  <BulkPickerMenu
                    label="Set Status"
                    icon={<Tag className="h-3.5 w-3.5" />}
                    header="Update status"
                    options={SURVEY_STATUSES.map((st) => ({ id: st, label: st }))}
                    disabled={selectedSurveyObjects.length === 0 || bulkBusy}
                    onSelect={(st) => runBulkSurveysStatus(st as SurveyStatus)}
                  />

                  <DownloadMenuButton
                    disabled={selectedSurveyObjects.length === 0 || bulkBusy}
                    buttonLabel="Download"
                    origin="top right"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-borderc bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink hover:border-primary hover:text-primary disabled:opacity-45"
                    options={[
                      {
                        id: 'surveys-json',
                        label: 'Surveys JSON',
                        ext: '.json',
                        description: `${selectedSurveyObjects.length} survey items`,
                        onDownload: () => {
                          const blob = new Blob(
                            [JSON.stringify(selectedSurveyObjects, null, 2)],
                            { type: 'application/json' }
                          );
                          triggerFileDownload(
                            blob,
                            `mclm_selected_surveys_${selectedSurveyObjects.length}.json`
                          );
                        },
                      },
                      {
                        id: 'surveys-md',
                        label: 'Markdown Summary',
                        ext: '.md',
                        description: 'Table + takeaways',
                        onDownload: () =>
                          downloadMarkdown(
                            buildSurveysMarkdown(selectedSurveyObjects, trackMap),
                            `mclm_selected_surveys_${selectedSurveyObjects.length}.md`
                          ),
                      },
                      {
                        id: 'surveys-csv',
                        label: 'Spreadsheet CSV',
                        ext: '.csv',
                        description: 'Tabular export',
                        onDownload: () =>
                          downloadCsv(
                            buildSurveysCsv(selectedSurveyObjects, trackMap),
                            `mclm_selected_surveys_${selectedSurveyObjects.length}.csv`
                          ),
                      },
                    ]}
                  />

                  {selectedSurveyObjects.length > 0 && !bulkBusy && (
                    <ConfirmDeleteButton
                      label={`Delete (${selectedSurveyObjects.length})`}
                      itemTitle={`${selectedSurveyObjects.length} selected survey${
                        selectedSurveyObjects.length === 1 ? '' : 's'
                      }`}
                      itemType="selected surveys"
                      description={`You are about to permanently delete ${selectedSurveyObjects.length} selected survey item${
                        selectedSurveyObjects.length === 1 ? '' : 's'
                      } from Supabase. Press and hold to confirm.`}
                      title="Delete selected surveys"
                      onConfirm={runBulkSurveysDelete}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-2.5 py-1.5 text-xs font-semibold text-accent hover:bg-accent/20"
                    />
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mclm-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-borderc bg-surface-alt text-[11px] uppercase tracking-wider text-muted">
                <tr>
                  {!readOnly && surveySelectMode && (
                    <th className="w-10 px-3 py-3 text-center">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={allVisibleSurveysSelected}
                        aria-label="Select all visible surveys"
                        onClick={toggleSelectAllVisibleSurveys}
                        className={`mx-auto flex h-5 w-5 items-center justify-center rounded border-2 transition ${
                          allVisibleSurveysSelected
                            ? 'border-primary bg-primary text-white dark:text-slate-950'
                            : 'border-borderc bg-surface hover:border-primary'
                        }`}
                      >
                        {allVisibleSurveysSelected && <Check className="h-3 w-3 stroke-[3]" />}
                      </button>
                    </th>
                  )}
                  <th className="px-4 py-3">Survey Collection Item</th>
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
                    <td
                      colSpan={readOnly ? 5 : surveySelectMode ? 7 : 6}
                      className="px-4 py-8 text-center text-muted"
                    >
                      No matching items in Survey Collections.
                    </td>
                  </tr>
                ) : (
                  filteredSurveys.map((survey, idx) => {
                    const isChecked = selectedSurveyIdSet.has(survey.id);
                    return (
                    <tr
                      key={survey.id}
                      onClick={(e) => {
                        if (!readOnly && surveySelectMode) {
                          toggleSurveySelection(survey.id, idx, e.shiftKey);
                        }
                      }}
                      className={`align-top transition ${
                        !readOnly && surveySelectMode
                          ? isChecked
                            ? 'bg-primary/5 hover:bg-primary/10 cursor-pointer'
                            : 'hover:bg-surface-alt/60 cursor-pointer'
                          : 'hover:bg-surface-alt/50'
                      }`}
                    >
                      {!readOnly && surveySelectMode && (
                        <td className="w-10 px-3 py-3 text-center">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            aria-label={`Select ${survey.title || 'survey'}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSurveySelection(survey.id, idx, e.shiftKey);
                            }}
                            className={`mx-auto flex h-5 w-5 items-center justify-center rounded border-2 transition ${
                              isChecked
                                ? 'border-primary bg-primary text-white dark:text-slate-950'
                                : 'border-borderc bg-surface hover:border-primary'
                            }`}
                          >
                            {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                          </button>
                        </td>
                      )}
                      <td className="px-4 py-3 max-w-xs">
                        <div className="font-semibold text-ink">
                          {survey.title?.trim() || '(Untitled Survey)'}
                        </div>
                        {survey.url?.trim() && (
                          <a
                            href={normalizeExternalUrl(survey.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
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
                      <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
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
                        <td
                          className="px-4 py-3 text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openSurveyModal(survey)}
                              className="rounded p-1.5 text-muted hover:bg-surface-alt hover:text-primary"
                              title="Edit survey"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <ConfirmDeleteButton
                              iconOnly
                              itemTitle={survey.title || 'Untitled Survey Item'}
                              itemType="survey item"
                              title="Delete survey item"
                              onConfirm={() => onDeleteSurvey(survey.id)}
                              className="rounded p-1.5 text-muted hover:bg-surface-alt hover:text-accent inline-flex items-center"
                            />
                          </div>
                        </td>
                      )}
                    </tr>
                    );
                  })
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
                {editingSurvey ? 'Edit Survey Collection Item' : 'Add to Survey Collections'}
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
