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
            "docx" | "docm" | "doc" => FileType::Docx,
            "txt" => FileType::Txt,
            "odt" => FileType::Odt,
            "rtf" => FileType::Rtf,
            _ => FileType::Md,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct UserProfile {
    pub id: String,
    pub email: String,
    pub display_name: String,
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
    pub pushed: u32,
    pub pulled: u32,
    pub conflicts_resolved: u32,
    pub failed: u32,
    pub completed_at: String,
}
