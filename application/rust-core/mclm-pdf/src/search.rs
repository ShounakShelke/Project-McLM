use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchHit {
    pub page: u32,
    pub snippet: String,
    pub x: f32,
    pub y: f32,
    pub width: f32,
    pub height: f32,
}

pub fn search_pdf_text(pages: &[(u32, String)], query: &str) -> Vec<SearchHit> {
    let needle = query.trim().to_ascii_lowercase();
    if needle.is_empty() {
        return Vec::new();
    }
    let mut hits = Vec::new();
    for (page, text) in pages {
        let lower = text.to_ascii_lowercase();
        let mut offset = 0usize;
        while let Some(pos) = lower[offset..].find(&needle) {
            let abs = offset + pos;
            let start = abs.saturating_sub(24);
            let end = (abs + needle.len() + 36).min(text.len());
            hits.push(SearchHit {
                page: *page,
                snippet: text[start..end].to_string(),
                x: 0.08,
                y: ((abs as f32) / (text.len().max(1) as f32)).clamp(0.0, 0.95),
                width: 0.84,
                height: 0.04,
            });
            offset = abs + needle.len();
            if hits.len() >= 250 {
                return hits;
            }
        }
    }
    hits
}
