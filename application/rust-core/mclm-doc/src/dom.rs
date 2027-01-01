use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum BlockKind {
    Heading,
    Paragraph,
    BulletItem,
    NumberedItem,
    Quote,
    Code,
    PageBreak,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Default)]
pub struct TextRun {
    pub text: String,
    pub bold: bool,
    pub italic: bool,
    pub underline: bool,
    pub strikethrough: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DocBlock {
    pub id: String,
    pub kind: BlockKind,
    pub level: u8,
    pub runs: Vec<TextRun>,
}

impl DocBlock {
    pub fn plain_text(&self) -> String {
        self.runs.iter().map(|r| r.text.as_str()).collect::<String>()
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DocumentDom {
    pub doc_id: String,
    pub title: String,
    pub blocks: Vec<DocBlock>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DocSnapshot {
    pub doc_id: String,
    pub title: String,
    pub markdown: String,
    pub word_count: u32,
    pub can_undo: bool,
    pub can_redo: bool,
    pub headings: Vec<String>,
}

impl DocumentDom {
    pub fn word_count(&self) -> u32 {
        self.blocks
            .iter()
            .flat_map(|b| b.plain_text().split_whitespace().map(str::to_string).collect::<Vec<_>>())
            .count() as u32
    }

    pub fn headings(&self) -> Vec<String> {
        self.blocks
            .iter()
            .filter(|b| b.kind == BlockKind::Heading)
            .map(DocBlock::plain_text)
            .collect()
    }
}
