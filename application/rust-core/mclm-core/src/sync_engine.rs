use crate::db::LocalDb;
use crate::models::{DocumentMeta, SyncReport};
use crate::CoreError;
use chrono::{DateTime, Utc};
use reqwest::Client;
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

pub struct SyncEngine {
    http: Client,
    supabase_url: String,
    anon_key: String,
    db: Arc<LocalDb>,
}

impl SyncEngine {
    pub fn new(supabase_url: String, anon_key: String, db: Arc<LocalDb>) -> Self {
        Self {
            http: Client::new(),
            supabase_url: supabase_url.trim_end_matches('/').to_string(),
            anon_key,
            db,
        }
    }

    pub async fn sync_now(&self, access_token: &str) -> Result<SyncReport, CoreError> {
        let mut report = SyncReport {
            completed_at: Utc::now().to_rfc3339(),
            ..Default::default()
        };

        // 1. Flush outbox mutations to Supabase PostgREST
        let items = self.db.list_outbox()?;
        for item in items {
            let table = match item.entity_type.as_str() {
                "document" => "native_documents",
                "annotation" => "annotations",
                _ => {
                    self.db.delete_outbox_item(&item.id)?;
                    continue;
                }
            };
            let url = format!("{}/rest/v1/{}", self.supabase_url, table);
            let res = if item.operation == "DELETE" {
                self.http
                    .delete(format!("{url}?id=eq.{}", item.entity_id))
                    .header("apikey", &self.anon_key)
                    .bearer_auth(access_token)
                    .send()
                    .await
            } else {
                self.http
                    .post(url)
                    .header("apikey", &self.anon_key)
                    .header("Prefer", "resolution=merge-duplicates")
                    .header("Content-Type", "application/json")
                    .bearer_auth(access_token)
                    .body(item.payload_json.clone())
                    .send()
                    .await
            };

            match res {
                Ok(resp) if resp.status().is_success() => {
                    self.db.delete_outbox_item(&item.id)?;
                    report.pushed += 1;
                }
                _ => {
                    let _ = self.db.bump_outbox_attempt(&item.id);
                    report.failed += 1;
                }
            }
        }

        // 2. Pull remote document updates & resolve conflicts
        let pull_url = format!(
            "{}/rest/v1/native_documents?select=*&order=updated_at.desc",
            self.supabase_url
        );
        if let Ok(resp) = self
            .http
            .get(pull_url)
            .header("apikey", &self.anon_key)
            .bearer_auth(access_token)
            .send()
            .await
        {
            if resp.status().is_success() {
                if let Ok(remote_docs) = resp.json::<Vec<DocumentMeta>>().await {
                    for remote in remote_docs {
                        match self.db.get_document(&remote.id)? {
                            None => {
                                self.db.upsert_document(&remote)?;
                                report.pulled += 1;
                            }
                            Some(local) => match resolve_conflict(&local, &remote) {
                                ConflictWinner::Remote => {
                                    self.db.upsert_document(&remote)?;
                                    report.pulled += 1;
                                }
                                ConflictWinner::KeepConflictCopy => {
                                    let mut copy = local.clone();
                                    copy.id = format!("{}-conflict", local.id);
                                    copy.title = format!("{} (Conflict Copy)", local.title);
                                    self.db.upsert_document(&copy)?;
                                    self.db.upsert_document(&remote)?;
                                    report.conflicts_resolved += 1;
                                }
                                ConflictWinner::Local => {}
                            },
                        }
                    }
                }
            }
        }

        report.completed_at = Utc::now().to_rfc3339();
        Ok(report)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::models::FileType;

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
