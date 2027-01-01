use crate::models::{
    Annotation, AnnotationType, DocFilter, DocumentMeta, FileType, SyncOutboxItem,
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
        conn.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;")?;
        let db = Self {
            conn: Mutex::new(conn),
        };
        db.run_migrations()?;
        Ok(db)
    }

    pub fn open_in_memory() -> Result<Self, CoreError> {
        let conn = Connection::open_in_memory()?;
        conn.execute_batch("PRAGMA foreign_keys = ON;")?;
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
                updated_at TEXT NOT NULL,
                FOREIGN KEY(document_id) REFERENCES documents(id) ON DELETE CASCADE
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

            CREATE INDEX IF NOT EXISTS idx_docs_updated ON documents(updated_at DESC);
            CREATE INDEX IF NOT EXISTS idx_ann_doc ON annotations(document_id);
            CREATE INDEX IF NOT EXISTS idx_outbox_created ON sync_outbox(created_at ASC);
            "#,
        )?;
        Ok(())
    }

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
             FROM documents
             WHERE deleted_at IS NULL
             ORDER BY updated_at DESC",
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
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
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
        let mut out = Vec::new();
        for item in rows {
            out.push(item?);
        }
        Ok(out)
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
    fn migrates_and_filters_documents() {
        let db = LocalDb::open_in_memory().unwrap();
        let now = Utc::now().to_rfc3339();
        let doc = DocumentMeta {
            id: "d-1".into(),
            user_id: "u-1".into(),
            title: "Attention Is All You Need".into(),
            file_type: FileType::Pdf,
            storage_path: "u-1/d-1.pdf".into(),
            local_path: None,
            file_size_bytes: 1024,
            checksum_sha256: None,
            folder: "Research".into(),
            is_starred: true,
            last_page_index: 2,
            last_scroll_offset: 0.25,
            created_at: now.clone(),
            updated_at: now,
            deleted_at: None,
        };
        db.upsert_document(&doc).unwrap();
        db.enqueue_outbox("document", "d-1", "CREATE", "{}").unwrap();
        assert_eq!(db.pending_outbox_count().unwrap(), 1);
        let hits = db
            .list_documents(&DocFilter {
                query: Some("attention".into()),
                starred_only: true,
                ..Default::default()
            })
            .unwrap();
        assert_eq!(hits.len(), 1);
    }
}
