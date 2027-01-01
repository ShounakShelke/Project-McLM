use mclm_core::{
    AuthClient, AuthSession, DocFilter as CoreDocFilter, DocumentMeta as CoreDocMeta, FileType,
    LocalDb, SyncEngine,
};
use mclm_doc::{parse_document_bytes, parse_markdown, DocEditor, EditOperation as CoreEditOp};
use mclm_pdf::{extract_reflow_blocks, AnnotationDraft, AnnotationStore, PdfRenderMode, PdfRenderer};
use once_cell::sync::Lazy;
use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::{Arc, Mutex};
use thiserror::Error;

uniffi::setup_scaffolding!();

struct AppState {
    db: Arc<LocalDb>,
    auth: Arc<AuthClient>,
    sync: Arc<SyncEngine>,
    files_dir: PathBuf,
    session: Option<AuthSession>,
    pdf_handles: HashMap<String, mclm_pdf::PdfDocumentHandle>,
    doc_editors: HashMap<String, DocEditor>,
}

static STATE: Lazy<Mutex<Option<AppState>>> = Lazy::new(|| Mutex::new(None));

#[derive(Debug, Error, uniffi::Error)]
pub enum MclmError {
    #[error("App not initialized")]
    NotInitialized,
    #[error("Auth error: {msg}")]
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
    pub theme: String,
    pub reading_mode: bool,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiSessionStatus {
    pub is_authenticated: bool,
    pub offline_mode: bool,
    pub user: Option<FfiUserProfile>,
    pub pending_sync_count: u32,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiDocFilter {
    pub query: Option<String>,
    pub folder: Option<String>,
    pub file_type: Option<String>,
    pub starred_only: bool,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiDocumentMeta {
    pub id: String,
    pub title: String,
    pub file_type: String,
    pub folder: String,
    pub file_size_bytes: i64,
    pub is_starred: bool,
    pub last_page_index: i32,
    pub updated_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiSyncReport {
    pub pushed: u32,
    pub pulled: u32,
    pub conflicts_resolved: u32,
    pub failed: u32,
    pub completed_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiPdfHandle {
    pub handle_id: String,
    pub doc_id: String,
    pub title: String,
    pub page_count: u32,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiReflowBlock {
    pub page: u32,
    pub kind: String,
    pub text: String,
    pub level: u8,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiAnnotationInput {
    pub page_index: i32,
    pub annotation_type: String,
    pub payload_json: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiAnnotation {
    pub id: String,
    pub document_id: String,
    pub page_index: i32,
    pub annotation_type: String,
    pub payload_json: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, uniffi::Record)]
pub struct FfiDocSnapshot {
    pub doc_id: String,
    pub title: String,
    pub markdown: String,
    pub word_count: u32,
    pub can_undo: bool,
    pub can_redo: bool,
    pub headings: Vec<String>,
}

#[derive(Debug, Clone, uniffi::Enum)]
pub enum FfiEditOperation {
    ReplaceMarkdown { markdown: String },
    AppendBlock { markdown_line: String },
    ReplaceText { find: String, replace: String, case_sensitive: bool },
    Undo,
    Redo,
}

fn map_doc(d: CoreDocMeta) -> FfiDocumentMeta {
    FfiDocumentMeta {
        id: d.id,
        title: d.title,
        file_type: d.file_type.as_str().to_string(),
        folder: d.folder,
        file_size_bytes: d.file_size_bytes,
        is_starred: d.is_starred,
        last_page_index: d.last_page_index,
        updated_at: d.updated_at,
    }
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn init_app(
    db_path: String,
    files_dir: String,
    supabase_url: String,
    supabase_key: String,
    cached_refresh_token: Option<String>,
) -> Result<FfiSessionStatus, MclmError> {
    let db = Arc::new(
        LocalDb::open(&db_path).map_err(|e| MclmError::Database { msg: e.to_string() })?,
    );
    let auth = Arc::new(AuthClient::new(supabase_url.clone(), supabase_key.clone()));
    let sync = Arc::new(SyncEngine::new(supabase_url, supabase_key, Arc::clone(&db)));

    let mut session = None;
    let mut offline_mode = false;
    if let Some(rt) = cached_refresh_token.filter(|s| !s.trim().is_empty()) {
        match auth.refresh_session(&rt).await {
            Ok(s) => session = Some(s),
            Err(_) => offline_mode = true,
        }
    }

    let pending_sync_count = db.pending_outbox_count().unwrap_or(0);
    let status = FfiSessionStatus {
        is_authenticated: session.is_some() || offline_mode,
        offline_mode,
        user: session.as_ref().map(|s| FfiUserProfile {
            id: s.user.id.clone(),
            email: s.user.email.clone(),
            display_name: s.user.display_name.clone(),
            theme: s.user.theme.clone(),
            reading_mode: s.user.reading_mode,
        }),
        pending_sync_count,
    };

    let mut guard = STATE.lock().unwrap();
    *guard = Some(AppState {
        db,
        auth,
        sync,
        files_dir: PathBuf::from(files_dir),
        session,
        pdf_handles: HashMap::new(),
        doc_editors: HashMap::new(),
    });
    Ok(status)
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn auth_sign_in(email: String, password: String) -> Result<FfiUserProfile, MclmError> {
    let auth = {
        let guard = STATE.lock().unwrap();
        Arc::clone(&guard.as_ref().ok_or(MclmError::NotInitialized)?.auth)
    };
    let session = auth
        .sign_in_password(&email, &password)
        .await
        .map_err(|e| MclmError::Auth { msg: e.to_string() })?;
    let profile = FfiUserProfile {
        id: session.user.id.clone(),
        email: session.user.email.clone(),
        display_name: session.user.display_name.clone(),
        theme: session.user.theme.clone(),
        reading_mode: session.user.reading_mode,
    };
    let mut guard = STATE.lock().unwrap();
    if let Some(st) = guard.as_mut() {
        st.session = Some(session);
    }
    Ok(profile)
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn auth_sign_up(
    email: String,
    password: String,
    display_name: String,
) -> Result<FfiUserProfile, MclmError> {
    let auth = {
        let guard = STATE.lock().unwrap();
        Arc::clone(&guard.as_ref().ok_or(MclmError::NotInitialized)?.auth)
    };
    let session = auth
        .sign_up_password(&email, &password, &display_name)
        .await
        .map_err(|e| MclmError::Auth { msg: e.to_string() })?;
    let profile = FfiUserProfile {
        id: session.user.id.clone(),
        email: session.user.email.clone(),
        display_name: session.user.display_name.clone(),
        theme: session.user.theme.clone(),
        reading_mode: session.user.reading_mode,
    };
    let mut guard = STATE.lock().unwrap();
    if let Some(st) = guard.as_mut() {
        st.session = Some(session);
    }
    Ok(profile)
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn auth_sign_out() -> Result<(), MclmError> {
    let (auth, token) = {
        let mut guard = STATE.lock().unwrap();
        match guard.as_mut() {
            Some(st) => (Arc::clone(&st.auth), st.session.take().map(|s| s.access_token)),
            None => return Ok(()),
        }
    };
    if let Some(t) = token {
        let _ = auth.sign_out(&t).await;
    }
    Ok(())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn list_documents(filter: FfiDocFilter) -> Result<Vec<FfiDocumentMeta>, MclmError> {
    let guard = STATE.lock().unwrap();
    let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
    let core_filter = CoreDocFilter {
        query: filter.query,
        folder: filter.folder,
        file_type: filter.file_type.as_deref().map(FileType::from_str_lossy),
        starred_only: filter.starred_only,
    };
    let docs = st
        .db
        .list_documents(&core_filter)
        .map_err(|e| MclmError::Database { msg: e.to_string() })?;
    Ok(docs.into_iter().map(map_doc).collect())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn sync_now() -> Result<FfiSyncReport, MclmError> {
    let (sync, token) = {
        let guard = STATE.lock().unwrap();
        let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
        let token = st
            .session
            .as_ref()
            .map(|s| s.access_token.clone())
            .ok_or_else(|| MclmError::Auth { msg: "Not signed in".into() })?;
        (Arc::clone(&st.sync), token)
    };
    let report = sync
        .sync_now(&token)
        .await
        .map_err(|e| MclmError::Sync { msg: e.to_string() })?;
    Ok(FfiSyncReport {
        pushed: report.pushed,
        pulled: report.pulled,
        conflicts_resolved: report.conflicts_resolved,
        failed: report.failed,
        completed_at: report.completed_at,
    })
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn pdf_open(doc_id: String) -> Result<FfiPdfHandle, MclmError> {
    let mut guard = STATE.lock().unwrap();
    let st = guard.as_mut().ok_or(MclmError::NotInitialized)?;
    let doc = st
        .db
        .get_document(&doc_id)
        .map_err(|e| MclmError::Database { msg: e.to_string() })?
        .ok_or_else(|| MclmError::Pdf { msg: format!("Document not found: {doc_id}") })?;
    let path = doc
        .local_path
        .map(PathBuf::from)
        .unwrap_or_else(|| st.files_dir.join(format!("{doc_id}.pdf")));
    let handle = PdfRenderer::open_file(doc.id, doc.title, &path)
        .map_err(|e| MclmError::Pdf { msg: e.to_string() })?;
    let out = FfiPdfHandle {
        handle_id: handle.handle_id.clone(),
        doc_id: handle.doc_id.clone(),
        title: handle.title.clone(),
        page_count: handle.page_count,
    };
    st.pdf_handles.insert(handle.handle_id.clone(), handle);
    Ok(out)
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn pdf_render_tile(
    handle_id: String,
    page: u32,
    width: u32,
    height: u32,
    night_mode: bool,
) -> Result<Vec<u8>, MclmError> {
    let guard = STATE.lock().unwrap();
    let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
    let handle = st
        .pdf_handles
        .get(&handle_id)
        .ok_or_else(|| MclmError::Pdf { msg: "Invalid PDF handle".into() })?;
    let mode = if night_mode {
        PdfRenderMode::NightAmoled
    } else {
        PdfRenderMode::Day
    };
    PdfRenderer::render_tile(handle, page, width, height, mode)
        .map_err(|e| MclmError::Pdf { msg: e.to_string() })
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn pdf_extract_reflow_text(
    handle_id: String,
    page: u32,
) -> Result<Vec<FfiReflowBlock>, MclmError> {
    let guard = STATE.lock().unwrap();
    let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
    let handle = st
        .pdf_handles
        .get(&handle_id)
        .ok_or_else(|| MclmError::Pdf { msg: "Invalid PDF handle".into() })?;
    let bytes = std::fs::read(&handle.file_path).map_err(|e| MclmError::Pdf { msg: e.to_string() })?;
    Ok(extract_reflow_blocks(&bytes, page)
        .into_iter()
        .map(|b| FfiReflowBlock {
            page: b.page,
            kind: format!("{:?}", b.kind),
            text: b.text,
            level: b.level,
        })
        .collect())
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn pdf_add_annotation(
    doc_id: String,
    annotation: FfiAnnotationInput,
) -> Result<FfiAnnotation, MclmError> {
    let guard = STATE.lock().unwrap();
    let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
    let user_id = st
        .session
        .as_ref()
        .map(|s| s.user.id.clone())
        .unwrap_or_else(|| "offline-user".into());
    let ann = AnnotationStore::build(
        &doc_id,
        &user_id,
        AnnotationDraft {
            page_index: annotation.page_index,
            annotation_type: mclm_core::AnnotationType::from_str_lossy(&annotation.annotation_type),
            payload_json: annotation.payload_json,
        },
    );
    st.db
        .upsert_annotation(&ann)
        .map_err(|e| MclmError::Database { msg: e.to_string() })?;
    let payload = serde_json::to_string(&ann).unwrap_or_default();
    let _ = st.db.enqueue_outbox("annotation", &ann.id, "UPSERT", &payload);
    Ok(FfiAnnotation {
        id: ann.id,
        document_id: ann.document_id,
        page_index: ann.page_index,
        annotation_type: ann.annotation_type.as_str().to_string(),
        payload_json: ann.payload_json,
        updated_at: ann.updated_at,
    })
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn doc_open(doc_id: String) -> Result<FfiDocSnapshot, MclmError> {
    let mut guard = STATE.lock().unwrap();
    let st = guard.as_mut().ok_or(MclmError::NotInitialized)?;
    let meta = st
        .db
        .get_document(&doc_id)
        .map_err(|e| MclmError::Database { msg: e.to_string() })?;
    let (title, dom) = if let Some(doc) = meta {
        let local = doc
            .local_path
            .map(PathBuf::from)
            .unwrap_or_else(|| st.files_dir.join(format!("{}.{}", doc.id, doc.file_type.as_str())));
        let parsed = if local.exists() {
            let bytes = std::fs::read(&local).map_err(|e| MclmError::Document { msg: e.to_string() })?;
            parse_document_bytes(&doc.id, &doc.title, &doc.file_type, &bytes)
                .map_err(|e| MclmError::Document { msg: e.to_string() })?
        } else {
            parse_markdown(&doc.id, &doc.title, &format!("# {}\n\nReady to edit.", doc.title))
        };
        (doc.title, parsed)
    } else {
        (
            "Untitled".to_string(),
            parse_markdown(&doc_id, "Untitled", "# Untitled\n\nStart writing…"),
        )
    };
    let mut editor = DocEditor::new(dom);
    let snap = editor.snapshot();
    st.doc_editors.insert(doc_id.clone(), editor);
    Ok(FfiDocSnapshot {
        doc_id: snap.doc_id,
        title,
        markdown: snap.markdown,
        word_count: snap.word_count,
        can_undo: snap.can_undo,
        can_redo: snap.can_redo,
        headings: snap.headings,
    })
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn doc_apply_edit(
    doc_id: String,
    op: FfiEditOperation,
) -> Result<FfiDocSnapshot, MclmError> {
    let mut guard = STATE.lock().unwrap();
    let st = guard.as_mut().ok_or(MclmError::NotInitialized)?;
    let editor = st
        .doc_editors
        .get_mut(&doc_id)
        .ok_or_else(|| MclmError::Document { msg: "Document not open".into() })?;
    let core_op = match op {
        FfiEditOperation::ReplaceMarkdown { markdown } => CoreEditOp::ReplaceMarkdown { markdown },
        FfiEditOperation::AppendBlock { markdown_line } => {
            CoreEditOp::AppendBlock { markdown_line }
        }
        FfiEditOperation::ReplaceText {
            find,
            replace,
            case_sensitive,
        } => CoreEditOp::ReplaceText {
            find,
            replace,
            case_sensitive,
        },
        FfiEditOperation::Undo => CoreEditOp::Undo,
        FfiEditOperation::Redo => CoreEditOp::Redo,
    };
    let snap = editor.apply(core_op);
    Ok(FfiDocSnapshot {
        doc_id: snap.doc_id,
        title: snap.title,
        markdown: snap.markdown,
        word_count: snap.word_count,
        can_undo: snap.can_undo,
        can_redo: snap.can_redo,
        headings: snap.headings,
    })
}

#[uniffi::export(async_runtime = "tokio")]
pub async fn doc_save_and_queue_sync(doc_id: String) -> Result<(), MclmError> {
    let guard = STATE.lock().unwrap();
    let st = guard.as_ref().ok_or(MclmError::NotInitialized)?;
    let editor = st
        .doc_editors
        .get(&doc_id)
        .ok_or_else(|| MclmError::Document { msg: "Document not open".into() })?;
    let snap = editor.snapshot();
    std::fs::create_dir_all(&st.files_dir).map_err(|e| MclmError::Document { msg: e.to_string() })?;
    let target = st.files_dir.join(format!("{doc_id}.md"));
    std::fs::write(&target, snap.markdown.as_bytes())
        .map_err(|e| MclmError::Document { msg: e.to_string() })?;
    let payload = serde_json::json!({
        "id": doc_id,
        "title": snap.title,
        "file_size_bytes": snap.markdown.len(),
        "updated_at": chrono::Utc::now().to_rfc3339(),
    })
    .to_string();
    st.db
        .enqueue_outbox("document", &doc_id, "UPSERT", &payload)
        .map_err(|e| MclmError::Database { msg: e.to_string() })?;
    Ok(())
}
