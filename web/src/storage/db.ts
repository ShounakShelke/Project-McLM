import { createStarterSeed } from '../data/seed';
import type {
  AppMode,
  BenchmarkSuite,
  ExternalLink,
  Paper,
  PaperStatus,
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
    links: Array.isArray(p.links) ? p.links : [],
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

/**
 * Pure Supabase Postgres reads — ZERO static code overrides or localStorage masking.
 */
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

export async function putTrack(track: Track): Promise<Track> {
  const { data, error } = await supabase
    .from('tracks')
    .upsert(mapTrackToRow(track), { onConflict: 'id' })
    .select('*');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Track was not saved to Supabase. Ensure you are signed in as Admin.');
  }
  return mapTrackFromRow(data[0] as TrackRow);
}

export async function removeTrack(id: string): Promise<void> {
  const { error } = await supabase.from('tracks').delete().eq('id', id);
  if (error) throw error;
}

export async function putPaper(paper: Paper): Promise<Paper> {
  const row = mapPaperToRow(paper);
  const { data, error } = await supabase
    .from('papers')
    .upsert(row, { onConflict: 'id' })
    .select('*');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Paper was not saved to Supabase. Ensure you are signed in as Admin.');
  }
  return mapPaperFromRow(data[0] as PaperRow);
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

export async function updatePapersBatch(
  ids: string[],
  patch: { trackId?: string; status?: PaperStatus }
): Promise<Paper[]> {
  if (ids.length === 0) return [];
  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.trackId !== undefined) updatePayload.track_id = patch.trackId;
  if (patch.status !== undefined) updatePayload.status = patch.status;

  const { data, error } = await supabase
    .from('papers')
    .update(updatePayload)
    .in('id', ids)
    .select('*');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Papers were not updated in Supabase. Ensure you are signed in as Admin.');
  }
  return (data as PaperRow[]).map(mapPaperFromRow);
}

export async function upsertPapersBatch(papers: Paper[]): Promise<Paper[]> {
  if (papers.length === 0) return [];
  const { data, error } = await supabase
    .from('papers')
    .upsert(papers.map(mapPaperToRow), { onConflict: 'id' })
    .select('*');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Papers were not saved to Supabase. Ensure you are signed in as Admin.');
  }
  return (data as PaperRow[]).map(mapPaperFromRow);
}

export async function removePapers(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from('papers').delete().in('id', ids);
  if (error) throw error;
}

export async function putSurvey(survey: Survey): Promise<Survey> {
  const { data, error } = await supabase
    .from('surveys')
    .upsert(mapSurveyToRow(survey), { onConflict: 'id' })
    .select('*');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Survey was not saved to Supabase. Ensure you are signed in as Admin.');
  }
  return mapSurveyFromRow(data[0] as SurveyRow);
}

export async function removeSurvey(id: string): Promise<void> {
  const { error } = await supabase.from('surveys').delete().eq('id', id);
  if (error) throw error;
}

export async function updateSurveysBatch(
  ids: string[],
  patch: { trackId?: string; status?: SurveyStatus }
): Promise<Survey[]> {
  if (ids.length === 0) return [];
  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (patch.trackId !== undefined) updatePayload.track_id = patch.trackId;
  if (patch.status !== undefined) updatePayload.status = patch.status;

  const { data, error } = await supabase
    .from('surveys')
    .update(updatePayload)
    .in('id', ids)
    .select('*');
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error('Surveys were not updated in Supabase. Ensure you are signed in as Admin.');
  }
  return (data as SurveyRow[]).map(mapSurveyFromRow);
}

export async function removeSurveys(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase.from('surveys').delete().in('id', ids);
  if (error) throw error;
}

export interface TableQueryResult<T> {
  items: T[];
  tableMissing: boolean;
}


// Legacy pre-Supabase IndexedDB migration helper (safe no-op if absent)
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
            out.tracks.length > 0 || out.papers.length > 0 || out.surveys.length > 0;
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

// UI-only preferences (theme, active tab, tracks show/hide)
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
