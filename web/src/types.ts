export type AppMode = 'research' | 'library';
export type ResearchSubTab = 'tracks' | 'surveys';
export type ThemeMode = 'light' | 'dark' | 'eink';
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
  source_filename?: string;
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
  overleafUrl?: string;
  datasetNotes: string;
  methodologyNotes: string;
  links: ExternalLink[];
  benchmark: BenchmarkSuite;
  updatedAt: string;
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
  code?: string;
  year?: number;
  authors?: string;
  venue?: string;
  researchGap?: string;
  isTopMrls?: boolean;
}

export type LibraryFolderCategory =
  | 'Research'
  | 'Engineering'
  | 'Notes'
  | 'Reports'
  | 'Archive';

export type LibraryDocType = 'md' | 'docx' | 'pdf';

export interface LibraryFolder {
  id: string;
  name: string;
  category: LibraryFolderCategory;
  parentId: string | null;
  colorTag?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LibraryDocument {
  id: string;
  folderId: string | null;
  trackId: string;
  filename: string;
  title: string;
  fileType: LibraryDocType;
  category: LibraryFolderCategory;
  contentText: string;
  storagePath?: string | null;
  sourceDataUrl?: string | null;
  fileSizeBytes: number;
  isPublic: boolean;
  tags: string[];
  summary: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceData {
  tracks: Track[];
  papers: Paper[];
  surveys: Survey[];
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
