import type { SqlJsConfig, SqlJsStatic } from 'sql.js';
import type { Paper, Survey, Track, WorkspaceData } from '../types';

export interface JsonBackupPayload {
  app: 'Project McLM';
  schemaVersion: number;
  exportedAt: string;
  research_records: {
    tracks: Track[];
    papers: Paper[];
    surveys: Survey[];
  };
}

export function buildJsonBackup(data: WorkspaceData): string {
  const payload: JsonBackupPayload = {
    app: 'Project McLM',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    research_records: {
      tracks: data.tracks,
      papers: data.papers,
      surveys: data.surveys,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function parseJsonBackup(raw: string): WorkspaceData {
  const parsed = JSON.parse(raw) as Partial<JsonBackupPayload> & Partial<WorkspaceData>;
  const tracks = parsed.research_records?.tracks ?? parsed.tracks ?? [];
  const papers = parsed.research_records?.papers ?? parsed.papers ?? [];
  const surveys = parsed.research_records?.surveys ?? parsed.surveys ?? [];

  if (!Array.isArray(tracks) || !Array.isArray(papers) || !Array.isArray(surveys)) {
    throw new Error('Invalid Project McLM JSON backup structure.');
  }

  return { tracks, papers, surveys };
}

async function getSqlEngine(): Promise<SqlJsStatic> {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const mod = (await import('sql.js')) as unknown as {
    default?: ((cfg?: SqlJsConfig) => Promise<SqlJsStatic>) | { default?: (cfg?: SqlJsConfig) => Promise<SqlJsStatic> };
  };
  const initFn =
    typeof mod === 'function'
      ? (mod as (cfg?: SqlJsConfig) => Promise<SqlJsStatic>)
      : typeof mod.default === 'function'
        ? mod.default
        : mod.default?.default;
  if (typeof initFn !== 'function') {
    throw new Error('Failed to initialize sql.js WebAssembly loader.');
  }
  return initFn({
    locateFile: (file: string) => `${baseUrl}${file}`,
  });
}

export async function exportSqliteBytes(data: WorkspaceData): Promise<Uint8Array> {
  const SQL = await getSqlEngine();
  const db = new SQL.Database();

  db.run(`
    CREATE TABLE research_records (
      id TEXT PRIMARY KEY,
      record_type TEXT NOT NULL,
      track_id TEXT,
      title TEXT,
      status TEXT,
      payload_json TEXT NOT NULL,
      updated_at TEXT
    );
  `);

  const insertResearch = db.prepare(`
    INSERT INTO research_records (id, record_type, track_id, title, status, payload_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?);
  `);

  for (const track of data.tracks) {
    insertResearch.bind([
      track.id,
      'track',
      track.id,
      track.name || '',
      track.isActive ? 'Active' : 'Starter',
      JSON.stringify(track),
      track.createdAt || '',
    ]);
    insertResearch.step();
    insertResearch.reset();
  }
  for (const paper of data.papers) {
    insertResearch.bind([
      paper.id,
      'paper',
      paper.trackId || '',
      paper.title || paper.code || '',
      paper.status || '',
      JSON.stringify(paper),
      paper.updatedAt || '',
    ]);
    insertResearch.step();
    insertResearch.reset();
  }
  for (const survey of data.surveys) {
    insertResearch.bind([
      survey.id,
      'survey',
      survey.trackId || '',
      survey.title || '',
      survey.status || '',
      JSON.stringify(survey),
      survey.updatedAt || '',
    ]);
    insertResearch.step();
    insertResearch.reset();
  }
  insertResearch.free();

  const bytes = db.export();
  db.close();
  return bytes;
}

export async function importSqliteBytes(buffer: ArrayBuffer): Promise<WorkspaceData> {
  const SQL = await getSqlEngine();
  const db = new SQL.Database(new Uint8Array(buffer));

  const tracks: Track[] = [];
  const papers: Paper[] = [];
  const surveys: Survey[] = [];

  try {
    const resRows = db.exec('SELECT record_type, payload_json FROM research_records;');
    if (resRows.length > 0) {
      for (const row of resRows[0].values) {
        const rType = String(row[0] ?? '');
        const payload = JSON.parse(String(row[1] ?? '{}'));
        if (rType === 'track') tracks.push(payload as Track);
        else if (rType === 'paper') papers.push(payload as Paper);
        else if (rType === 'survey') surveys.push(payload as Survey);
      }
    }
  } finally {
    db.close();
  }

  return { tracks, papers, surveys };
}

export function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
