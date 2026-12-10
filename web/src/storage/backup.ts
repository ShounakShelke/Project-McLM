import type { SqlJsConfig, SqlJsStatic } from 'sql.js';
import type { JournalEntry, Paper, Survey, Track, WorkspaceData } from '../types';

export interface JsonBackupPayload {
  app: 'Project McLM';
  schemaVersion: number;
  exportedAt: string;
  research_records: {
    tracks: Track[];
    papers: Paper[];
    surveys: Survey[];
  };
  journal_entries: JournalEntry[];
}

export function buildJsonBackup(data: WorkspaceData): string {
  const payload: JsonBackupPayload = {
    app: 'Project McLM',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    research_records: {
      tracks: data.tracks,
      papers: data.papers,
      surveys: data.surveys,
    },
    journal_entries: data.journalEntries,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseJsonBackup(raw: string): WorkspaceData {
  const parsed = JSON.parse(raw) as Partial<JsonBackupPayload> & Partial<WorkspaceData>;
  const tracks = parsed.research_records?.tracks ?? parsed.tracks ?? [];
  const papers = parsed.research_records?.papers ?? parsed.papers ?? [];
  const surveys = parsed.research_records?.surveys ?? parsed.surveys ?? [];
  const journalEntries = parsed.journal_entries ?? parsed.journalEntries ?? [];

  if (!Array.isArray(tracks) || !Array.isArray(papers) || !Array.isArray(surveys) || !Array.isArray(journalEntries)) {
    throw new Error('Invalid Project McLM JSON backup structure.');
  }

  return { tracks, papers, surveys, journalEntries };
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

  db.run(`
    CREATE TABLE journal_entries (
      id TEXT PRIMARY KEY,
      title TEXT,
      timestamp TEXT,
      tags_json TEXT,
      notes TEXT,
      images_json TEXT,
      audio_json TEXT,
      links_json TEXT,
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

  const insertJournal = db.prepare(`
    INSERT INTO journal_entries (id, title, timestamp, tags_json, notes, images_json, audio_json, links_json, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);
  `);

  for (const entry of data.journalEntries) {
    insertJournal.bind([
      entry.id,
      entry.title || '',
      entry.timestamp || '',
      JSON.stringify(entry.tags || []),
      entry.notes || '',
      JSON.stringify(entry.images || []),
      JSON.stringify(entry.audioNotes || []),
      JSON.stringify(entry.links || []),
      entry.updatedAt || '',
    ]);
    insertJournal.step();
    insertJournal.reset();
  }
  insertJournal.free();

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
  const journalEntries: JournalEntry[] = [];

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

    const jRows = db.exec(
      'SELECT id, title, timestamp, tags_json, notes, images_json, audio_json, links_json, updated_at FROM journal_entries;'
    );
    if (jRows.length > 0) {
      for (const row of jRows[0].values) {
        journalEntries.push({
          id: String(row[0] ?? ''),
          title: String(row[1] ?? ''),
          timestamp: String(row[2] ?? ''),
          tags: JSON.parse(String(row[3] ?? '[]')),
          notes: String(row[4] ?? ''),
          images: JSON.parse(String(row[5] ?? '[]')),
          audioNotes: JSON.parse(String(row[6] ?? '[]')),
          links: JSON.parse(String(row[7] ?? '[]')),
          updatedAt: String(row[8] ?? ''),
        });
      }
    }
  } finally {
    db.close();
  }

  return { tracks, papers, surveys, journalEntries };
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
