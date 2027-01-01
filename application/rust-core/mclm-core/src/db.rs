use crate::models::{
    Annotation, AnnotationType, DocFilter, DocumentMeta, FileType, FolderRecord, LibraryDocRecord,
    PaperRecord, SurveyRecord, SyncOutboxItem, TrackRecord, WorkspaceSnapshot,
};
use crate::CoreError;
use chrono::Utc;
use rusqlite::{params, Connection};
use std::path::Path;
use std::sync::Mutex;
use uuid::Uuid;

pub struct LocalDb {
    conn: Mutex<Connection>,
}

impl LocalDb {
    pub fn open<P: AsRef<Path>>(path: P) -> Result<Self, CoreError> {
        let conn = Connection::open(path)?;
        conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = OFF;")?;
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.run_migrations()?;
        Ok(db)
    }

    pub fn open_in_memory() -> Result<Self, CoreError> {
        let conn = Connection::open_in_memory()?;
        conn.execute_batch("PRAGMA foreign_keys = OFF;")?;
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.run_migrations()?;
        Ok(db)
    }

    fn run_migrations(&self) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute_batch(
            r#"
            -- Shared Supabase mirror tables (1:1 with web/src/storage/)
            CREATE TABLE IF NOT EXISTS tracks (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL DEFAULT '',
                description TEXT NOT NULL DEFAULT '',
                is_active INTEGER NOT NULL DEFAULT 0,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS papers (
                id TEXT PRIMARY KEY,
                track_id TEXT NOT NULL DEFAULT '',
                code TEXT NOT NULL DEFAULT '',
                title TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'Literature Review',
                target_venue TEXT NOT NULL DEFAULT '',
                paper_url TEXT NOT NULL DEFAULT '',
                benchmark_name TEXT NOT NULL DEFAULT '',
                benchmark_url TEXT NOT NULL DEFAULT '',
                repo_url TEXT NOT NULL DEFAULT '',
                colab_url TEXT NOT NULL DEFAULT '',
                drive_url TEXT NOT NULL DEFAULT '',
                github_url TEXT NOT NULL DEFAULT '',
                overleaf_url TEXT NOT NULL DEFAULT '',
                dataset_notes TEXT NOT NULL DEFAULT '',
                methodology_notes TEXT NOT NULL DEFAULT '',
                links_json TEXT NOT NULL DEFAULT '[]',
                benchmark_json TEXT NOT NULL DEFAULT '{"runs":[]}',
                updated_at TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS surveys (
                id TEXT PRIMARY KEY,
                track_id TEXT NOT NULL DEFAULT '',
                title TEXT NOT NULL DEFAULT '',
                url TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'To Read',
                zotero_key TEXT NOT NULL DEFAULT '',
                takeaways TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS folders (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL DEFAULT '',
                category TEXT NOT NULL DEFAULT 'Research',
                parent_id TEXT,
                color_tag TEXT,
                created_at TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS library_documents (
                id TEXT PRIMARY KEY,
                folder_id TEXT,
                title TEXT NOT NULL DEFAULT '',
                filename TEXT NOT NULL DEFAULT '',
                file_type TEXT NOT NULL DEFAULT 'md',
                content_text TEXT NOT NULL DEFAULT '',
                storage_path TEXT,
                file_size_bytes INTEGER NOT NULL DEFAULT 0,
                is_public INTEGER NOT NULL DEFAULT 1,
                summary TEXT NOT NULL DEFAULT '',
                local_path TEXT,
                created_at TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS sync_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            -- Legacy/native annotation & outbox tables
            CREATE TABLE IF NOT EXISTS documents (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                file_type TEXT NOT NULL,
                storage_path TEXT NOT NULL,
                local_path TEXT,
                file_size_bytes INTEGER NOT NULL DEFAULT 0,
                checksum_sha256 TEXT,
                folder TEXT NOT NULL DEFAULT 'Root',
                is_starred INTEGER NOT NULL DEFAULT 0,
                last_page_index INTEGER NOT NULL DEFAULT 0,
                last_scroll_offset REAL NOT NULL DEFAULT 0.0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                deleted_at TEXT
            );

            CREATE TABLE IF NOT EXISTS annotations (
                id TEXT PRIMARY KEY,
                document_id TEXT NOT NULL,
                user_id TEXT NOT NULL,
                page_index INTEGER NOT NULL,
                annotation_type TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sync_outbox (
                id TEXT PRIMARY KEY,
                entity_type TEXT NOT NULL,
                entity_id TEXT NOT NULL,
                operation TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_tracks_sort ON tracks(sort_order ASC);
            CREATE INDEX IF NOT EXISTS idx_papers_updated ON papers(updated_at DESC);
            CREATE INDEX IF NOT EXISTS idx_surveys_updated ON surveys(updated_at DESC);
            CREATE INDEX IF NOT EXISTS idx_folders_parent ON folders(parent_id);
            CREATE INDEX IF NOT EXISTS idx_libdocs_updated ON library_documents(updated_at DESC);
            CREATE INDEX IF NOT EXISTS idx_libdocs_folder ON library_documents(folder_id);
            CREATE INDEX IF NOT EXISTS idx_docs_updated ON documents(updated_at DESC);
            CREATE INDEX IF NOT EXISTS idx_ann_doc ON annotations(document_id);
            CREATE INDEX IF NOT EXISTS idx_outbox_created ON sync_outbox(created_at ASC);
            "#,
        )?;
        Ok(())
    }

    pub fn set_meta(&self, key: &str, value: &str) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO sync_meta (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![key, value],
        )?;
        Ok(())
    }

    pub fn get_meta(&self, key: &str) -> Result<Option<String>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare("SELECT value FROM sync_meta WHERE key = ?1")?;
        let mut rows = stmt.query(params![key])?;
        if let Some(row) = rows.next()? {
            Ok(Some(row.get(0)?))
        } else {
            Ok(None)
        }
    }

    /// Atomically replace cached workspace snapshot with live Supabase state.
    /// Preserves `local_path` for already-downloaded binary files in `library_documents`.
    pub fn replace_tracks(&self, tracks: &[TrackRecord]) -> Result<(), CoreError> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;
        tx.execute("DELETE FROM tracks", [])?;
        {
            let mut stmt = tx.prepare(
                "INSERT INTO tracks (id, name, description, is_active, sort_order, created_at)
                 VALUES (?1,?2,?3,?4,?5,?6)",
            )?;
            for t in tracks {
                stmt.execute(params![
                    t.id,
                    t.name,
                    t.description,
                    if t.is_active { 1 } else { 0 },
                    t.sort_order,
                    t.created_at,
                ])?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn replace_papers(&self, papers: &[PaperRecord]) -> Result<(), CoreError> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;
        tx.execute("DELETE FROM papers", [])?;
        {
            let mut stmt = tx.prepare(
                "INSERT INTO papers (
                    id, track_id, code, title, status, target_venue, paper_url,
                    benchmark_name, benchmark_url, repo_url, colab_url, drive_url,
                    github_url, overleaf_url, dataset_notes, methodology_notes,
                    links_json, benchmark_json, updated_at
                ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15,?16,?17,?18,?19)",
            )?;
            for p in papers {
                stmt.execute(params![
                    p.id,
                    p.track_id,
                    p.code,
                    p.title,
                    p.status,
                    p.target_venue,
                    p.paper_url,
                    p.benchmark_name,
                    p.benchmark_url,
                    p.repo_url,
                    p.colab_url,
                    p.drive_url,
                    p.github_url,
                    p.overleaf_url,
                    p.dataset_notes,
                    p.methodology_notes,
                    p.links_json,
                    p.benchmark_json,
                    p.updated_at,
                ])?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn replace_surveys(&self, surveys: &[SurveyRecord]) -> Result<(), CoreError> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;
        tx.execute("DELETE FROM surveys", [])?;
        {
            let mut stmt = tx.prepare(
                "INSERT INTO surveys (id, track_id, title, url, status, zotero_key, takeaways, updated_at)
                 VALUES (?1,?2,?3,?4,?5,?6,?7,?8)",
            )?;
            for s in surveys {
                stmt.execute(params![
                    s.id,
                    s.track_id,
                    s.title,
                    s.url,
                    s.status,
                    s.zotero_key,
                    s.takeaways,
                    s.updated_at,
                ])?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn replace_folders(&self, folders: &[FolderRecord]) -> Result<(), CoreError> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;
        tx.execute("DELETE FROM folders", [])?;
        {
            let mut stmt = tx.prepare(
                "INSERT INTO folders (id, name, category, parent_id, color_tag, created_at, updated_at)
                 VALUES (?1,?2,?3,?4,?5,?6,?7)",
            )?;
            for f in folders {
                stmt.execute(params![
                    f.id,
                    f.name,
                    f.category,
                    f.parent_id,
                    f.color_tag,
                    f.created_at,
                    f.updated_at,
                ])?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn replace_library_documents(&self, docs: &[LibraryDocRecord]) -> Result<(), CoreError> {
        let mut conn = self.conn.lock().unwrap();
        let tx = conn.transaction()?;
        let mut existing_paths = std::collections::HashMap::<String, String>::new();
        {
            let mut stmt = tx.prepare(
                "SELECT id, local_path FROM library_documents WHERE local_path IS NOT NULL",
            )?;
            let rows = stmt.query_map([], |r| Ok((r.get::<_, String>(0)?, r.get::<_, String>(1)?)))?;
            for item in rows {
                if let Ok((id, path)) = item {
                    existing_paths.insert(id, path);
                }
            }
        }
        tx.execute("DELETE FROM library_documents", [])?;
        {
            let mut stmt = tx.prepare(
                "INSERT INTO library_documents (
                    id, folder_id, title, filename, file_type, content_text,
                    storage_path, file_size_bytes, is_public, summary, local_path,
                    created_at, updated_at
                ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13)",
            )?;
            for d in docs {
                let local_path = d
                    .local_path
                    .clone()
                    .or_else(|| existing_paths.get(&d.id).cloned());
                stmt.execute(params![
                    d.id,
                    d.folder_id,
                    d.title,
                    d.filename,
                    d.file_type,
                    d.content_text,
                    d.storage_path,
                    d.file_size_bytes,
                    if d.is_public { 1 } else { 0 },
                    d.summary,
                    local_path,
                    d.created_at,
                    d.updated_at,
                ])?;
            }
        }
        tx.commit()?;
        Ok(())
    }

    pub fn set_library_doc_local_path(&self, doc_id: &str, local_path: &str) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE library_documents SET local_path = ?1 WHERE id = ?2",
            params![local_path, doc_id],
        )?;
        Ok(())
    }

    pub fn get_library_document(&self, doc_id: &str) -> Result<Option<LibraryDocRecord>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, folder_id, title, filename, file_type, content_text,
                    storage_path, file_size_bytes, is_public, summary, local_path,
                    created_at, updated_at
             FROM library_documents WHERE id = ?1",
        )?;
        let mut rows = stmt.query(params![doc_id])?;
        if let Some(row) = rows.next()? {
            Ok(Some(Self::row_to_lib_doc(row)?))
        } else {
            Ok(None)
        }
    }

    pub fn load_workspace_snapshot(&self, is_admin: bool) -> Result<WorkspaceSnapshot, CoreError> {
        let tracks = self.list_tracks()?;
        let papers = self.list_papers()?;
        let surveys = self.list_surveys()?;
        let folders = self.list_folders()?;
        let documents = self.list_library_documents(is_admin)?;
        let last_synced_at = self.get_meta("last_synced_at")?;
        Ok(WorkspaceSnapshot {
            tracks,
            papers,
            surveys,
            folders,
            documents,
            last_synced_at,
        })
    }

    pub fn list_tracks(&self) -> Result<Vec<TrackRecord>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, name, description, is_active, sort_order, created_at
             FROM tracks ORDER BY sort_order ASC, name ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(TrackRecord {
                id: r.get(0)?,
                name: r.get(1)?,
                description: r.get(2)?,
                is_active: r.get::<_, i32>(3)? != 0,
                sort_order: r.get(4)?,
                created_at: r.get(5)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    pub fn list_papers(&self) -> Result<Vec<PaperRecord>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, track_id, code, title, status, target_venue, paper_url,
                    benchmark_name, benchmark_url, repo_url, colab_url, drive_url,
                    github_url, overleaf_url, dataset_notes, methodology_notes,
                    links_json, benchmark_json, updated_at
             FROM papers ORDER BY updated_at DESC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(PaperRecord {
                id: r.get(0)?,
                track_id: r.get(1)?,
                code: r.get(2)?,
                title: r.get(3)?,
                status: r.get(4)?,
                target_venue: r.get(5)?,
                paper_url: r.get(6)?,
                benchmark_name: r.get(7)?,
                benchmark_url: r.get(8)?,
                repo_url: r.get(9)?,
                colab_url: r.get(10)?,
                drive_url: r.get(11)?,
                github_url: r.get(12)?,
                overleaf_url: r.get(13)?,
                dataset_notes: r.get(14)?,
                methodology_notes: r.get(15)?,
                links_json: r.get(16)?,
                benchmark_json: r.get(17)?,
                updated_at: r.get(18)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    pub fn list_surveys(&self) -> Result<Vec<SurveyRecord>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, track_id, title, url, status, zotero_key, takeaways, updated_at
             FROM surveys ORDER BY updated_at DESC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(SurveyRecord {
                id: r.get(0)?,
                track_id: r.get(1)?,
                title: r.get(2)?,
                url: r.get(3)?,
                status: r.get(4)?,
                zotero_key: r.get(5)?,
                takeaways: r.get(6)?,
                updated_at: r.get(7)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    pub fn list_folders(&self) -> Result<Vec<FolderRecord>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, name, category, parent_id, color_tag, created_at, updated_at
             FROM folders ORDER BY name ASC",
        )?;
        let rows = stmt.query_map([], |r| {
            Ok(FolderRecord {
                id: r.get(0)?,
                name: r.get(1)?,
                category: r.get(2)?,
                parent_id: r.get(3)?,
                color_tag: r.get(4)?,
                created_at: r.get(5)?,
                updated_at: r.get(6)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    pub fn list_library_documents(&self, is_admin: bool) -> Result<Vec<LibraryDocRecord>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let sql = if is_admin {
            "SELECT id, folder_id, title, filename, file_type, content_text,
                    storage_path, file_size_bytes, is_public, summary, local_path,
                    created_at, updated_at
             FROM library_documents ORDER BY updated_at DESC"
        } else {
            "SELECT id, folder_id, title, filename, file_type, content_text,
                    storage_path, file_size_bytes, is_public, summary, local_path,
                    created_at, updated_at
             FROM library_documents WHERE is_public = 1 ORDER BY updated_at DESC"
        };
        let mut stmt = conn.prepare(sql)?;
        let rows = stmt.query_map([], Self::row_to_lib_doc)?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    pub fn clear_local_doc_paths(&self) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute("UPDATE library_documents SET local_path = NULL", [])?;
        Ok(())
    }

    /// Clears private cached records when signing out from Shounak to Guest.
    pub fn purge_private_documents(&self) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM library_documents WHERE is_public = 0", [])?;
        Ok(())
    }

    pub fn export_backup_json(&self, is_admin: bool) -> Result<String, CoreError> {
        let snap = self.load_workspace_snapshot(is_admin)?;
        let payload = serde_json::json!({
            "app": "Project McLM",
            "schemaVersion": 2,
            "exportedAt": Utc::now().to_rfc3339(),
            "research_records": {
                "tracks": snap.tracks,
                "papers": snap.papers,
                "surveys": snap.surveys,
            },
            "library": {
                "folders": snap.folders,
                "documents": snap.documents.iter().map(|d| serde_json::json!({
                    "id": d.id,
                    "folder_id": d.folder_id,
                    "title": d.title,
                    "file_type": d.file_type,
                    "storage_path": d.storage_path,
                    "file_size_bytes": d.file_size_bytes,
                    "is_public": d.is_public,
                    "updated_at": d.updated_at,
                })).collect::<Vec<_>>()
            }
        });
        serde_json::to_string_pretty(&payload).map_err(Into::into)
    }

    fn row_to_lib_doc(r: &rusqlite::Row<'_>) -> rusqlite::Result<LibraryDocRecord> {
        Ok(LibraryDocRecord {
            id: r.get(0)?,
            folder_id: r.get(1)?,
            title: r.get(2)?,
            filename: r.get(3)?,
            file_type: r.get(4)?,
            content_text: r.get(5)?,
            storage_path: r.get(6)?,
            file_size_bytes: r.get(7)?,
            is_public: r.get::<_, i32>(8)? != 0,
            summary: r.get(9)?,
            local_path: r.get(10)?,
            created_at: r.get(11)?,
            updated_at: r.get(12)?,
        })
    }

    // =========================================================================
    // Legacy native document + annotation + outbox helpers
    // =========================================================================
    pub fn upsert_document(&self, doc: &DocumentMeta) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            r#"
            INSERT INTO documents (
                id, user_id, title, file_type, storage_path, local_path,
                file_size_bytes, checksum_sha256, folder, is_starred,
                last_page_index, last_scroll_offset, created_at, updated_at, deleted_at
            ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,?13,?14,?15)
            ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                file_type = excluded.file_type,
                storage_path = excluded.storage_path,
                local_path = COALESCE(excluded.local_path, documents.local_path),
                file_size_bytes = excluded.file_size_bytes,
                checksum_sha256 = excluded.checksum_sha256,
                folder = excluded.folder,
                is_starred = excluded.is_starred,
                last_page_index = excluded.last_page_index,
                last_scroll_offset = excluded.last_scroll_offset,
                updated_at = excluded.updated_at,
                deleted_at = excluded.deleted_at
            "#,
            params![
                doc.id,
                doc.user_id,
                doc.title,
                doc.file_type.as_str(),
                doc.storage_path,
                doc.local_path,
                doc.file_size_bytes,
                doc.checksum_sha256,
                doc.folder,
                if doc.is_starred { 1 } else { 0 },
                doc.last_page_index,
                doc.last_scroll_offset,
                doc.created_at,
                doc.updated_at,
                doc.deleted_at,
            ],
        )?;
        Ok(())
    }

    pub fn get_document(&self, id: &str) -> Result<Option<DocumentMeta>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, user_id, title, file_type, storage_path, local_path, file_size_bytes,
                    checksum_sha256, folder, is_starred, last_page_index, last_scroll_offset,
                    created_at, updated_at, deleted_at
             FROM documents WHERE id = ?1",
        )?;
        let mut rows = stmt.query(params![id])?;
        if let Some(row) = rows.next()? {
            Ok(Some(Self::row_to_doc(row)?))
        } else {
            Ok(None)
        }
    }

    pub fn list_documents(&self, filter: &DocFilter) -> Result<Vec<DocumentMeta>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, user_id, title, file_type, storage_path, local_path, file_size_bytes,
                    checksum_sha256, folder, is_starred, last_page_index, last_scroll_offset,
                    created_at, updated_at, deleted_at
             FROM documents WHERE deleted_at IS NULL ORDER BY updated_at DESC",
        )?;
        let rows = stmt.query_map([], Self::row_to_doc)?;
        let mut out = Vec::new();
        for item in rows {
            let doc = item?;
            if filter.starred_only && !doc.is_starred {
                continue;
            }
            if let Some(ref f) = filter.folder {
                if !f.is_empty() && doc.folder != *f {
                    continue;
                }
            }
            if let Some(ref ft) = filter.file_type {
                if doc.file_type != *ft {
                    continue;
                }
            }
            if let Some(ref q) = filter.query {
                let needle = q.trim().to_ascii_lowercase();
                if !needle.is_empty()
                    && !doc.title.to_ascii_lowercase().contains(&needle)
                    && !doc.folder.to_ascii_lowercase().contains(&needle)
                {
                    continue;
                }
            }
            out.push(doc);
        }
        Ok(out)
    }

    pub fn upsert_annotation(&self, ann: &Annotation) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            r#"
            INSERT INTO annotations (
                id, document_id, user_id, page_index, annotation_type,
                payload_json, created_at, updated_at
            ) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)
            ON CONFLICT(id) DO UPDATE SET
                payload_json = excluded.payload_json,
                updated_at = excluded.updated_at
            "#,
            params![
                ann.id,
                ann.document_id,
                ann.user_id,
                ann.page_index,
                ann.annotation_type.as_str(),
                ann.payload_json,
                ann.created_at,
                ann.updated_at,
            ],
        )?;
        Ok(())
    }

    pub fn list_annotations(&self, doc_id: &str) -> Result<Vec<Annotation>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, document_id, user_id, page_index, annotation_type, payload_json, created_at, updated_at
             FROM annotations WHERE document_id = ?1 ORDER BY page_index ASC, created_at ASC",
        )?;
        let rows = stmt.query_map(params![doc_id], |row| {
            Ok(Annotation {
                id: row.get(0)?,
                document_id: row.get(1)?,
                user_id: row.get(2)?,
                page_index: row.get(3)?,
                annotation_type: AnnotationType::from_str_lossy(&row.get::<_, String>(4)?),
                payload_json: row.get(5)?,
                created_at: row.get(6)?,
                updated_at: row.get(7)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    pub fn enqueue_outbox(
        &self,
        entity_type: &str,
        entity_id: &str,
        operation: &str,
        payload_json: &str,
    ) -> Result<String, CoreError> {
        let id = Uuid::new_v4().to_string();
        let now = Utc::now().to_rfc3339();
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "INSERT INTO sync_outbox (id, entity_type, entity_id, operation, payload_json, attempts, created_at)
             VALUES (?1,?2,?3,?4,?5,0,?6)",
            params![id, entity_type, entity_id, operation, payload_json, now],
        )?;
        Ok(id)
    }

    pub fn list_outbox(&self) -> Result<Vec<SyncOutboxItem>, CoreError> {
        let conn = self.conn.lock().unwrap();
        let mut stmt = conn.prepare(
            "SELECT id, entity_type, entity_id, operation, payload_json, attempts, created_at
             FROM sync_outbox ORDER BY created_at ASC",
        )?;
        let rows = stmt.query_map([], |row| {
            Ok(SyncOutboxItem {
                id: row.get(0)?,
                entity_type: row.get(1)?,
                entity_id: row.get(2)?,
                operation: row.get(3)?,
                payload_json: row.get(4)?,
                attempts: row.get(5)?,
                created_at: row.get(6)?,
            })
        })?;
        rows.collect::<Result<Vec<_>, _>>().map_err(Into::into)
    }

    pub fn delete_outbox_item(&self, id: &str) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute("DELETE FROM sync_outbox WHERE id = ?1", params![id])?;
        Ok(())
    }

    pub fn bump_outbox_attempt(&self, id: &str) -> Result<(), CoreError> {
        let conn = self.conn.lock().unwrap();
        conn.execute(
            "UPDATE sync_outbox SET attempts = attempts + 1 WHERE id = ?1",
            params![id],
        )?;
        Ok(())
    }

    pub fn pending_outbox_count(&self) -> Result<u32, CoreError> {
        let conn = self.conn.lock().unwrap();
        let count: u32 = conn.query_row("SELECT COUNT(*) FROM sync_outbox", [], |r| r.get(0))?;
        Ok(count)
    }

    fn row_to_doc(row: &rusqlite::Row<'_>) -> rusqlite::Result<DocumentMeta> {
        Ok(DocumentMeta {
            id: row.get(0)?,
            user_id: row.get(1)?,
            title: row.get(2)?,
            file_type: FileType::from_str_lossy(&row.get::<_, String>(3)?),
            storage_path: row.get(4)?,
            local_path: row.get(5)?,
            file_size_bytes: row.get(6)?,
            checksum_sha256: row.get(7)?,
            folder: row.get(8)?,
            is_starred: row.get::<_, i32>(9)? != 0,
            last_page_index: row.get(10)?,
            last_scroll_offset: row.get(11)?,
            created_at: row.get(12)?,
            updated_at: row.get(13)?,
            deleted_at: row.get(14)?,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mirrors_tracks_papers_surveys_and_library() {
        let db = LocalDb::open_in_memory().unwrap();
        db.replace_tracks(&[TrackRecord {
            id: "t-1".into(),
            name: "Track 1".into(),
            description: "Hallucination detection".into(),
            is_active: true,
            sort_order: 1,
            created_at: "2027-01-01T00:00:00Z".into(),
        }])
        .unwrap();
        db.replace_library_documents(&[
            LibraryDocRecord {
                id: "pub-1".into(),
                folder_id: None,
                title: "Public Paper".into(),
                filename: "pub.pdf".into(),
                file_type: "pdf".into(),
                content_text: "".into(),
                storage_path: Some("pub-1/pub.pdf".into()),
                file_size_bytes: 1200,
                is_public: true,
                summary: "Public".into(),
                local_path: Some("/tmp/pub.pdf".into()),
                created_at: "2027-01-01T00:00:00Z".into(),
                updated_at: "2027-01-01T00:00:00Z".into(),
            },
            LibraryDocRecord {
                id: "priv-1".into(),
                folder_id: None,
                title: "Private Draft".into(),
                filename: "priv.md".into(),
                file_type: "md".into(),
                content_text: "# Secret".into(),
                storage_path: None,
                file_size_bytes: 8,
                is_public: false,
                summary: "Secret".into(),
                local_path: None,
                created_at: "2027-01-01T00:00:00Z".into(),
                updated_at: "2027-01-01T00:00:00Z".into(),
            },
        ])
        .unwrap();

        assert_eq!(db.load_workspace_snapshot(true).unwrap().documents.len(), 2);
        assert_eq!(db.load_workspace_snapshot(false).unwrap().documents.len(), 1);
        assert_eq!(
            db.get_library_document("pub-1").unwrap().unwrap().local_path.as_deref(),
            Some("/tmp/pub.pdf")
        );
    }
}
