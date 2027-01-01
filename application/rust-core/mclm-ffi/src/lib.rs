use mclm_core::auth::guest_profile;
use mclm_core::{
    AuthClient, AuthSession, FileType, LocalDb, StorageClient, SyncEngine, WorkspaceSnapshot,
};
use mclm_doc::{parse_content_for_reading, parse_ooxml_read_blocks};
use mclm_pdf::{extract_reflow_blocks, search_pdf_text};
use once_cell::sync::Lazy;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use thiserror::Error;

uniffi::setup_scaffolding!();

struct AppState {
    db: Arc<LocalDb>,
    auth: Arc<AuthClient>,
    sync: Arc<SyncEngine>,
    storage: Arc<StorageClient>,
    files_dir: PathBuf,
    role: Option<String>, // Some("shounak") | Some("guest") | None
    session: Option<AuthSession>,
}

static STATE: Lazy<Mutex<Option<AppState>>> = Lazy::new(|| Mutex::new(None));

#[derive(Debug, Error, uniffi::Error)]
pub enum MclmError {
    #[error("App not initialized")]
    NotInitialized,
    #[error("{msg}")]
    Auth { msg: String },
    #[error("Database error: {msg}")]
    Database { msg: String },
    #[error("Document error: {msg}")]
    Document { msg: String },
    #[error("PDF error: {msg}")]
    Pdf { msg: String },
    #[error("Sync error: {msg}")]
    Sync { msg: String },
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiUserProfile {
    pub id: String,
    pub email: String,
    pub display_name: String,
    pub role: String,
    pub is_admin: bool,
    pub theme: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiSessionStatus {
    pub is_authenticated: bool,
    pub offline_mode: bool,
    pub role: Option<String>,
    pub user: Option<FfiUserProfile>,
    pub refreshed_token: Option<String>,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiTrack {
    pub id: String,
    pub name: String,
    pub description: String,
    pub is_active: bool,
    pub sort_order: i32,
    pub created_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiPaper {
    pub id: String,
    pub track_id: String,
    pub code: String,
    pub title: String,
    pub status: String,
    pub target_venue: String,
    pub paper_url: String,
    pub benchmark_name: String,
    pub benchmark_url: String,
    pub repo_url: String,
    pub colab_url: String,
    pub drive_url: String,
    pub github_url: String,
    pub overleaf_url: String,
    pub dataset_notes: String,
    pub methodology_notes: String,
    pub links_json: String,
    pub benchmark_json: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiSurvey {
    pub id: String,
    pub track_id: String,
    pub title: String,
    pub url: String,
    pub status: String,
    pub zotero_key: String,
    pub takeaways: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiFolder {
    pub id: String,
    pub name: String,
    pub category: String,
    pub parent_id: Option<String>,
    pub color_tag: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiLibraryDoc {
    pub id: String,
    pub folder_id: Option<String>,
    pub title: String,
    pub filename: String,
    pub file_type: String,
    pub content_text: String,
    pub storage_path: Option<String>,
    pub public_url: Option<String>,
    pub file_size_bytes: i64,
    pub is_public: bool,
    pub summary: String,
    pub local_path: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiWorkspaceSnapshot {
    pub tracks: Vec<FfiTrack>,
    pub papers: Vec<FfiPaper>,
    pub surveys: Vec<FfiSurvey>,
    pub folders: Vec<FfiFolder>,
    pub documents: Vec<FfiLibraryDoc>,
    pub last_synced_at: Option<String>,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiSyncReport {
    pub tracks_count: u32,
    pub papers_count: u32,
    pub surveys_count: u32,
    pub folders_count: u32,
    pub documents_count: u32,
    pub failed: u32,
    pub error_message: Option<String>,
    pub completed_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiReadBlock {
    pub kind: String,
    pub level: u8,
    pub text: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiSignInResult {
    pub user: FfiUserProfile,
    pub refresh_token: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiPdfSearchHit {
    pub page: u32,
    pub snippet: String,
}

fn map_user(u: &mclm_core::UserProfile) -> FfiUserProfile {
    FfiUserProfile {
        id: u.id.clone(),
        email: u.email.clone(),
        display_name: u.display_name.clone(),
        role: u.role.clone(),
        is_admin: u.is_admin,
        theme: u.theme.clone(),
    }
}

fn map_snapshot(s: WorkspaceSnapshot, storage: &StorageClient) -> FfiWorkspaceSnapshot {
    FfiWorkspaceSnapshot {
        tracks: s
            .tracks
            .into_iter()
            .map(|t| FfiTrack {
                id: t.id,
                name: t.name,
                description: t.description,
                is_active: t.is_active,
                sort_order: t.sort_order,
                created_at: t.created_at,
            })
            .collect(),
        papers: s
            .papers
            .into_iter()
            .map(|p| FfiPaper {
                id: p.id,
                track_id: p.track_id,
                code: p.code,
                title: p.title,
                status: p.status,
                target_venue: p.target_venue,
                paper_url: p.paper_url,
                benchmark_name: p.benchmark_name,
                benchmark_url: p.benchmark_url,
                repo_url: p.repo_url,
                colab_url: p.colab_url,
                drive_url: p.drive_url,
                github_url: p.github_url,
                overleaf_url: p.overleaf_url,
                dataset_notes: p.dataset_notes,
                methodology_notes: p.methodology_notes,
                links_json: p.links_json,
                benchmark_json: p.benchmark_json,
                updated_at: p.updated_at,
            })
            .collect(),
        surveys: s
            .surveys
            .into_iter()
            .map(|sv| FfiSurvey {
                id: sv.id,
                track_id: sv.track_id,
                title: sv.title,
                url: sv.url,
                status: sv.status,
                zotero_key: sv.zotero_key,
                takeaways: sv.takeaways,
                updated_at: sv.updated_at,
            })
            .collect(),
        folders: s
            .folders
            .into_iter()
            .map(|f| FfiFolder {
                id: f.id,
                name: f.name,
                category: f.category,
                parent_id: f.parent_id,
                color_tag: f.color_tag,
                created_at: f.created_at,
                updated_at: f.updated_at,
            })
            .collect(),
        documents: s
            .documents
            .into_iter()
            .map(|d| {
                let public_url = d
                    .storage_path
                    .as_deref()
                    .filter(|p| !p.trim().is_empty())
                    .map(|p| storage.public_file_url(p));
                FfiLibraryDoc {
                    id: d.id,
                    folder_id: d.folder_id,
                    title: d.title,
                    filename: d.filename,
                    file_type: d.file_type,
                    content_text: d.content_text,
                    storage_path: d.storage_path,
                    public_url,
                    file_size_bytes: d.file_size_bytes,
                    is_public: d.is_public,
                    summary: d.summary,
                    local_path: d.local_path,
                    created_at: d.created_at,
                    updated_at: d.updated_at,
                }
            })
            .collect(),
        last_synced_at: s.last_synced_at,
    }
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn init_app(
    db_path: String,
    files_dir: String,
    supabase_url: String,
    supabase_key: String,
    cached_refresh_token: Option<String>,
    cached_role: Option<String>,
) -> Result<FfiSessionStatus, MclmError> {
    let db = Arc::new(
        LocalDb::open(&db_path).map_err(|e| MclmError::Database { msg: e.to_string() })?,
    );
    let auth = Arc::new(AuthClient::new(supabase_url.clone(), supabase_key.clone()));
    let sync = Arc::new(SyncEngine::new(
        supabase_url.clone(),
        supabase_key.clone(),
        Arc::clone(&db),
    ));
    let files_buf = PathBuf::from(&files_dir);
    let _ = std::fs::create_dir_all(&files_buf);
    let storage = Arc::new(StorageClient::new(supabase_url, supabase_key, files_buf.clone()));

    let mut session = None;
    let mut role = None;
    let mut offline_mode = false;
    let mut refreshed_token = None;

    if let Some(rt) = cached_refresh_token.filter(|s| !s.trim().is_empty()) {
        match auth.refresh_session(&rt).await {
            Ok(s) => {
                refreshed_token = Some(s.refresh_token.clone());
                role = Some("shounak".to_string());
                session = Some(s);
            }
            Err(e) => {
                let msg = e.to_string().to_ascii_lowercase();
                if msg.contains("admin role") || msg.contains("invalid") {
                    // Token explicitly revoked or non-admin: drop to auth gate
                    role = None;
                } else {
                    // Offline: allow cached entry for Shounak
                    offline_mode = true;
                    role = Some("shounak".to_string());
                }
            }
        }
    } else if cached_role.as_deref() == Some("guest") {
        role = Some("guest".to_string());
    }

    let user = if let Some(ref s) = session {
        Some(map_user(&s.user))
    } else if role.as_deref() == Some("guest") {
        Some(map_user(&guest_profile()))
    } else if role.as_deref() == Some("shounak") && offline_mode {
        Some(FfiUserProfile {
            id: "shounak-offline".into(),
            email: "".into(),
            display_name: "Shounak Shelke".into(),
            role: "shounak".into(),
            is_admin: true,
            theme: "dark".into(),
        })
    } else {
        None
    };

    let status = FfiSessionStatus {
        is_authenticated: role.is_some(),
        offline_mode,
        role: role.clone(),
        user,
        refreshed_token,
    };

    let mut guard = STATE.lock().unwrap();
    *guard = Some(AppState {
        db,
        auth,
        sync,
        storage,
        files_dir: files_buf,
        role,
        session,
    });
    Ok(status)
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn auth_sign_in_admin(
    email: String,
    password: String,
) -> Result<FfiSignInResult, MclmError> {
    let auth = {
        let guard = STATE.lock().unwrap();
        Arc::clone(&guard.as_ref().ok_or(MclmError::NotInitialized)?.auth)
    };
    let session = auth
        .sign_in_password(&email, &password)
        .await
        .map_err(|e| MclmError::Auth { msg: e.to_string() })?;
    let result = FfiSignInResult {
        user: map_user(&session.user),
        refresh_token: session.refresh_token.clone(),
    };
    let mut guard = STATE.lock().unwrap();
    if let Some(st) = guard.as_mut() {
        st.role = Some("shounak".to_string());
        st.session = Some(session);
    }
    Ok(result)
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn auth_enter_guest() -> Result<FfiUserProfile, MclmError> {
    let (auth, prev_token, db) = {
        let mut guard = STATE.lock().unwrap();
        let st = guard.as_mut().ok_or(MclmError::NotInitialized)?;
        let tok = st.session.take().map(|s| s.access_token);
        st.role = Some("guest".to_string());
        (Arc::clone(&st.auth), tok, Arc::clone(&st.db))
    };
    if let Some(t) = prev_token {
        let _ = auth.sign_out(&t).await;
    }
    let _ = db.purge_private_documents();
    Ok(map_user(&guest_profile()))
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn auth_sign_out() -> Result<(), MclmError> {
    let (auth, token, db) = {
        let mut guard = STATE.lock().unwrap();
        match guard.as_mut() {
            Some(st) => {
                st.role = None;
                (
                    Arc::clone(&st.auth),
                    st.session.take().map(|s| s.access_token),
                    Arc::clone(&st.db),
                )
            }
            None => return Ok(()),
        }
    };
    if let Some(t) = token {
        let _ = auth.sign_out(&t).await;
    }
    let _ = db.purge_private_documents();
    Ok(())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn sync_workspace() -> Result<FfiSyncReport, MclmError> {
    let (sync, token, is_admin) = {
        let guard = STATE.lock().unwrap();
        let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
        let is_admin = st.role.as_deref() == Some("shounak");
        let token = if is_admin {
            st.session.as_ref().map(|s| s.access_token.clone())
        } else {
            None
        };
        (Arc::clone(&st.sync), token, is_admin)
    };
    let report = sync
        .sync_workspace(token.as_deref(), is_admin)
        .await
        .map_err(|e| MclmError::Sync { msg: e.to_string() })?;
    Ok(FfiSyncReport {
        tracks_count: report.tracks_count,
        papers_count: report.papers_count,
        surveys_count: report.surveys_count,
        folders_count: report.folders_count,
        documents_count: report.documents_count,
        failed: report.failed,
        error_message: report.error_message,
        completed_at: report.completed_at,
    })
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn get_cached_workspace() -> Result<FfiWorkspaceSnapshot, MclmError> {
    let (db, storage, is_admin) = {
        let guard = STATE.lock().unwrap();
        let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
        (
            Arc::clone(&st.db),
            Arc::clone(&st.storage),
            st.role.as_deref() == Some("shounak"),
        )
    };
    let snap = db
        .load_workspace_snapshot(is_admin)
        .map_err(|e| MclmError::Database { msg: e.to_string() })?;
    Ok(map_snapshot(snap, &storage))
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn ensure_library_file_cached(doc_id: String) -> Result<String, MclmError> {
    let (db, storage, token) = {
        let guard = STATE.lock().unwrap();
        let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
        let tok = st.session.as_ref().map(|s| s.access_token.clone());
        (Arc::clone(&st.db), Arc::clone(&st.storage), tok)
    };
    let doc = db
        .get_library_document(&doc_id)
        .map_err(|e| MclmError::Database { msg: e.to_string() })?
        .ok_or_else(|| MclmError::Document {
            msg: "Document not found in cache".into(),
        })?;
    if let Some(lp) = doc.local_path.as_deref() {
        if PathBuf::from(lp).exists() {
            return Ok(lp.to_string());
        }
    }
    let storage_path = doc.storage_path.ok_or_else(|| MclmError::Document {
        msg: "Document has no remote binary file".into(),
    })?;
    let target = storage.local_cache_path(&doc.id, &doc.filename);
    storage
        .download_library_file(token.as_deref(), &storage_path, &target)
        .await
        .map_err(|e| MclmError::Sync { msg: e.to_string() })?;
    let path_str = target.to_string_lossy().to_string();
    let _ = db.set_library_doc_local_path(&doc.id, &path_str);
    Ok(path_str)
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn parse_doc_blocks(doc_id: String) -> Result<Vec<FfiReadBlock>, MclmError> {
    let (db, storage, token) = {
        let guard = STATE.lock().unwrap();
        let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
        let tok = st.session.as_ref().map(|s| s.access_token.clone());
        (Arc::clone(&st.db), Arc::clone(&st.storage), tok)
    };
    let doc = db
        .get_library_document(&doc_id)
        .map_err(|e| MclmError::Database { msg: e.to_string() })?
        .ok_or_else(|| MclmError::Document {
            msg: "Document not found".into(),
        })?;
    let ft = FileType::from_str_lossy(&doc.file_type);

    // 1. Prefer inline content_text when present (exact parity with web app's rich HTML/MD)
    if !doc.content_text.trim().is_empty() {
        let blocks = parse_content_for_reading(&doc.content_text, &ft);
        if !blocks.is_empty() {
            return Ok(blocks
                .into_iter()
                .map(|b| FfiReadBlock {
                    kind: b.kind,
                    level: b.level,
                    text: b.text,
                })
                .collect());
        }
    }

    // 2. Otherwise download the binary .docx / .docm / .md file from Supabase Storage and parse via Rust OOXML!
    if let Some(storage_path) = doc.storage_path.as_deref() {
        let target = storage.local_cache_path(&doc.id, &doc.filename);
        if !target.exists() {
            storage
                .download_library_file(token.as_deref(), storage_path, &target)
                .await
                .map_err(|e| MclmError::Sync { msg: e.to_string() })?;
            let _ = db.set_library_doc_local_path(&doc.id, &target.to_string_lossy());
        }
        let bytes = std::fs::read(&target).map_err(|e| MclmError::Document { msg: e.to_string() })?;
        let blocks = if ft == FileType::Docx {
            parse_ooxml_read_blocks(&bytes).unwrap_or_else(|_| {
                let txt = String::from_utf8_lossy(&bytes);
                parse_content_for_reading(&txt, &ft)
            })
        } else {
            let txt = String::from_utf8_lossy(&bytes);
            parse_content_for_reading(&txt, &ft)
        };
        return Ok(blocks
            .into_iter()
            .map(|b| FfiReadBlock {
                kind: b.kind,
                level: b.level,
                text: b.text,
            })
            .collect());
    }

    Ok(vec![FfiReadBlock {
        kind: "paragraph".into(),
        level: 0,
        text: "Empty document.".into(),
    }])
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn extract_pdf_reflow(
    local_path: String,
    page: u32,
) -> Result<Vec<FfiReadBlock>, MclmError> {
    let bytes = std::fs::read(&local_path).map_err(|e| MclmError::Pdf { msg: e.to_string() })?;
    let blocks = extract_reflow_blocks(&bytes, page);
    Ok(blocks
        .into_iter()
        .map(|b| FfiReadBlock {
            kind: format!("{:?}", b.kind).to_ascii_lowercase(),
            level: b.level,
            text: b.text,
        })
        .collect())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn search_pdf_cached(
    local_path: String,
    query: String,
) -> Result<Vec<FfiPdfSearchHit>, MclmError> {
    let bytes = std::fs::read(&local_path).map_err(|e| MclmError::Pdf { msg: e.to_string() })?;
    let raw = String::from_utf8_lossy(&bytes).to_string();
    let hits = search_pdf_text(&[(0, raw)], &query);
    Ok(hits
        .into_iter()
        .map(|h| FfiPdfSearchHit {
            page: h.page,
            snippet: h.snippet,
        })
        .collect())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn export_workspace_backup_json() -> Result<String, MclmError> {
    let (db, is_admin) = {
        let guard = STATE.lock().unwrap();
        let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
        (Arc::clone(&st.db), st.role.as_deref() == Some("shounak"))
    };
    db.export_backup_json(is_admin)
        .map_err(|e| MclmError::Database { msg: e.to_string() })
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn get_cache_size_bytes() -> Result<i64, MclmError> {
    let dir = {
        let guard = STATE.lock().unwrap();
        guard.as_ref().ok_or(MclmError::NotInitialized)?.files_dir.clone()
    };
    fn dir_size(path: &std::path::Path) -> u64 {
        let mut total = 0u64;
        if let Ok(entries) = std::fs::read_dir(path) {
            for e in entries.flatten() {
                let p = e.path();
                if p.is_dir() {
                    total += dir_size(&p);
                } else if let Ok(m) = p.metadata() {
                    total += m.len();
                }
            }
        }
        total
    }
    Ok(dir_size(&dir) as i64)
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn clear_file_cache() -> Result<(), MclmError> {
    let (dir, db) = {
        let guard = STATE.lock().unwrap();
        let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
        (st.files_dir.clone(), Arc::clone(&st.db))
    };
    if dir.exists() {
        let _ = std::fs::remove_dir_all(&dir);
    }
    let _ = std::fs::create_dir_all(&dir);
    let _ = db.clear_local_doc_paths();
    Ok(())
}
