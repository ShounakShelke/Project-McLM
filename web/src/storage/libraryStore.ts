import type { LibraryDocType, LibraryDocument, LibraryFolder, LibraryFolderCategory } from '../types';
import { dataUrlToBlob } from '../utils/documentExporters';
import { LIBRARY_BUCKET, supabase } from './supabaseClient';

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

function normalizeDocType(
  raw?: string | null,
  title = '',
  storagePath?: string | null
): LibraryDocType {
  const lower = (raw || '').toLowerCase();
  const titleLower = (title || '').toLowerCase();
  const pathLower = (storagePath || '').toLowerCase();
  const isExt = (ext: string) => titleLower.endsWith(ext) || pathLower.endsWith(ext);

  if (lower === 'pdf' || isExt('.pdf')) return 'pdf';
  if (
    lower === 'docx' ||
    lower === 'docm' ||
    lower === 'dotx' ||
    lower === 'dotm' ||
    lower === 'doc' ||
    lower === 'rtf' ||
    lower === 'odt' ||
    isExt('.docx') ||
    isExt('.docm') ||
    isExt('.dotx') ||
    isExt('.dotm') ||
    isExt('.doc') ||
    isExt('.rtf') ||
    isExt('.odt') ||
    isExt('.html') ||
    isExt('.htm')
  ) {
    return 'docx';
  }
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
  const fileType = normalizeDocType(r.file_type, r.title, r.storage_path);
  const pathName = r.storage_path ? r.storage_path.split('/').pop() || '' : '';
  const pathExtMatch = pathName.match(/\.(pdf|docx|docm|dotx|dotm|doc|rtf|odt|html|htm|md|markdown|txt|csv|json)$/i);
  const ext = pathExtMatch
    ? pathExtMatch[0].toLowerCase()
    : fileType === 'pdf'
      ? '.pdf'
      : fileType === 'docx'
        ? '.docx'
        : '.md';
  const filename =
    r.title.toLowerCase().endsWith(ext) || pathExtMatch
      ? pathExtMatch && pathName
        ? pathName
        : r.title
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
    summary: (r.content_text || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/[#>*_`~]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export interface LibrarySyncResult {
  folders: LibraryFolder[];
  documents: LibraryDocument[];
  source: 'supabase';
}

/**
 * Pure Supabase Postgres reads — zero localStorage caching or fallback.
 */
export async function loadLibraryState(isOwner: boolean): Promise<LibrarySyncResult> {
  const foldersQuery = supabase.from('folders').select('*').order('name', { ascending: true });
  let docsQuery = supabase.from('documents').select('*').order('updated_at', { ascending: false });
  if (!isOwner) {
    docsQuery = docsQuery.eq('is_public', true);
  }

  const [foldersRes, docsRes] = await Promise.all([foldersQuery, docsQuery]);
  if (foldersRes.error) throw foldersRes.error;
  if (docsRes.error) throw docsRes.error;

  return {
    folders: ((foldersRes.data || []) as FolderRow[]).map(mapFolderFromRow),
    documents: ((docsRes.data || []) as DocumentRow[]).map(mapDocumentFromRow),
    source: 'supabase',
  };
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
  const { error } = await supabase.from('folders').upsert({
    id: folder.id,
    name: folder.name,
    category: folder.category,
    parent_id: folder.parentId,
    color_tag: folder.colorTag ?? null,
    created_at: folder.createdAt,
    updated_at: folder.updatedAt,
  });
  if (error) throw error;

  return allFolders.some((f) => f.id === folder.id)
    ? allFolders.map((f) => (f.id === folder.id ? folder : f))
    : [...allFolders, folder];
}

export async function deleteFolderRecord(
  folderId: string,
  allFolders: LibraryFolder[],
  allDocuments: LibraryDocument[]
): Promise<{ folders: LibraryFolder[]; documents: LibraryDocument[] }> {
  const { error } = await supabase.from('folders').delete().eq('id', folderId);
  if (error) throw error;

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

  return {
    folders: allFolders.filter((f) => !toDelete.has(f.id)),
    documents: allDocuments.map((d) =>
      d.folderId && toDelete.has(d.folderId) ? { ...d, folderId: null } : d
    ),
  };
}

export async function uploadBinaryToLibraryBucket(
  docId: string,
  filename: string,
  blobOrDataUrl: Blob | string
): Promise<string | null> {
  const blob =
    typeof blobOrDataUrl === 'string' ? dataUrlToBlob(blobOrDataUrl) : blobOrDataUrl;
  const safeName = filename.replace(/[^a-zA-Z0-9._-]+/g, '_');
  const storagePath = `${docId}/${safeName}`;
  const { error } = await supabase.storage
    .from(LIBRARY_BUCKET)
    .upload(storagePath, blob, { upsert: true });
  if (error) throw error;
  return storagePath;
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

  const { error } = await supabase.from('documents').upsert({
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
  if (error) throw error;

  return allDocuments.some((d) => d.id === updated.id)
    ? allDocuments.map((d) => (d.id === updated.id ? updated : d))
    : [updated, ...allDocuments];
}

export async function deleteDocumentRecord(
  docId: string,
  allDocuments: LibraryDocument[]
): Promise<LibraryDocument[]> {
  const target = allDocuments.find((d) => d.id === docId);
  if (target?.storagePath) {
    await supabase.storage.from(LIBRARY_BUCKET).remove([target.storagePath]);
  }
  const { error } = await supabase.from('documents').delete().eq('id', docId);
  if (error) throw error;

  return allDocuments.filter((d) => d.id !== docId);
}
