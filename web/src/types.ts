export type AppMode = 'research' | 'studio' | 'library' | 'journal';
export type ResearchSubTab = 'tracks' | 'surveys' | 'lit-pipeline';
export type ThemeMode = 'light' | 'dark';
export type SessionRole = 'shounak' | 'guest';

export type PaperBucket =
  | 'Fact-Level & Self-Consistency'
  | 'Uncertainty, Attention & Internals'
  | 'RAG, NLI & KG-Grounded'
  | 'Benchmarks & Protocols';

export type PaperStatus =
  | 'Literature Review'
  | 'Resurrecting Baseline'
  | 'Modifying'
  | 'Writing'
  | 'Submitted';

export type SurveyStatus = 'To Read' | 'Reading' | 'Summarized';

export interface ExternalLink {
  id: string;
  label: string;
  url: string;
}

export interface BenchmarkRun {
  id: string;
  name: string;
  auroc_mean?: number | null;
  auroc_std?: number | null;
  f1_mean?: number | null;
  f1_std?: number | null;
  precision?: number | null;
  recall?: number | null;
  latency_ms?: number | null;
  p_value_vs_baseline?: number | null;
  notes?: string;
}

export interface BenchmarkSuite {
  paper_id?: string;
  dataset?: string;
  seeds?: number[];
  model?: string;
  verifier?: string;
  hardware?: string;
  samples_raw?: number | null;
  samples_audited?: number | null;
  samples_removed?: number | null;
  bootstrap_iterations?: number | null;
  generated_at?: string;
  notes?: string;
  importedAt?: string;
  runs: BenchmarkRun[];
}

export interface Paper {
  id: string;
  trackId: string;
  code: string;
  title: string;
  status: PaperStatus;
  targetVenue: string;
  paperUrl: string;
  benchmarkName: string;
  benchmarkUrl: string;
  repoUrl: string;
  colabUrl: string;
  driveUrl: string;
  githubUrl: string;
  overleafUrl: string;
  datasetNotes: string;
  methodologyNotes: string;
  links: ExternalLink[];
  benchmark: BenchmarkSuite;
  updatedAt: string;
  // v2.0 Optional Track-1 2025–2026 metadata fields (backward compatible)
  bucket?: PaperBucket;
  year?: number;
  authors?: string;
  coreSignal?: string;
  externalKb?: string;
  computeAccess?: string;
  datasetsUsed?: string;
  mainMetric?: string;
  keyLimitation?: string;
  researchGap?: string;
  bibtexKey?: string;
  isTopMrls?: boolean;
}

export interface Track {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
  order: number;
  createdAt: string;
}

export interface Survey {
  id: string;
  trackId: string;
  title: string;
  url: string;
  status: SurveyStatus;
  zoteroKey: string;
  takeaways: string;
  updatedAt: string;
  // v2.0 optional fields
  code?: string;
  year?: number;
  authors?: string;
  venue?: string;
  researchGap?: string;
  isTopMrls?: boolean;
}

export interface StudioFile {
  id: string;
  name: string;
  language: 'latex' | 'markdown' | 'bibtex';
  content: string;
  updatedAt: string;
}

export type PaperTemplate = 'ieee' | 'springer' | 'acl';

export interface LiteratureDraft {
  id: string;
  trackId: string;
  title: string;
  subtitle: string;
  author: string;
  affiliation?: string;
  email?: string;
  keywords?: string;
  template?: PaperTemplate;
  targetVenue: string;
  paperIds: string[];
  surveyIds: string[];
  markdownContent: string;
  latexContent: string;
  bibtexContent: string;
  files: StudioFile[];
  layoutMode: 'twocolumn' | 'onecolumn';
  status: 'Draft' | 'In Review' | 'Final';
  tags: string[];
  updatedAt: string;
  createdAt: string;
}

export type LibraryCategory =
  | 'Baseline Audit'
  | 'Lit Survey'
  | 'Methodology'
  | 'Gaps'
  | 'Report'
  | 'Catalog';

export interface LibraryDocument {
  id: string;
  trackId: string;
  filename: string;
  title: string;
  category: LibraryCategory;
  format: 'markdown' | 'latex';
  content: string;
  tags: string[];
  summary: string;
  updatedAt: string;
  createdAt: string;
}

export interface MediaAttachment {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  title: string;
  timestamp: string;
  notes: string;
  problem?: string;
  solution?: string;
  futureNote?: string;
  tags: string[];
  images: MediaAttachment[];
  audioNotes: MediaAttachment[];
  links: ExternalLink[];
  updatedAt: string;
}

export interface WorkspaceData {
  tracks: Track[];
  papers: Paper[];
  surveys: Survey[];
  journalEntries: JournalEntry[];
}

export interface ImportedBenchmarkJson {
  paper_id?: string;
  dataset?: string;
  seeds?: number[];
  model?: string;
  verifier?: string;
  hardware?: string;
  samples_raw?: number;
  samples_audited?: number;
  samples_removed?: number;
  bootstrap_iterations?: number;
  generated_at?: string;
  notes?: string;
  runs?: Array<{
    name?: string;
    auroc_mean?: number;
    auroc_std?: number;
    f1_mean?: number;
    f1_std?: number;
    precision?: number;
    recall?: number;
    latency_ms?: number;
    p_value_vs_baseline?: number;
    notes?: string;
  }>;
}
