use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum ReflowBlockKind {
    Heading,
    Paragraph,
    Quote,
    Code,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ReflowBlock {
    pub page: u32,
    pub kind: ReflowBlockKind,
    pub text: String,
    pub level: u8,
}

/// Extracts readable single-column text blocks for Mobile Reading Mode (Source Serif 4 reflow).
pub fn extract_reflow_blocks(raw_pdf_bytes: &[u8], page: u32) -> Vec<ReflowBlock> {
    let text = String::from_utf8_lossy(raw_pdf_bytes);
    let mut blocks = Vec::new();
    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.len() < 3 {
            continue;
        }
        if trimmed.starts_with('%') || trimmed.starts_with('/') || trimmed.contains("endobj") {
            continue;
        }
        let readable = trimmed
            .chars()
            .filter(|c| c.is_ascii_alphanumeric() || c.is_ascii_punctuation() || *c == ' ')
            .collect::<String>();
        let clean = readable.trim();
        if clean.len() < 8 {
            continue;
        }
        let is_heading = clean.len() < 72
            && clean.chars().next().map(|c| c.is_uppercase()).unwrap_or(false)
            && !clean.ends_with('.');
        blocks.push(ReflowBlock {
            page,
            kind: if is_heading {
                ReflowBlockKind::Heading
            } else {
                ReflowBlockKind::Paragraph
            },
            text: clean.to_string(),
            level: if is_heading { 2 } else { 0 },
        });
        if blocks.len() >= 120 {
            break;
        }
    }
    blocks
}
