pub mod dom;
pub mod editor;
pub mod layout;
pub mod parser;
pub mod serializer;

pub use dom::{BlockKind, DocBlock, DocSnapshot, DocumentDom, TextRun};
pub use editor::{DocEditor, EditOperation};
pub use layout::{compute_layout, LayoutMode, LayoutPage};
pub use parser::{
    is_likely_binary, parse_content_for_reading, parse_document_bytes, parse_html_read_blocks,
    parse_markdown, parse_markdown_read_blocks, parse_ooxml_read_blocks, strip_html_tags,
    ReadBlock,
};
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
