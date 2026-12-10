import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { createStarterSeed } from '../data/seed';
import type {
  AppMode,
  JournalEntry,
  Paper,
  Survey,
  ThemeMode,
  Track,
  WorkspaceData,
} from '../types';

interface McLMDB extends DBSchema {
  tracks: { key: string; value: Track };
  papers: { key: string; value: Paper };
  surveys: { key: string; value: Survey };
  journal_entries: { key: string; value: JournalEntry };
  meta: { key: string; value: { key: string; value: unknown } };
}

const DB_NAME = 'mclm_workspace_db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<McLMDB>> | null = null;

function getDb(): Promise<IDBPDatabase<McLMDB>> {
  if (!dbPromise) {
    dbPromise = openDB<McLMDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('tracks')) {
          db.createObjectStore('tracks', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('papers')) {
          db.createObjectStore('papers', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('surveys')) {
          db.createObjectStore('surveys', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('journal_entries')) {
          db.createObjectStore('journal_entries', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function initAndLoadWorkspace(): Promise<WorkspaceData> {
  const db = await getDb();
  const seeded = await db.get('meta', 'seeded');

  if (!seeded?.value) {
    const starter = createStarterSeed();
    await replaceWorkspaceData(starter);
    await db.put('meta', { key: 'seeded', value: true });
    return starter;
  }

  const [tracks, papers, surveys, journalEntries] = await Promise.all([
    db.getAll('tracks'),
    db.getAll('papers'),
    db.getAll('surveys'),
    db.getAll('journal_entries'),
  ]);

  tracks.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  journalEntries.sort((a, b) => (b.timestamp || '').localeCompare(a.timestamp || ''));

  return { tracks, papers, surveys, journalEntries };
}

export async function replaceWorkspaceData(data: WorkspaceData): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['tracks', 'papers', 'surveys', 'journal_entries'], 'readwrite');
  await Promise.all([
    tx.objectStore('tracks').clear(),
    tx.objectStore('papers').clear(),
    tx.objectStore('surveys').clear(),
    tx.objectStore('journal_entries').clear(),
  ]);
  for (const t of data.tracks) await tx.objectStore('tracks').put(t);
  for (const p of data.papers) await tx.objectStore('papers').put(p);
  for (const s of data.surveys) await tx.objectStore('surveys').put(s);
  for (const j of data.journalEntries) await tx.objectStore('journal_entries').put(j);
  await tx.done;
  await db.put('meta', { key: 'seeded', value: true });
}

export async function resetToStarterSeed(): Promise<WorkspaceData> {
  const starter = createStarterSeed();
  await replaceWorkspaceData(starter);
  return starter;
}

export async function putTrack(track: Track): Promise<void> {
  const db = await getDb();
  await db.put('tracks', track);
}

export async function removeTrack(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('tracks', id);
}

export async function putPaper(paper: Paper): Promise<void> {
  const db = await getDb();
  await db.put('papers', paper);
}

export async function removePaper(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('papers', id);
}

export async function putSurvey(survey: Survey): Promise<void> {
  const db = await getDb();
  await db.put('surveys', survey);
}

export async function removeSurvey(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('surveys', id);
}

export async function putJournalEntry(entry: JournalEntry): Promise<void> {
  const db = await getDb();
  await db.put('journal_entries', entry);
}

export async function removeJournalEntry(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('journal_entries', id);
}

export async function getPreference<T>(key: string, fallback: T): Promise<T> {
  const db = await getDb();
  const row = await db.get('meta', key);
  return row ? (row.value as T) : fallback;
}

export async function setPreference(key: string, value: ThemeMode | AppMode | string): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key, value });
}
