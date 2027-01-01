pub mod annotations;
pub mod forms;
pub mod reflow;
pub mod renderer;
pub mod search;

pub use annotations::{AnnotationDraft, AnnotationStore};
pub use forms::{FormField, FormFieldType};
pub use reflow::{extract_reflow_blocks, ReflowBlock, ReflowBlockKind};
pub use renderer::{apply_eink_filter, apply_night_invert, PdfDocumentHandle, PdfRenderMode, PdfRenderer};
pub use search::{search_pdf_text, SearchHit};

use thiserror::Error;

#[derive(Debug, Error)]
pub enum PdfError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Invalid PDF data: {0}")]
    InvalidPdf(String),
    #[error("Page out of range: {0}")]
    PageOutOfRange(u32),
    #[error("Core error: {0}")]
    Core(#[from] mclm_core::CoreError),
}
