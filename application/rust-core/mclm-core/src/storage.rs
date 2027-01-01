use crate::CoreError;
use reqwest::Client;
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};

pub const STORAGE_BUCKET: &str = "mclm-files";

pub struct StorageClient {
    http: Client,
    supabase_url: String,
    anon_key: String,
    files_dir: PathBuf,
}

impl StorageClient {
    pub fn new(supabase_url: String, anon_key: String, files_dir: PathBuf) -> Self {
        Self {
            http: Client::new(),
            supabase_url: supabase_url.trim_end_matches('/').to_string(),
            anon_key,
            files_dir,
        }
    }

    pub fn local_cache_path(&self, doc_id: &str, ext: &str) -> PathBuf {
        self.files_dir.join(format!("{doc_id}.{ext}"))
    }

    pub fn sha256_hex(bytes: &[u8]) -> String {
        let mut hasher = Sha256::new();
        hasher.update(bytes);
        hex::encode(hasher.finalize())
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
        let url = format!(
            "{}/storage/v1/object/authenticated/{}/{}",
            self.supabase_url, STORAGE_BUCKET, storage_path
        );
        let resp = self
            .http
            .get(url)
            .header("apikey", &self.anon_key)
            .bearer_auth(access_token)
            .send()
            .await?;

        if !resp.status().is_success() {
            let text = resp.text().await.unwrap_or_default();
            return Err(CoreError::Sync(format!("Storage download failed: {text}")));
        }
        let bytes = resp.bytes().await?.to_vec();
        if let Some(parent) = target.parent() {
            tokio::fs::create_dir_all(parent).await?;
        }
        tokio::fs::write(target, &bytes).await?;
        Ok(bytes)
    }
}
