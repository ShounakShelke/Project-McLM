use crate::db::LocalDb;
use crate::models::{
    build_doc_summary, derive_doc_filename, DocumentMeta, FileType, FolderRecord, LibraryDocRecord,
    PaperRecord, SurveyRecord, SyncReport, TrackRecord,
};
use crate::CoreError;
use chrono::{DateTime, Utc};
use reqwest::Client;
use serde::Deserialize;
use std::sync::Arc;

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ConflictWinner {
    Local,
    Remote,
    KeepConflictCopy,
}

/// Last-Write-Wins metadata merge with binary conflict-copy preservation.
pub fn resolve_conflict(local: &DocumentMeta, remote: &DocumentMeta) -> ConflictWinner {
    let binary_differs = match (&local.checksum_sha256, &remote.checksum_sha256) {
        (Some(a), Some(b)) => a != b,
        _ => false,
    };

    let l_ts = DateTime::parse_from_rfc3339(&local.updated_at).ok();
    let r_ts = DateTime::parse_from_rfc3339(&remote.updated_at).ok();

    match (l_ts, r_ts) {
        (Some(l), Some(r)) if binary_differs && (l - r).num_seconds().abs() <= 5 => {
            ConflictWinner::KeepConflictCopy
        }
        (Some(l), Some(r)) if l >= r => ConflictWinner::Local,
        (Some(_), Some(_)) => ConflictWinner::Remote,
        _ => ConflictWinner::Local,
    }
}

// Raw Supabase PostgREST rows matching web/src/storage/db.ts & libraryStore.ts
#[derive(Debug, Deserialize)]
struct SupabaseTrackRow {
    id: String,
    name: Option<String>,
    description: Option<String>,
    is_active: Option<bool>,
    sort_order: Option<i32>,
    created_at: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SupabasePaperRow {
    id: String,
    track_id: Option<String>,
    code: Option<String>,
    title: Option<String>,
    status: Option<String>,
    target_venue: Option<String>,
    paper_url: Option<String>,
    benchmark_name: Option<String>,
    benchmark_url: Option<String>,
    repo_url: Option<String>,
    colab_url: Option<String>,
    drive_url: Option<String>,
    github_url: Option<String>,
    overleaf_url: Option<String>,
    dataset_notes: Option<String>,
    methodology_notes: Option<String>,
    links: Option<serde_json::Value>,
    benchmark: Option<serde_json::Value>,
    updated_at: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SupabaseSurveyRow {
    id: String,
    track_id: Option<String>,
    title: Option<String>,
    url: Option<String>,
    status: Option<String>,
    zotero_key: Option<String>,
    takeaways: Option<String>,
    updated_at: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SupabaseFolderRow {
    id: String,
    name: Option<String>,
    category: Option<String>,
    parent_id: Option<String>,
    color_tag: Option<String>,
    created_at: Option<String>,
    updated_at: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SupabaseDocumentRow {
    id: String,
    folder_id: Option<String>,
    title: Option<String>,
    file_type: Option<String>,
    content_text: Option<String>,
    storage_path: Option<String>,
    file_size_bytes: Option<i64>,
    is_public: Option<bool>,
    created_at: Option<String>,
    updated_at: Option<String>,
}

pub struct SyncEngine {
    http: Client,
    supabase_url: String,
    anon_key: String,
    db: Arc<LocalDb>,
}

impl SyncEngine {
    pub fn new(supabase_url: String, anon_key: String, db: Arc<LocalDb>) -> Self {
        Self {
            http: Client::builder()
                .timeout(std::time::Duration::from_secs(25))
                .build()
                .unwrap_or_else(|_| Client::new()),
            supabase_url: supabase_url.trim_end_matches('/').to_string(),
            anon_key,
            db,
        }
    }

    async fn fetch_json<T: for<'de> Deserialize<'de>>(
        &self,
        path_and_query: &str,
        access_token: Option<&str>,
    ) -> Result<Vec<T>, CoreError> {
        let url = format!("{}/rest/v1/{}", self.supabase_url, path_and_query);
        let mut req = self.http.get(&url).header("apikey", &self.anon_key);
        if let Some(tok) = access_token.filter(|s| !s.trim().is_empty()) {
            req = req.bearer_auth(tok);
        }
        let resp = req.send().await?;
        if !resp.status().is_success() {
            let status = resp.status();
            let text = resp.text().await.unwrap_or_default();
            return Err(CoreError::Sync(format!("{path_and_query} HTTP {status}: {text}")));
        }
        Ok(resp.json::<Vec<T>>().await?)
    }

    /// Full bidirectional mirror pull from the EXACT SAME Supabase tables used by web/:
    /// `tracks`, `papers`, `surveys`, `folders`, `documents`.
    /// Works for BOTH Shounak (Admin with JWT) and Guest (anon, public docs only).
    pub async fn sync_workspace(
        &self,
        access_token: Option<&str>,
        is_admin: bool,
    ) -> Result<SyncReport, CoreError> {
        let docs_query = if is_admin {
            "documents?select=*&order=updated_at.desc"
        } else {
            "documents?select=*&is_public=eq.true&order=updated_at.desc"
        };

        let (tracks_res, papers_res, surveys_res, folders_res, docs_res) = tokio::join!(
            self.fetch_json::<SupabaseTrackRow>(
                "tracks?select=*&order=sort_order.asc",
                access_token
            ),
            self.fetch_json::<SupabasePaperRow>(
                "papers?select=*&order=updated_at.desc",
                access_token
            ),
            self.fetch_json::<SupabaseSurveyRow>(
                "surveys?select=*&order=updated_at.desc",
                access_token
            ),
            self.fetch_json::<SupabaseFolderRow>(
                "folders?select=*&order=name.asc",
                access_token
            ),
            self.fetch_json::<SupabaseDocumentRow>(docs_query, access_token),
        );

        let mut report = SyncReport {
            completed_at: Utc::now().to_rfc3339(),
            ..Default::default()
        };
        let mut errors = Vec::new();

        match tracks_res {
            Ok(rows) => {
                let mapped: Vec<TrackRecord> = rows
                    .into_iter()
                    .map(|r| TrackRecord {
                        id: r.id,
                        name: r.name.unwrap_or_default(),
                        description: r.description.unwrap_or_default(),
                        is_active: r.is_active.unwrap_or(false),
                        sort_order: r.sort_order.unwrap_or(0),
                        created_at: r.created_at.unwrap_or_default(),
                    })
                    .collect();
                self.db.replace_tracks(&mapped)?;
                report.tracks_count = mapped.len() as u32;
                report.pulled += mapped.len() as u32;
            }
            Err(e) => {
                report.failed += 1;
                errors.push(e.to_string());
            }
        }

        match papers_res {
            Ok(rows) => {
                let mapped: Vec<PaperRecord> = rows
                    .into_iter()
                    .map(|r| PaperRecord {
                        id: r.id,
                        track_id: r.track_id.unwrap_or_default(),
                        code: r.code.unwrap_or_default(),
                        title: r.title.unwrap_or_default(),
                        status: r.status.unwrap_or_else(|| "Literature Review".into()),
                        target_venue: r.target_venue.unwrap_or_default(),
                        paper_url: r.paper_url.unwrap_or_default(),
                        benchmark_name: r.benchmark_name.unwrap_or_default(),
                        benchmark_url: r.benchmark_url.unwrap_or_default(),
                        repo_url: r.repo_url.unwrap_or_default(),
                        colab_url: r.colab_url.unwrap_or_default(),
                        drive_url: r.drive_url.unwrap_or_default(),
                        github_url: r.github_url.unwrap_or_default(),
                        overleaf_url: r.overleaf_url.unwrap_or_default(),
                        dataset_notes: r.dataset_notes.unwrap_or_default(),
                        methodology_notes: r.methodology_notes.unwrap_or_default(),
                        links_json: r
                            .links
                            .map(|v| serde_json::to_string(&v).unwrap_or_else(|_| "[]".into()))
                            .unwrap_or_else(|| "[]".into()),
                        benchmark_json: r
                            .benchmark
                            .map(|v| {
                                serde_json::to_string(&v)
                                    .unwrap_or_else(|_| "{\"runs\":[]}".into())
                            })
                            .unwrap_or_else(|| "{\"runs\":[]}".into()),
                        updated_at: r.updated_at.unwrap_or_default(),
                    })
                    .collect();
                self.db.replace_papers(&mapped)?;
                report.papers_count = mapped.len() as u32;
                report.pulled += mapped.len() as u32;
            }
            Err(e) => {
                report.failed += 1;
                errors.push(e.to_string());
            }
        }

        match surveys_res {
            Ok(rows) => {
                let mapped: Vec<SurveyRecord> = rows
                    .into_iter()
                    .map(|r| SurveyRecord {
                        id: r.id,
                        track_id: r.track_id.unwrap_or_default(),
                        title: r.title.unwrap_or_default(),
                        url: r.url.unwrap_or_default(),
                        status: r.status.unwrap_or_else(|| "To Read".into()),
                        zotero_key: r.zotero_key.unwrap_or_default(),
                        takeaways: r.takeaways.unwrap_or_default(),
                        updated_at: r.updated_at.unwrap_or_default(),
                    })
                    .collect();
                self.db.replace_surveys(&mapped)?;
                report.surveys_count = mapped.len() as u32;
                report.pulled += mapped.len() as u32;
            }
            Err(e) => {
                report.failed += 1;
                errors.push(e.to_string());
            }
        }

        match folders_res {
            Ok(rows) => {
                let mapped: Vec<FolderRecord> = rows
                    .into_iter()
                    .map(|r| {
                        let cat = match r.category.as_deref() {
                            Some("Research") | Some("Engineering") | Some("Notes")
                            | Some("Reports") | Some("Archive") => r.category.unwrap(),
                            _ => "Research".into(),
                        };
                        FolderRecord {
                            id: r.id,
                            name: r.name.unwrap_or_default(),
                            category: cat,
                            parent_id: r.parent_id,
                            color_tag: r.color_tag,
                            created_at: r.created_at.unwrap_or_default(),
                            updated_at: r.updated_at.unwrap_or_default(),
                        }
                    })
                    .collect();
                self.db.replace_folders(&mapped)?;
                report.folders_count = mapped.len() as u32;
                report.pulled += mapped.len() as u32;
            }
            Err(e) => {
                report.failed += 1;
                errors.push(e.to_string());
            }
        }

        match docs_res {
            Ok(rows) => {
                let mapped: Vec<LibraryDocRecord> = rows
                    .into_iter()
                    .map(|r| {
                        let title = r.title.unwrap_or_default();
                        let ft = FileType::normalize_web_doc_type(
                            r.file_type.as_deref(),
                            &title,
                            r.storage_path.as_deref(),
                        );
                        let filename =
                            derive_doc_filename(&title, &ft, r.storage_path.as_deref());
                        let content_text = r.content_text.unwrap_or_default();
                        let file_size_bytes =
                            r.file_size_bytes.unwrap_or(content_text.len() as i64);
                        let summary = build_doc_summary(&content_text);
                        LibraryDocRecord {
                            id: r.id,
                            folder_id: r.folder_id,
                            title,
                            filename,
                            file_type: ft.as_str().to_string(),
                            content_text,
                            storage_path: r.storage_path,
                            file_size_bytes,
                            is_public: r.is_public.unwrap_or(true),
                            summary,
                            local_path: None,
                            created_at: r.created_at.unwrap_or_default(),
                            updated_at: r.updated_at.unwrap_or_default(),
                        }
                    })
                    .collect();
                self.db.replace_library_documents(&mapped)?;
                report.documents_count = mapped.len() as u32;
                report.pulled += mapped.len() as u32;
            }
            Err(e) => {
                report.failed += 1;
                errors.push(e.to_string());
            }
        }

        if !errors.is_empty() {
            report.error_message = Some(errors.join(" | "));
        }
        let now = Utc::now().to_rfc3339();
        let _ = self.db.set_meta("last_synced_at", &now);
        report.completed_at = now;
        Ok(report)
    }

    pub async fn sync_now(&self, access_token: &str) -> Result<SyncReport, CoreError> {
        self.sync_workspace(Some(access_token), true).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample_doc(ts: &str, checksum: &str) -> DocumentMeta {
        DocumentMeta {
            id: "1".into(),
            user_id: "u".into(),
            title: "Paper".into(),
            file_type: FileType::Pdf,
            storage_path: "u/1.pdf".into(),
            local_path: None,
            file_size_bytes: 100,
            checksum_sha256: Some(checksum.into()),
            folder: "Root".into(),
            is_starred: false,
            last_page_index: 0,
            last_scroll_offset: 0.0,
            created_at: ts.into(),
            updated_at: ts.into(),
            deleted_at: None,
        }
    }

    #[test]
    fn resolves_lww_and_conflict_copy() {
        let local = sample_doc("2027-01-01T10:00:02Z", "aaa");
        let remote_same_window = sample_doc("2027-01-01T10:00:00Z", "bbb");
        assert_eq!(
            resolve_conflict(&local, &remote_same_window),
            ConflictWinner::KeepConflictCopy
        );

        let remote_newer = sample_doc("2027-01-01T10:05:00Z", "bbb");
        assert_eq!(resolve_conflict(&local, &remote_newer), ConflictWinner::Remote);
    }
}
