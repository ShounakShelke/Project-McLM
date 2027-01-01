import { PRE_SEEDED_FOLDERS, PRE_SEEDED_LIBRARY_DOCS } from '../data/librarySeed';
import type { LibraryDocType, LibraryDocument, LibraryFolder, LibraryFolderCategory } from '../types';
import { dataUrlToBlob } from '../utils/documentExporters';
import { LIBRARY_BUCKET, supabase } from './supabaseClient';

const FOLDERS_CACHE_KEY = 'mclm_v31_folders';
const DOCS_CACHE_KEY = 'mclm_v31_documents';

interface FolderRow {
  id: string;
  name: string;
  category: string;
  parent_id: string | null;
  color_tag?: string | null;
  created_at: string;
  updated_at: string;
}

interface DocumentRow {
  id: string;
  folder_id: string | null;
  title: string;
  file_type: string;
  content_text: string | null;
  storage_path: string | null;
  file_size_bytes: number | null;
  is_public: boolean | null;
  created_at: string;
  updated_at: string;
}

function readCache<T>(key: string): T[] | null {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, value: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors in restricted browsing modes
  }
}

function normalizeCategory(raw?: string | null): LibraryFolderCategory {
  if (
    raw === 'Research' ||
    raw === 'Engineering' ||
    raw === 'Notes' ||
    raw === 'Reports' ||
    raw === 'Archive'
  ) {
    return raw;
  }
  return 'Research';
}

function normalizeDocType(raw?: string | null, title = ''): LibraryDocType {
  const lower = (raw || '').toLowerCase();
  if (lower === 'pdf' || title.toLowerCase().endsWith('.pdf')) return 'pdf';
  if (lower === 'docx' || title.toLowerCase().endsWith('.docx')) return 'docx';
  return 'md';
}

function mapFolderFromRow(r: FolderRow): LibraryFolder {
  return {
    id: r.id,
    name: r.name,
    category: normalizeCategory(r.category),
    parentId: r.parent_id ?? null,
    colorTag: r.color_tag ?? null,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapDocumentFromRow(r: DocumentRow): LibraryDocument {
  const fileType = normalizeDocType(r.file_type, r.title);
  const ext = fileType === 'pdf' ? '.pdf' : fileType === 'docx' ? '.docx' : '.md';
  const filename = r.title.toLowerCase().endsWith(ext)
    ? r.title
    : `${r.title.replace(/[^a-zA-Z0-9._-]+/g, '_')}${ext}`;

  return {
    id: r.id,
    folderId: r.folder_id ?? null,
    trackId: 'track-1',
    filename,
    title: r.title,
    fileType,
    category: 'Research',
    contentText: r.content_text ?? '',
    storagePath: r.storage_path ?? null,
    fileSizeBytes: Number(r.file_size_bytes ?? (r.content_text || '').length),
    isPublic: r.is_public ?? true,
    tags: [],
    summary: (r.content_text || '').replace(/<[^>]+>/g, ' ').replace(/[#>*_`~]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export interface LibrarySyncResult {
  folders: LibraryFolder[];
  documents: LibraryDocument[];
  source: 'supabase' | 'local';
}

export async function loadLibraryState(isOwner: boolean): Promise<LibrarySyncResult> {
  try {
    const foldersQuery = supabase.from('folders').select('*').order('name', { ascending: true });
    let docsQuery = supabase.from('documents').select('*').order('updated_at', { ascending: false });
    if (!isOwner) {
      docsQuery = docsQuery.eq('is_public', true);
    }

    const [foldersRes, docsRes] = await Promise.all([foldersQuery, docsQuery]);
    if (!foldersRes.error && !docsRes.error && foldersRes.data && docsRes.data) {
      const folders = (foldersRes.data as FolderRow[]).map(mapFolderFromRow);
      const documents = (docsRes.data as DocumentRow[]).map(mapDocumentFromRow);
      if (folders.length > 0 || documents.length > 0) {
        writeCache(FOLDERS_CACHE_KEY, folders);
        writeCache(DOCS_CACHE_KEY, documents);
        return { folders, documents, source: 'supabase' };
      }
      // Remote tables exist and are empty — keep seeded starter docs locally only if guest? Return empty for owner or cache seed.
      const cachedFolders = readCache<LibraryFolder>(FOLDERS_CACHE_KEY);
      const cachedDocs = readCache<LibraryDocument>(DOCS_CACHE_KEY);
      return {
        folders: cachedFolders ?? PRE_SEEDED_FOLDERS,
        documents: cachedDocs ?? PRE_SEEDED_LIBRARY_DOCS,
        source: 'local',
      };
    }
  } catch {
    // Graceful fallback when Supabase migration 001_library_schema.sql has not been applied yet
  }

  const cachedFolders = readCache<LibraryFolder>(FOLDERS_CACHE_KEY);
  const cachedDocs = readCache<LibraryDocument>(DOCS_CACHE_KEY);
  const folders = cachedFolders && cachedFolders.length > 0 ? cachedFolders : PRE_SEEDED_FOLDERS;
  const documents = cachedDocs && cachedDocs.length > 0 ? cachedDocs : PRE_SEEDED_LIBRARY_DOCS;

  if (!cachedFolders) writeCache(FOLDERS_CACHE_KEY, folders);
  if (!cachedDocs) writeCache(DOCS_CACHE_KEY, documents);

  return { folders, documents, source: 'local' };
}

export function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function saveFolderRecord(
  folder: LibraryFolder,
  allFolders: LibraryFolder[]
): Promise<LibraryFolder[]> {
  const next = allFolders.some((f) => f.id === folder.id)
    ? allFolders.map((f) => (f.id === folder.id ? folder : f))
    : [...allFolders, folder];
  writeCache(FOLDERS_CACHE_KEY, next);

  try {
    await supabase.from('folders').upsert({
      id: folder.id,
      name: folder.name,
      category: folder.category,
      parent_id: folder.parentId,
      color_tag: folder.colorTag ?? null,
      created_at: folder.createdAt,
      updated_at: folder.updatedAt,
    });
  } catch {
    // Cached locally; will sync once Supabase schema is ready
  }
  return next;
}

export async function deleteFolderRecord(
  folderId: string,
  allFolders: LibraryFolder[],
  allDocuments: LibraryDocument[]
): Promise<{ folders: LibraryFolder[]; documents: LibraryDocument[] }> {
  // Collect descendants recursively
  const toDelete = new Set<string>([folderId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const f of allFolders) {
      if (f.parentId && toDelete.has(f.parentId) && !toDelete.has(f.id)) {
        toDelete.add(f.id);
        expanded = true;
      }
    }
  }

  const nextFolders = allFolders.filter((f) => !toDelete.has(f.id));
  const nextDocs = allDocuments.map((d) =>
    d.folderId && toDelete.has(d.folderId) ? { ...d, folderId: null } : d
  );

  writeCache(FOLDERS_CACHE_KEY, nextFolders);
  writeCache(DOCS_CACHE_KEY, nextDocs);

  try {
    await supabase.from('folders').delete().eq('id', folderId);
  } catch {
    // Ignore when offline/unmigrated
  }
  return { folders: nextFolders, documents: nextDocs };
}

export async function uploadBinaryToLibraryBucket(
  docId: string,
  filename: string,
  blobOrDataUrl: Blob | string
): Promise<string | null> {
  try {
    const blob =
      typeof blobOrDataUrl === 'string' ? dataUrlToBlob(blobOrDataUrl) : blobOrDataUrl;
    const safeName = filename.replace(/[^a-zA-Z0-9._-]+/g, '_');
    const storagePath = `${docId}/${safeName}`;
    const { error } = await supabase.storage
      .from(LIBRARY_BUCKET)
      .upload(storagePath, blob, { upsert: true });
    if (error) return null;
    return storagePath;
  } catch {
    return null;
  }
}

export function getLibraryFilePublicUrl(storagePath: string): string {
  const { data } = supabase.storage.from(LIBRARY_BUCKET).getPublicUrl(storagePath);
  return data.publicUrl;
}

export async function saveDocumentRecord(
  doc: LibraryDocument,
  allDocuments: LibraryDocument[]
): Promise<LibraryDocument[]> {
  const updated: LibraryDocument = {
    ...doc,
    fileSizeBytes: doc.fileSizeBytes || (doc.contentText || '').length,
    updatedAt: new Date().toISOString(),
  };

  const next = allDocuments.some((d) => d.id === updated.id)
    ? allDocuments.map((d) => (d.id === updated.id ? updated : d))
    : [updated, ...allDocuments];
  writeCache(DOCS_CACHE_KEY, next);

  try {
    await supabase.from('documents').upsert({
      id: updated.id,
      folder_id: updated.folderId,
      title: updated.title,
      file_type: updated.fileType,
      content_text: updated.contentText,
      storage_path: updated.storagePath ?? null,
      file_size_bytes: updated.fileSizeBytes,
      is_public: updated.isPublic,
      created_at: updated.createdAt,
      updated_at: updated.updatedAt,
    });
  } catch {
    // Cached locally; will sync once Supabase schema is ready
  }
  return next;
}

export async function deleteDocumentRecord(
  docId: string,
  allDocuments: LibraryDocument[]
): Promise<LibraryDocument[]> {
  const target = allDocuments.find((d) => d.id === docId);
  const next = allDocuments.filter((d) => d.id !== docId);
  writeCache(DOCS_CACHE_KEY, next);

  try {
    if (target?.storagePath) {
      await supabase.storage.from(LIBRARY_BUCKET).remove([target.storagePath]);
    }
    await supabase.from('documents').delete().eq('id', docId);
  } catch {
    // Ignore when offline/unmigrated
  }
  return next;
}
