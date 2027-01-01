pub mod dom;
pub mod editor;
pub mod layout;
pub mod parser;
pub mod serializer;

pub use dom::{BlockKind, DocBlock, DocSnapshot, DocumentDom, TextRun};
pub use editor::{DocEditor, EditOperation};
pub use layout::{compute_layout, LayoutMode, LayoutPage};
pub use parser::{parse_document_bytes, parse_markdown};
pub use serializer::{serialize_markdown, serialize_plain_text};

use thiserror::Error;

#[derive(Debug, Error)]
pub enum DocError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Parse error: {0}")]
    Parse(String),
    #[error("Serialization error: {0}")]
    Serialize(String),
}
