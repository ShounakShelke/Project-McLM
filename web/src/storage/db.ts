import { createStarterSeed } from '../data/seed';
import type {
  AppMode,
  BenchmarkSuite,
  ExternalLink,
  LibraryCategory,
  LibraryDocument,
  LibraryFormat,
  LiteratureDraft,
  Paper,
  PaperStatus,
  StudioFile,
  Survey,
  SurveyStatus,
  ThemeMode,
  Track,
  WorkspaceData,
} from '../types';
import { supabase } from './supabaseClient';

interface TrackRow {
  id: string;
  name: string;
  description: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

interface PaperRow {
  id: string;
  track_id: string;
  code: string;
  title: string;
  status: string;
  target_venue: string;
  paper_url: string;
  benchmark_name: string;
  benchmark_url: string;
  repo_url: string;
  colab_url: string;
  drive_url: string;
  github_url: string;
  overleaf_url: string;
  dataset_notes: string;
  methodology_notes: string;
  links: ExternalLink[] | null;
  benchmark: BenchmarkSuite | null;
  updated_at: string;
}

interface SurveyRow {
  id: string;
  track_id: string;
  title: string;
  url: string;
  status: string;
  zotero_key: string;
  takeaways: string;
  updated_at: string;
}

function mapTrackFromRow(r: TrackRow): Track {
  return {
    id: r.id,
    name: r.name ?? '',
    description: r.description ?? '',
    isActive: Boolean(r.is_active),
    order: r.sort_order ?? 0,
    createdAt: r.created_at ?? '',
  };
}

function mapTrackToRow(t: Track): TrackRow {
  return {
    id: t.id,
    name: t.name || '',
    description: t.description || '',
    is_active: Boolean(t.isActive),
    sort_order: t.order ?? 0,
    created_at: t.createdAt || new Date().toISOString(),
  };
}

function mapPaperFromRow(r: PaperRow): Paper {
  return {
    id: r.id,
    trackId: r.track_id ?? '',
    code: r.code ?? '',
    title: r.title ?? '',
    status: (r.status || 'Literature Review') as PaperStatus,
    targetVenue: r.target_venue ?? '',
    paperUrl: r.paper_url ?? '',
    benchmarkName: r.benchmark_name ?? '',
    benchmarkUrl: r.benchmark_url ?? '',
    repoUrl: r.repo_url ?? '',
    colabUrl: r.colab_url ?? '',
    driveUrl: r.drive_url ?? '',
    githubUrl: r.github_url ?? '',
    overleafUrl: r.overleaf_url ?? '',
    datasetNotes: r.dataset_notes ?? '',
    methodologyNotes: r.methodology_notes ?? '',
    links: Array.isArray(r.links) ? r.links : [],
    benchmark: r.benchmark && Array.isArray(r.benchmark.runs) ? r.benchmark : { runs: [] },
    updatedAt: r.updated_at ?? '',
  };
}

function sanitizeNum(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function sanitizeBenchmarkSuite(b: BenchmarkSuite | null | undefined): BenchmarkSuite {
  if (!b || !Array.isArray(b.runs)) return { runs: [] };
  return {
    ...b,
    seeds: Array.isArray(b.seeds)
      ? b.seeds.map((s) => Number(s)).filter((n) => Number.isFinite(n))
      : [],
    samples_raw: sanitizeNum(b.samples_raw),
    samples_audited: sanitizeNum(b.samples_audited),
    samples_removed: sanitizeNum(b.samples_removed),
    bootstrap_iterations: sanitizeNum(b.bootstrap_iterations),
    runs: b.runs.map((r, idx) => ({
      id: r.id || `run-${Date.now()}-${idx}`,
      name: String(r.name || `Run ${idx + 1}`),
      auroc_mean: sanitizeNum(r.auroc_mean),
      auroc_std: sanitizeNum(r.auroc_std),
      f1_mean: sanitizeNum(r.f1_mean),
      f1_std: sanitizeNum(r.f1_std),
      precision: sanitizeNum(r.precision),
      recall: sanitizeNum(r.recall),
      latency_ms: sanitizeNum(r.latency_ms),
      p_value_vs_baseline: sanitizeNum(r.p_value_vs_baseline),
      notes: typeof r.notes === 'string' ? r.notes : '',
    })),
  };
}

function mapPaperToRow(p: Paper): PaperRow {
  return {
    id: p.id,
    track_id: p.trackId || '',
    code: p.code || '',
    title: p.title || '',
    status: p.status || 'Literature Review',
    target_venue: p.targetVenue || '',
    paper_url: p.paperUrl || '',
    benchmark_name: p.benchmarkName || '',
    benchmark_url: p.benchmarkUrl || '',
    repo_url: p.repoUrl || '',
    colab_url: p.colabUrl || '',
    drive_url: p.driveUrl || '',
    github_url: p.githubUrl || '',
    overleaf_url: p.overleafUrl || '',
    dataset_notes: p.datasetNotes || '',
    methodology_notes: p.methodologyNotes || '',
    links: p.links || [],
    benchmark: sanitizeBenchmarkSuite(p.benchmark),
    updated_at: p.updatedAt || new Date().toISOString(),
  };
}

function mapSurveyFromRow(r: SurveyRow): Survey {
  return {
    id: r.id,
    trackId: r.track_id ?? '',
    title: r.title ?? '',
    url: r.url ?? '',
    status: (r.status || 'To Read') as SurveyStatus,
    zoteroKey: r.zotero_key ?? '',
    takeaways: r.takeaways ?? '',
    updatedAt: r.updated_at ?? '',
  };
}

function mapSurveyToRow(s: Survey): SurveyRow {
  return {
    id: s.id,
    track_id: s.trackId || '',
    title: s.title || '',
    url: s.url || '',
    status: s.status || 'To Read',
    zotero_key: s.zoteroKey || '',
    takeaways: s.takeaways || '',
    updated_at: s.updatedAt || new Date().toISOString(),
  };
}

export async function initAndLoadWorkspace(): Promise<WorkspaceData> {
  const [tracksRes, papersRes, surveysRes] = await Promise.all([
    supabase.from('tracks').select('*').order('sort_order', { ascending: true }),
    supabase.from('papers').select('*').order('updated_at', { ascending: false }),
    supabase.from('surveys').select('*').order('updated_at', { ascending: false }),
  ]);

  if (tracksRes.error) throw tracksRes.error;
  if (papersRes.error) throw papersRes.error;
  if (surveysRes.error) throw surveysRes.error;

  return {
    tracks: (tracksRes.data as TrackRow[]).map(mapTrackFromRow),
    papers: (papersRes.data as PaperRow[]).map(mapPaperFromRow),
    surveys: (surveysRes.data as SurveyRow[]).map(mapSurveyFromRow),
  };
}

export async function replaceWorkspaceData(data: WorkspaceData): Promise<void> {
  // Clear existing rows cleanly (does NOT touch literature_drafts or library_documents)
  const delResults = await Promise.all([
    supabase.from('papers').delete().neq('id', ''),
    supabase.from('surveys').delete().neq('id', ''),
    supabase.from('tracks').delete().neq('id', ''),
  ]);
  for (const r of delResults) {
    if (r.error) throw r.error;
  }

  if (data.tracks.length > 0) {
    const { error } = await supabase.from('tracks').upsert(data.tracks.map(mapTrackToRow));
    if (error) throw error;
  }
  if (data.papers.length > 0) {
    const { error } = await supabase.from('papers').upsert(data.papers.map(mapPaperToRow));
    if (error) throw error;
  }
  if (data.surveys.length > 0) {
    const { error } = await supabase.from('surveys').upsert(data.surveys.map(mapSurveyToRow));
    if (error) throw error;
  }
}

export async function resetToStarterSeed(): Promise<WorkspaceData> {
  const starter = createStarterSeed();
  await replaceWorkspaceData(starter);
  return starter;
}

export async function putTrack(track: Track): Promise<void> {
  const { data, error } = await supabase
    .from('tracks')
    .upsert(mapTrackToRow(track), { onConflict: 'id' })
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Track was not saved. Ensure you are signed in as Admin.');
  }
}

export async function removeTrack(id: string): Promise<void> {
  const { error } = await supabase.from('tracks').delete().eq('id', id);
  if (error) throw error;
}

export async function putPaper(paper: Paper): Promise<void> {
  const row = mapPaperToRow(paper);
  const { data, error } = await supabase
    .from('papers')
    .upsert(row, { onConflict: 'id' })
    .select('id, benchmark');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Paper was not saved. Ensure you are signed in as Admin.');
  }
}

export async function updatePaperBenchmark(
  paperId: string,
  benchmark: BenchmarkSuite,
  updatedAt = new Date().toISOString()
): Promise<BenchmarkSuite> {
  const clean = sanitizeBenchmarkSuite(benchmark);
  const { data, error } = await supabase
    .from('papers')
    .update({ benchmark: clean, updated_at: updatedAt })
    .eq('id', paperId)
    .select('id, benchmark');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error(
      'Benchmark JSON was not saved to Supabase. Ensure you are signed in as Admin and this paper exists in the database.'
    );
  }
  const saved = (data[0] as { benchmark?: BenchmarkSuite }).benchmark;
  return saved && Array.isArray(saved.runs) ? saved : clean;
}

export async function removePaper(id: string): Promise<void> {
  const { error } = await supabase.from('papers').delete().eq('id', id);
  if (error) throw error;
}

export async function putSurvey(survey: Survey): Promise<void> {
  const { data, error } = await supabase
    .from('surveys')
    .upsert(mapSurveyToRow(survey), { onConflict: 'id' })
    .select('id');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Survey was not saved. Ensure you are signed in as Admin.');
  }
}

export async function removeSurvey(id: string): Promise<void> {
  const { error } = await supabase.from('surveys').delete().eq('id', id);
  if (error) throw error;
}

export async function readLegacyIndexedDbWorkspace(): Promise<WorkspaceData | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    if (typeof indexedDB.databases === 'function') {
      const dbs = await indexedDB.databases();
      if (!dbs.some((d) => d.name === 'mclm_workspace_db')) return null;
    }
    return await new Promise<WorkspaceData | null>((resolve) => {
      const req = indexedDB.open('mclm_workspace_db');
      req.onerror = () => resolve(null);
      req.onupgradeneeded = () => {
        // Did not exist before
        req.transaction?.abort();
        resolve(null);
      };
      req.onsuccess = () => {
        const db = req.result;
        const stores = ['tracks', 'papers', 'surveys'];
        if (!stores.every((s) => db.objectStoreNames.contains(s))) {
          db.close();
          resolve(null);
          return;
        }
        const tx = db.transaction(stores, 'readonly');
        const out: WorkspaceData = { tracks: [], papers: [], surveys: [] };
        tx.objectStore('tracks').getAll().onsuccess = (e) => {
          out.tracks = ((e.target as IDBRequest).result as Track[]) || [];
        };
        tx.objectStore('papers').getAll().onsuccess = (e) => {
          out.papers = ((e.target as IDBRequest).result as Paper[]) || [];
        };
        tx.objectStore('surveys').getAll().onsuccess = (e) => {
          out.surveys = ((e.target as IDBRequest).result as Survey[]) || [];
        };
        tx.oncomplete = () => {
          db.close();
          const hasAny =
            out.tracks.length > 0 ||
            out.papers.length > 0 ||
            out.surveys.length > 0;
          resolve(hasAny ? out : null);
        };
        tx.onerror = () => {
          db.close();
          resolve(null);
        };
      };
    });
  } catch {
    return null;
  }
}

export async function clearLegacyIndexedDbWorkspace(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  await new Promise<void>((resolve) => {
    const req = indexedDB.deleteDatabase('mclm_workspace_db');
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
    req.onblocked = () => resolve();
  });
}

export function getPreference<T extends string>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(`mclm_pref_${key}`);
    return raw ? (raw as T) : fallback;
  } catch {
    return fallback;
  }
}

export function setPreference(key: string, value: ThemeMode | AppMode | string): void {
  try {
    window.localStorage.setItem(`mclm_pref_${key}`, value);
  } catch {
    // Ignore storage quota errors
  }
}

// ============================================================================
// Project McLM v2.1: Studio Drafts & Library Documents
// Uses Supabase tables (`literature_drafts`, `library_documents`) with
// graceful automatic localStorage fallback if migration v2 has not been run.
// ============================================================================

const DRAFTS_LS_KEY = 'mclm_v2_literature_drafts';
const LIBRARY_LS_KEY = 'mclm_v2_library_documents';
const PAPER_META_LS_KEY = 'mclm_v2_paper_meta_overlay';

interface DraftRow {
  id: string;
  track_id: string;
  title: string;
  subtitle: string;
  author: string;
  target_venue: string;
  paper_ids: string[] | null;
  survey_ids: string[] | null;
  markdown_content: string;
  latex_content: string;
  bibtex_content: string;
  files: StudioFile[] | null;
  layout_mode: string;
  status: string;
  tags: string[] | null;
  created_at: string;
  updated_at: string;
}

interface LibraryDocRow {
  id: string;
  track_id: string;
  filename: string;
  title: string;
  category: string;
  format: string;
  content: string;
  tags: string[] | null;
  summary: string;
  created_at: string;
  updated_at: string;
}

function readLs<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeLs<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

function mapDraftFromRow(r: DraftRow): LiteratureDraft {
  return {
    id: r.id,
    trackId: r.track_id || 'track-1',
    title: r.title || 'Untitled Draft',
    subtitle: r.subtitle || '',
    author: r.author || 'Shounak Shelke',
    targetVenue: r.target_venue || 'EMNLP / ACL Findings',
    paperIds: Array.isArray(r.paper_ids) ? r.paper_ids : [],
    surveyIds: Array.isArray(r.survey_ids) ? r.survey_ids : [],
    markdownContent: r.markdown_content || '',
    latexContent: r.latex_content || '',
    bibtexContent: r.bibtex_content || '',
    files: Array.isArray(r.files) ? r.files : [],
    layoutMode: r.layout_mode === 'onecolumn' ? 'onecolumn' : 'twocolumn',
    status: (r.status === 'In Review' || r.status === 'Final' ? r.status : 'Draft'),
    tags: Array.isArray(r.tags) ? r.tags : [],
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || new Date().toISOString(),
  };
}

function mapDraftToRow(d: LiteratureDraft): DraftRow {
  return {
    id: d.id,
    track_id: d.trackId || 'track-1',
    title: d.title || 'Untitled Draft',
    subtitle: d.subtitle || '',
    author: d.author || 'Shounak Shelke',
    target_venue: d.targetVenue || 'EMNLP / ACL Findings',
    paper_ids: d.paperIds || [],
    survey_ids: d.surveyIds || [],
    markdown_content: d.markdownContent || '',
    latex_content: d.latexContent || '',
    bibtex_content: d.bibtexContent || '',
    files: d.files || [],
    layout_mode: d.layoutMode || 'twocolumn',
    status: d.status || 'Draft',
    tags: d.tags || [],
    created_at: d.createdAt || new Date().toISOString(),
    updated_at: d.updatedAt || new Date().toISOString(),
  };
}

function normalizeLibraryFormat(raw: string, filename = ''): LibraryFormat {
  const lower = (raw || '').toLowerCase();
  if (lower === 'latex' || lower === 'tex' || filename.toLowerCase().endsWith('.tex')) return 'latex';
  if (lower === 'pdf' || filename.toLowerCase().endsWith('.pdf')) return 'pdf';
  if (lower === 'docx' || filename.toLowerCase().endsWith('.docx')) return 'docx';
  return 'markdown';
}

function mapLibraryDocFromRow(r: LibraryDocRow): LibraryDocument {
  const format = normalizeLibraryFormat(r.format, r.filename);
  return {
    id: r.id,
    trackId: r.track_id || 'track-1',
    filename: r.filename || 'document.md',
    title: r.title || r.filename || 'Untitled',
    category: (r.category || 'Report') as LibraryCategory,
    format,
    editableFormat: format === 'latex' ? 'latex' : format === 'markdown' ? 'markdown' : undefined,
    content: r.content || '',
    tags: Array.isArray(r.tags) ? r.tags : [],
    summary: r.summary || '',
    createdAt: r.created_at || new Date().toISOString(),
    updatedAt: r.updated_at || new Date().toISOString(),
  };
}

function mapLibraryDocToRow(doc: LibraryDocument): LibraryDocRow {
  return {
    id: doc.id,
    track_id: doc.trackId || 'track-1',
    filename: doc.filename,
    title: doc.title,
    category: doc.category,
    format: doc.format,
    content: doc.content,
    tags: doc.tags || [],
    summary: doc.summary || '',
    created_at: doc.createdAt || new Date().toISOString(),
    updated_at: doc.updatedAt || new Date().toISOString(),
  };
}

export async function listLiteratureDrafts(): Promise<LiteratureDraft[]> {
  const local = readLs<LiteratureDraft>(DRAFTS_LS_KEY);
  try {
    const { data, error } = await supabase
      .from('literature_drafts')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) return local;
    const remote = (data as DraftRow[]).map(mapDraftFromRow);
    if (remote.length > 0) {
      writeLs(DRAFTS_LS_KEY, remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

export async function putLiteratureDraft(draft: LiteratureDraft): Promise<void> {
  const local = readLs<LiteratureDraft>(DRAFTS_LS_KEY);
  const idx = local.findIndex((d) => d.id === draft.id);
  const next = idx >= 0 ? local.map((d) => (d.id === draft.id ? draft : d)) : [draft, ...local];
  writeLs(DRAFTS_LS_KEY, next);
  try {
    await supabase.from('literature_drafts').upsert(mapDraftToRow(draft), { onConflict: 'id' });
  } catch {
    // Graceful localStorage fallback when table isn't migrated yet
  }
}

export async function removeLiteratureDraft(id: string): Promise<void> {
  const local = readLs<LiteratureDraft>(DRAFTS_LS_KEY).filter((d) => d.id !== id);
  writeLs(DRAFTS_LS_KEY, local);
  try {
    await supabase.from('literature_drafts').delete().eq('id', id);
  } catch {
    // Graceful localStorage fallback
  }
}

export async function listLibraryDocuments(): Promise<LibraryDocument[]> {
  const local = readLs<LibraryDocument>(LIBRARY_LS_KEY);
  try {
    const { data, error } = await supabase
      .from('library_documents')
      .select('*')
      .order('updated_at', { ascending: false });
    if (error) return local;
    const remote = (data as LibraryDocRow[]).map(mapLibraryDocFromRow);
    if (remote.length > 0) {
      writeLs(LIBRARY_LS_KEY, remote);
      return remote;
    }
    return local;
  } catch {
    return local;
  }
}

export async function putLibraryDocument(doc: LibraryDocument): Promise<void> {
  const local = readLs<LibraryDocument>(LIBRARY_LS_KEY);
  const idx = local.findIndex((d) => d.id === doc.id);
  const next = idx >= 0 ? local.map((d) => (d.id === doc.id ? doc : d)) : [doc, ...local];
  writeLs(LIBRARY_LS_KEY, next);
  try {
    await supabase.from('library_documents').upsert(mapLibraryDocToRow(doc), { onConflict: 'id' });
  } catch {
    // Graceful localStorage fallback
  }
}

export async function removeLibraryDocument(id: string): Promise<void> {
  const local = readLs<LibraryDocument>(LIBRARY_LS_KEY).filter((d) => d.id !== id);
  writeLs(LIBRARY_LS_KEY, local);
  try {
    await supabase.from('library_documents').delete().eq('id', id);
  } catch {
    // Graceful localStorage fallback
  }
}

export function savePaperMetaOverlay(papers: Paper[]): void {
  try {
    const map: Record<string, Partial<Paper>> = {};
    for (const p of papers) {
      map[p.id] = {
        bucket: p.bucket,
        year: p.year,
        authors: p.authors,
        coreSignal: p.coreSignal,
        externalKb: p.externalKb,
        computeAccess: p.computeAccess,
        datasetsUsed: p.datasetsUsed,
        mainMetric: p.mainMetric,
        keyLimitation: p.keyLimitation,
        researchGap: p.researchGap,
        bibtexKey: p.bibtexKey,
        isTopMrls: p.isTopMrls,
      };
    }
    window.localStorage.setItem(PAPER_META_LS_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export function loadPaperMetaOverlay(): Record<string, Partial<Paper>> {
  try {
    const raw = window.localStorage.getItem(PAPER_META_LS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, Partial<Paper>>) : {};
  } catch {
    return {};
  }
}
