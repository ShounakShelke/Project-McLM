use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum FileType {
    Pdf,
    Docx,
    Md,
    Txt,
    Odt,
    Rtf,
}

impl FileType {
    pub fn as_str(&self) -> &'static str {
        match self {
            FileType::Pdf => "pdf",
            FileType::Docx => "docx",
            FileType::Md => "md",
            FileType::Txt => "txt",
            FileType::Odt => "odt",
            FileType::Rtf => "rtf",
        }
    }

    pub fn from_str_lossy(raw: &str) -> Self {
        match raw.trim().to_ascii_lowercase().as_str() {
            "pdf" => FileType::Pdf,
            "docx" | "docm" | "dotx" | "dotm" | "doc" | "rtf" | "odt" | "html" | "htm" => {
                FileType::Docx
            }
            "txt" => FileType::Txt,
            _ => FileType::Md,
        }
    }

    pub fn normalize_web_doc_type(
        raw: Option<&str>,
        title: &str,
        storage_path: Option<&str>,
    ) -> Self {
        let lower = raw.unwrap_or("").trim().to_ascii_lowercase();
        let t = title.trim().to_ascii_lowercase();
        let p = storage_path.unwrap_or("").trim().to_ascii_lowercase();
        let has_ext = |ext: &str| t.ends_with(ext) || p.ends_with(ext);

        if lower == "pdf" || has_ext(".pdf") {
            return FileType::Pdf;
        }
        if matches!(
            lower.as_str(),
            "docx" | "docm" | "dotx" | "dotm" | "doc" | "rtf" | "odt"
        ) || [".docx", ".docm", ".dotx", ".dotm", ".doc", ".rtf", ".odt", ".html", ".htm"]
            .iter()
            .any(|e| has_ext(e))
        {
            return FileType::Docx;
        }
        FileType::Md
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct UserProfile {
    pub id: String,
    pub email: String,
    pub display_name: String,
    pub role: String, // "shounak" | "guest"
    pub is_admin: bool,
    pub avatar_url: Option<String>,
    pub theme: String,
    pub reading_mode: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct SessionStatus {
    pub is_authenticated: bool,
    pub offline_mode: bool,
    pub user: Option<UserProfile>,
    pub pending_sync_count: u32,
}

// =============================================================================
// Shared Supabase Models — Exact 1:1 Match with web/src/types.ts
// =============================================================================

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TrackRecord {
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub description: String,
    #[serde(default)]
    pub is_active: bool,
    #[serde(default)]
    pub sort_order: i32,
    #[serde(default)]
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct ExternalLinkItem {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
pub struct BenchmarkRunRecord {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    pub auroc_mean: Option<f64>,
    pub auroc_std: Option<f64>,
    pub f1_mean: Option<f64>,
    pub f1_std: Option<f64>,
    pub precision: Option<f64>,
    pub recall: Option<f64>,
    pub latency_ms: Option<f64>,
    pub p_value_vs_baseline: Option<f64>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Default)]
pub struct BenchmarkSuiteRecord {
    pub paper_id: Option<String>,
    pub dataset: Option<String>,
    #[serde(default)]
    pub seeds: Vec<i64>,
    pub model: Option<String>,
    pub verifier: Option<String>,
    pub hardware: Option<String>,
    pub samples_raw: Option<f64>,
    pub samples_audited: Option<f64>,
    pub samples_removed: Option<f64>,
    pub bootstrap_iterations: Option<f64>,
    pub generated_at: Option<String>,
    pub notes: Option<String>,
    #[serde(default)]
    pub runs: Vec<BenchmarkRunRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct PaperRecord {
    pub id: String,
    #[serde(default)]
    pub track_id: String,
    #[serde(default)]
    pub code: String,
    #[serde(default)]
    pub title: String,
    #[serde(default = "default_paper_status")]
    pub status: String,
    #[serde(default)]
    pub target_venue: String,
    #[serde(default)]
    pub paper_url: String,
    #[serde(default)]
    pub benchmark_name: String,
    #[serde(default)]
    pub benchmark_url: String,
    #[serde(default)]
    pub repo_url: String,
    #[serde(default)]
    pub colab_url: String,
    #[serde(default)]
    pub drive_url: String,
    #[serde(default)]
    pub github_url: String,
    #[serde(default)]
    pub overleaf_url: String,
    #[serde(default)]
    pub dataset_notes: String,
    #[serde(default)]
    pub methodology_notes: String,
    #[serde(default)]
    pub links_json: String,
    #[serde(default)]
    pub benchmark_json: String,
    #[serde(default)]
    pub updated_at: String,
}

fn default_paper_status() -> String {
    "Literature Review".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct SurveyRecord {
    pub id: String,
    #[serde(default)]
    pub track_id: String,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub url: String,
    #[serde(default = "default_survey_status")]
    pub status: String,
    #[serde(default)]
    pub zotero_key: String,
    #[serde(default)]
    pub takeaways: String,
    #[serde(default)]
    pub updated_at: String,
}

fn default_survey_status() -> String {
    "To Read".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct FolderRecord {
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default = "default_folder_category")]
    pub category: String,
    pub parent_id: Option<String>,
    pub color_tag: Option<String>,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

fn default_folder_category() -> String {
    "Research".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct LibraryDocRecord {
    pub id: String,
    pub folder_id: Option<String>,
    #[serde(default)]
    pub title: String,
    #[serde(default)]
    pub filename: String,
    #[serde(default)]
    pub file_type: String,
    #[serde(default)]
    pub content_text: String,
    pub storage_path: Option<String>,
    #[serde(default)]
    pub file_size_bytes: i64,
    #[serde(default = "default_true")]
    pub is_public: bool,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub local_path: Option<String>,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct WorkspaceSnapshot {
    pub tracks: Vec<TrackRecord>,
    pub papers: Vec<PaperRecord>,
    pub surveys: Vec<SurveyRecord>,
    pub folders: Vec<FolderRecord>,
    pub documents: Vec<LibraryDocRecord>,
    pub last_synced_at: Option<String>,
}

// Legacy / native-doc engine compatibility models
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct DocumentMeta {
    pub id: String,
    pub user_id: String,
    pub title: String,
    pub file_type: FileType,
    pub storage_path: String,
    #[serde(default)]
    pub local_path: Option<String>,
    pub file_size_bytes: i64,
    pub checksum_sha256: Option<String>,
    pub folder: String,
    pub is_starred: bool,
    pub last_page_index: i32,
    pub last_scroll_offset: f64,
    pub created_at: String,
    pub updated_at: String,
    pub deleted_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct DocFilter {
    pub query: Option<String>,
    pub folder: Option<String>,
    pub file_type: Option<FileType>,
    pub starred_only: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum AnnotationType {
    Highlight,
    Underline,
    Strikethrough,
    Note,
    Ink,
}

impl AnnotationType {
    pub fn as_str(&self) -> &'static str {
        match self {
            AnnotationType::Highlight => "highlight",
            AnnotationType::Underline => "underline",
            AnnotationType::Strikethrough => "strikethrough",
            AnnotationType::Note => "note",
            AnnotationType::Ink => "ink",
        }
    }

    pub fn from_str_lossy(raw: &str) -> Self {
        match raw.trim().to_ascii_lowercase().as_str() {
            "underline" => AnnotationType::Underline,
            "strikethrough" => AnnotationType::Strikethrough,
            "note" => AnnotationType::Note,
            "ink" => AnnotationType::Ink,
            _ => AnnotationType::Highlight,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Annotation {
    pub id: String,
    pub document_id: String,
    pub user_id: String,
    pub page_index: i32,
    pub annotation_type: AnnotationType,
    pub payload_json: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct SyncOutboxItem {
    pub id: String,
    pub entity_type: String,
    pub entity_id: String,
    pub operation: String,
    pub payload_json: String,
    pub attempts: i32,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct SyncReport {
    pub tracks_count: u32,
    pub papers_count: u32,
    pub surveys_count: u32,
    pub folders_count: u32,
    pub documents_count: u32,
    pub pushed: u32,
    pub pulled: u32,
    pub conflicts_resolved: u32,
    pub failed: u32,
    pub error_message: Option<String>,
    pub completed_at: String,
}

/// Builds a readable summary snippet matching `web/src/storage/libraryStore.ts`
pub fn build_doc_summary(content: &str) -> String {
    let mut out = String::with_capacity(content.len().min(220));
    let mut in_tag = false;
    let mut prev_space = false;
    for ch in content.chars() {
        if ch == '<' {
            in_tag = true;
            if !prev_space {
                out.push(' ');
                prev_space = true;
            }
            continue;
        }
        if ch == '>' {
            in_tag = false;
            continue;
        }
        if in_tag {
            continue;
        }
        if matches!(ch, '#' | '>' | '*' | '_' | '`' | '~') {
            if !prev_space {
                out.push(' ');
                prev_space = true;
            }
            continue;
        }
        if ch.is_whitespace() {
            if !prev_space {
                out.push(' ');
                prev_space = true;
            }
        } else {
            out.push(ch);
            prev_space = false;
        }
        if out.chars().count() >= 180 {
            break;
        }
    }
    out.trim().to_string()
}

/// Matches `web/src/storage/libraryStore.ts` filename derivation
pub fn derive_doc_filename(title: &str, file_type: &FileType, storage_path: Option<&str>) -> String {
    let path_name = storage_path
        .and_then(|p| p.rsplit('/').next())
        .unwrap_or("");
    let known_exts = [
        ".pdf", ".docx", ".docm", ".dotx", ".dotm", ".doc", ".rtf", ".odt", ".html", ".htm",
        ".md", ".markdown", ".txt", ".csv", ".json",
    ];
    let path_lower = path_name.to_ascii_lowercase();
    let path_has_ext = known_exts.iter().any(|e| path_lower.ends_with(e));
    if path_has_ext && !path_name.is_empty() {
        return path_name.to_string();
    }
    let ext = match file_type {
        FileType::Pdf => ".pdf",
        FileType::Docx => ".docx",
        _ => ".md",
    };
    let title_lower = title.to_ascii_lowercase();
    if title_lower.ends_with(ext) {
        return title.to_string();
    }
    let safe: String = title
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-') {
                c
            } else {
                '_'
            }
        })
        .collect();
    format!("{safe}{ext}")
}
