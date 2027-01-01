use crate::CoreError;
use reqwest::Client;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};

/// Matches `web/src/storage/supabaseClient.ts` LIBRARY_BUCKET exactly.
pub const STORAGE_BUCKET: &str = "library-files";

pub struct StorageClient {
    http: Client,
    supabase_url: String,
    anon_key: String,
    files_dir: PathBuf,
}

impl StorageClient {
    pub fn new(supabase_url: String, anon_key: String, files_dir: PathBuf) -> Self {
        Self {
            http: Client::builder()
                .timeout(std::time::Duration::from_secs(60))
                .build()
                .unwrap_or_else(|_| Client::new()),
            supabase_url: supabase_url.trim_end_matches('/').to_string(),
            anon_key,
            files_dir,
        }
    }

    pub fn public_file_url(&self, storage_path: &str) -> String {
        let encoded = storage_path
            .split('/')
            .map(|seg| seg.replace(' ', "%20"))
            .collect::<Vec<_>>()
            .join("/");
        format!(
            "{}/storage/v1/object/public/{}/{}",
            self.supabase_url, STORAGE_BUCKET, encoded
        )
    }

    pub fn local_cache_path(&self, doc_id: &str, filename: &str) -> PathBuf {
        let safe: String = filename
            .chars()
            .map(|c| {
                if c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-') {
                    c
                } else {
                    '_'
                }
            })
            .collect();
        let name = if safe.is_empty() { "file.bin".into() } else { safe };
        self.files_dir.join(doc_id).join(name)
    }

    pub fn sha256_hex(bytes: &[u8]) -> String {
        let mut hasher = Sha256::new();
        hasher.update(bytes);
        hex::encode(hasher.finalize())
    }

    pub async fn download_library_file(
        &self,
        access_token: Option<&str>,
        storage_path: &str,
        target: &Path,
    ) -> Result<Vec<u8>, CoreError> {
        let encoded = storage_path
            .split('/')
            .map(|seg| seg.replace(' ', "%20"))
            .collect::<Vec<_>>()
            .join("/");

        // Try public bucket endpoint first (matches web/src/storage/libraryStore.ts)
        let public_url = format!(
            "{}/storage/v1/object/public/{}/{}",
            self.supabase_url, STORAGE_BUCKET, encoded
        );
        let mut req = self.http.get(&public_url).header("apikey", &self.anon_key);
        if let Some(tok) = access_token.filter(|t| !t.trim().is_empty()) {
            req = req.bearer_auth(tok);
        }
        let resp = req.send().await?;

        let bytes = if resp.status().is_success() {
            resp.bytes().await?.to_vec()
        } else if let Some(tok) = access_token.filter(|t| !t.trim().is_empty()) {
            // Fallback to authenticated endpoint if bucket policy requires auth
            let auth_url = format!(
                "{}/storage/v1/object/authenticated/{}/{}",
                self.supabase_url, STORAGE_BUCKET, encoded
            );
            let auth_resp = self
                .http
                .get(&auth_url)
                .header("apikey", &self.anon_key)
                .bearer_auth(tok)
                .send()
                .await?;
            if !auth_resp.status().is_success() {
                let text = auth_resp.text().await.unwrap_or_default();
                return Err(CoreError::Sync(format!("Storage download failed: {text}")));
            }
            auth_resp.bytes().await?.to_vec()
        } else {
            let text = resp.text().await.unwrap_or_default();
            return Err(CoreError::Sync(format!("Storage download failed: {text}")));
        };

        if let Some(parent) = target.parent() {
            tokio::fs::create_dir_all(parent).await?;
        }
        tokio::fs::write(target, &bytes).await?;
        Ok(bytes)
    }

    pub async fn upload_blob(
        &self,
        access_token: &str,
        storage_path: &str,
        bytes: &[u8],
        content_type: &str,
    ) -> Result<String, CoreError> {
        let url = format!(
            "{}/storage/v1/object/{}/{}",
            self.supabase_url, STORAGE_BUCKET, storage_path
        );
        let resp = self
            .http
            .post(url)
            .header("apikey", &self.anon_key)
            .header("x-upsert", "true")
            .header("Content-Type", content_type)
            .bearer_auth(access_token)
            .body(bytes.to_vec())
            .send()
            .await?;

        if !resp.status().is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(CoreError::Sync(format!("Storage upload failed: {text}")));
        }
        Ok(Self::sha256_hex(bytes))
    }

    pub async fn download_blob(
        &self,
        access_token: &str,
        storage_path: &str,
        target: &Path,
    ) -> Result<Vec<u8>, CoreError> {
        self.download_library_file(Some(access_token), storage_path, target)
            .await
    }
}
