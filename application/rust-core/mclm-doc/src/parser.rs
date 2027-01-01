use crate::dom::{BlockKind, DocBlock, DocumentDom, TextRun};
use crate::DocError;
use mclm_core::FileType;
use quick_xml::events::Event;
use quick_xml::Reader;
use serde::{Deserialize, Serialize};
use std::io::{Cursor, Read};
use uuid::Uuid;
use zip::ZipArchive;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ReadBlock {
    pub kind: String, // "heading" | "paragraph" | "bullet" | "numbered" | "quote" | "code" | "divider"
    pub level: u8,
    pub text: String,
}

pub fn decode_html_entities(input: &str) -> String {
    input
        .replace("&nbsp;", " ")
        .replace("&amp;", "&")
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&quot;", "\"")
        .replace("&#39;", "'")
        .replace("&apos;", "'")
        .replace("&mdash;", "—")
        .replace("&ndash;", "–")
        .replace("&hellip;", "…")
}

pub fn strip_html_tags(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut in_tag = false;
    for ch in input.chars() {
        match ch {
            '<' => in_tag = true,
            '>' => in_tag = false,
            _ if !in_tag => out.push(ch),
            _ => {}
        }
    }
    decode_html_entities(&out)
        .split_whitespace()
        .collect::<Vec<_>>()
        .join(" ")
}

pub fn is_likely_binary(text: &str) -> bool {
    if text.is_empty() {
        return false;
    }
    let sample = &text[..text.len().min(512)];
    if sample.starts_with("PK\u{0003}\u{0004}") || sample.starts_with("%PDF-") {
        return true;
    }
    let ctrl = sample
        .chars()
        .filter(|c| (*c as u32) < 32 && !matches!(c, '\n' | '\r' | '\t'))
        .count();
    ctrl * 10 > sample.chars().count().max(1)
}

pub fn parse_markdown_read_blocks(source: &str) -> Vec<ReadBlock> {
    let mut blocks = Vec::new();
    let mut in_code = false;
    let mut code_buf = Vec::<String>::new();

    for raw in source.replace("\r\n", "\n").lines() {
        let trimmed = raw.trim();
        if trimmed.starts_with("```") {
            if in_code {
                blocks.push(ReadBlock {
                    kind: "code".into(),
                    level: 0,
                    text: code_buf.join("\n"),
                });
                code_buf.clear();
                in_code = false;
            } else {
                in_code = true;
            }
            continue;
        }
        if in_code {
            code_buf.push(raw.to_string());
            continue;
        }
        if trimmed.is_empty() {
            continue;
        }
        if matches!(trimmed, "---" | "***" | "___") {
            blocks.push(ReadBlock {
                kind: "divider".into(),
                level: 0,
                text: String::new(),
            });
            continue;
        }
        let (kind, level, text) = if let Some(rest) = trimmed.strip_prefix("###### ") {
            ("heading", 3, rest)
        } else if let Some(rest) = trimmed.strip_prefix("##### ") {
            ("heading", 3, rest)
        } else if let Some(rest) = trimmed.strip_prefix("#### ") {
            ("heading", 3, rest)
        } else if let Some(rest) = trimmed.strip_prefix("### ") {
            ("heading", 3, rest)
        } else if let Some(rest) = trimmed.strip_prefix("## ") {
            ("heading", 2, rest)
        } else if let Some(rest) = trimmed.strip_prefix("# ") {
            ("heading", 1, rest)
        } else if let Some(rest) = trimmed
            .strip_prefix("- ")
            .or_else(|| trimmed.strip_prefix("* "))
            .or_else(|| trimmed.strip_prefix("• "))
        {
            ("bullet", 0, rest)
        } else if let Some(rest) = trimmed.strip_prefix("> ") {
            ("quote", 0, rest)
        } else if trimmed
            .chars()
            .next()
            .map(|c| c.is_ascii_digit())
            .unwrap_or(false)
            && trimmed.contains(". ")
        {
            if let Some(idx) = trimmed.find(". ") {
                if idx <= 3 && trimmed[..idx].chars().all(|c| c.is_ascii_digit()) {
                    ("numbered", 0, &trimmed[idx + 2..])
                } else {
                    ("paragraph", 0, trimmed)
                }
            } else {
                ("paragraph", 0, trimmed)
            }
        } else {
            ("paragraph", 0, trimmed)
        };

        let cleaned = text.trim();
        if !cleaned.is_empty() {
            blocks.push(ReadBlock {
                kind: kind.into(),
                level,
                text: cleaned.to_string(),
            });
        }
    }

    if !code_buf.is_empty() {
        blocks.push(ReadBlock {
            kind: "code".into(),
            level: 0,
            text: code_buf.join("\n"),
        });
    }
    blocks
}

pub fn parse_html_read_blocks(html: &str) -> Vec<ReadBlock> {
    let mut blocks = Vec::new();
    let normalized = html
        .replace("\r\n", "\n")
        .replace("<br/>", "\n")
        .replace("<br />", "\n")
        .replace("<br>", "\n")
        .replace("<BR>", "\n")
        .replace("</p>", "\n</p>\n")
        .replace("</h1>", "\n</h1>\n")
        .replace("</h2>", "\n</h2>\n")
        .replace("</h3>", "\n</h3>\n")
        .replace("</h4>", "\n</h4>\n")
        .replace("</h5>", "\n</h5>\n")
        .replace("</h6>", "\n</h6>\n")
        .replace("</li>", "\n</li>\n")
        .replace("</blockquote>", "\n</blockquote>\n")
        .replace("</pre>", "\n</pre>\n")
        .replace("</tr>", "\n</tr>\n")
        .replace("</td>", " | ")
        .replace("</th>", " | ")
        .replace("<hr/>", "\n<hr>\n")
        .replace("<hr />", "\n<hr>\n");

    let lower = normalized.to_ascii_lowercase();
    let mut pos = 0usize;
    let bytes = normalized.as_bytes();
    while pos < bytes.len() {
        if let Some(rel) = lower[pos..].find('<') {
            let tag_start = pos + rel;
            if tag_start > pos {
                let text = decode_html_entities(&normalized[pos..tag_start]);
                let clean = text.trim();
                if !clean.is_empty() {
                    blocks.push(ReadBlock {
                        kind: "paragraph".into(),
                        level: 0,
                        text: clean.to_string(),
                    });
                }
            }
            let Some(rel_end) = lower[tag_start..].find('>') else {
                break;
            };
            let tag_end = tag_start + rel_end;
            let raw_tag = lower[tag_start + 1..tag_end].trim();
            let tag_name = raw_tag
                .split_whitespace()
                .next()
                .unwrap_or("")
                .trim_end_matches('/');

            if matches!(tag_name, "script" | "style") {
                let close = format!("</{tag_name}>");
                if let Some(c_rel) = lower[tag_end + 1..].find(&close) {
                    pos = tag_end + 1 + c_rel + close.len();
                    continue;
                }
            }

            if tag_name == "hr" {
                blocks.push(ReadBlock {
                    kind: "divider".into(),
                    level: 0,
                    text: String::new(),
                });
                pos = tag_end + 1;
                continue;
            }

            if matches!(
                tag_name,
                "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "li" | "blockquote" | "pre" | "tr"
            ) {
                let close = format!("</{tag_name}>");
                if let Some(c_rel) = lower[tag_end + 1..].find(&close) {
                    let inner = &normalized[tag_end + 1..tag_end + 1 + c_rel];
                    let text = if tag_name == "pre" {
                        decode_html_entities(inner).trim().to_string()
                    } else {
                        strip_html_tags(inner)
                    };
                    if !text.is_empty() {
                        let (kind, level) = match tag_name {
                            "h1" => ("heading", 1),
                            "h2" => ("heading", 2),
                            "h3" | "h4" | "h5" | "h6" => ("heading", 3),
                            "li" => ("bullet", 0),
                            "blockquote" => ("quote", 0),
                            "pre" => ("code", 0),
                            _ => ("paragraph", 0),
                        };
                        blocks.push(ReadBlock {
                            kind: kind.into(),
                            level,
                            text: text.trim_end_matches('|').trim().to_string(),
                        });
                    }
                    pos = tag_end + 1 + c_rel + close.len();
                    continue;
                }
            }
            pos = tag_end + 1;
        } else {
            let text = decode_html_entities(&normalized[pos..]);
            let clean = text.trim();
            if !clean.is_empty() {
                blocks.push(ReadBlock {
                    kind: "paragraph".into(),
                    level: 0,
                    text: clean.to_string(),
                });
            }
            break;
        }
    }
    blocks
}

pub fn parse_content_for_reading(content_text: &str, file_type: &FileType) -> Vec<ReadBlock> {
    let trimmed = content_text.trim();
    if trimmed.is_empty() {
        return Vec::new();
    }
    if is_likely_binary(trimmed) {
        return vec![ReadBlock {
            kind: "quote".into(),
            level: 0,
            text: "Binary document detected. Opening native file cache or download the original from Info.".into(),
        }];
    }
    let looks_html = matches!(file_type, FileType::Docx)
        || trimmed.contains("<h1")
        || trimmed.contains("<h2")
        || trimmed.contains("<p>")
        || trimmed.contains("<p ")
        || trimmed.contains("<ul>")
        || trimmed.contains("<ol>")
        || trimmed.contains("<table");
    if looks_html && trimmed.contains('<') && trimmed.contains('>') {
        let html_blocks = parse_html_read_blocks(trimmed);
        if !html_blocks.is_empty() {
            return html_blocks;
        }
    }
    parse_markdown_read_blocks(trimmed)
}

/// Parses `.docx` / `.docm` OOXML archives safely (macros ignored) into structured ReadBlocks.
pub fn parse_ooxml_read_blocks(bytes: &[u8]) -> Result<Vec<ReadBlock>, DocError> {
    let reader = Cursor::new(bytes);
    let mut archive = ZipArchive::new(reader).map_err(|e| DocError::Parse(e.to_string()))?;
    let mut xml_file = archive
        .by_name("word/document.xml")
        .map_err(|e| DocError::Parse(e.to_string()))?;
    let mut xml = String::new();
    xml_file.read_to_string(&mut xml)?;

    let mut xml_reader = Reader::from_str(&xml);
    let mut buf = Vec::new();
    let mut blocks = Vec::new();

    let mut in_text = false;
    let mut current_text = String::new();
    let mut current_heading_level: u8 = 0;
    let mut is_bullet = false;

    loop {
        match xml_reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) => match e.name().as_ref() {
                b"w:p" => {
                    current_text.clear();
                    current_heading_level = 0;
                    is_bullet = false;
                }
                b"w:t" => in_text = true,
                _ => {}
            },
            Ok(Event::Empty(e)) => match e.name().as_ref() {
                b"w:pStyle" => {
                    for attr in e.attributes().flatten() {
                        if attr.key.as_ref() == b"w:val" {
                            let val = String::from_utf8_lossy(&attr.value).to_ascii_lowercase();
                            if val.contains("heading1") || val == "title" {
                                current_heading_level = 1;
                            } else if val.contains("heading2") || val == "subtitle" {
                                current_heading_level = 2;
                            } else if val.contains("heading") {
                                current_heading_level = 3;
                            } else if val.contains("list") {
                                is_bullet = true;
                            }
                        }
                    }
                }
                b"w:numPr" | b"w:ilvl" => {
                    is_bullet = true;
                }
                b"w:tab" => current_text.push('\t'),
                b"w:br" => current_text.push('\n'),
                _ => {}
            },
            Ok(Event::End(e)) => match e.name().as_ref() {
                b"w:t" => in_text = false,
                b"w:p" => {
                    let clean = current_text.trim();
                    if !clean.is_empty() {
                        let (kind, level) = if current_heading_level > 0 {
                            ("heading", current_heading_level)
                        } else if is_bullet {
                            ("bullet", 0)
                        } else {
                            ("paragraph", 0)
                        };
                        blocks.push(ReadBlock {
                            kind: kind.into(),
                            level,
                            text: clean.to_string(),
                        });
                    }
                    current_text.clear();
                    current_heading_level = 0;
                    is_bullet = false;
                }
                _ => {}
            },
            Ok(Event::Text(e)) if in_text => {
                if let Ok(t) = e.unescape() {
                    current_text.push_str(&t);
                }
            }
            Ok(Event::Eof) => break,
            Err(e) => return Err(DocError::Parse(e.to_string())),
            _ => {}
        }
        buf.clear();
    }
    Ok(blocks)
}

pub fn parse_markdown(doc_id: &str, title: &str, source: &str) -> DocumentDom {
    let mut blocks = Vec::new();
    for rb in parse_markdown_read_blocks(source) {
        let kind = match rb.kind.as_str() {
            "heading" => BlockKind::Heading,
            "bullet" => BlockKind::BulletItem,
            "numbered" => BlockKind::NumberedItem,
            "quote" => BlockKind::Quote,
            "code" => BlockKind::Code,
            _ => BlockKind::Paragraph,
        };
        blocks.push(DocBlock {
            id: Uuid::new_v4().to_string(),
            kind,
            level: rb.level,
            runs: vec![TextRun {
                text: rb.text,
                ..Default::default()
            }],
        });
    }
    DocumentDom {
        doc_id: doc_id.to_string(),
        title: title.to_string(),
        blocks,
    }
}

pub fn parse_document_bytes(
    doc_id: &str,
    title: &str,
    file_type: &FileType,
    bytes: &[u8],
) -> Result<DocumentDom, DocError> {
    let read_blocks = match file_type {
        FileType::Docx => parse_ooxml_read_blocks(bytes).unwrap_or_else(|_| {
            let text = String::from_utf8_lossy(bytes);
            parse_content_for_reading(&text, file_type)
        }),
        _ => {
            let text = String::from_utf8_lossy(bytes);
            parse_content_for_reading(&text, file_type)
        }
    };
    let blocks = read_blocks
        .into_iter()
        .map(|rb| {
            let kind = match rb.kind.as_str() {
                "heading" => BlockKind::Heading,
                "bullet" => BlockKind::BulletItem,
                "numbered" => BlockKind::NumberedItem,
                "quote" => BlockKind::Quote,
                "code" => BlockKind::Code,
                _ => BlockKind::Paragraph,
            };
            DocBlock {
                id: Uuid::new_v4().to_string(),
                kind,
                level: rb.level,
                runs: vec![TextRun {
                    text: rb.text,
                    ..Default::default()
                }],
            }
        })
        .collect();
    Ok(DocumentDom {
        doc_id: doc_id.to_string(),
        title: title.to_string(),
        blocks,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_html_and_markdown_blocks() {
        let html = "<h1>Title</h1><p>Hello &amp; <b>World</b></p><li>Point one</li>";
        let blocks = parse_content_for_reading(html, &FileType::Docx);
        assert_eq!(blocks.len(), 3);
        assert_eq!(blocks[0].kind, "heading");
        assert_eq!(blocks[1].text, "Hello & World");
        assert_eq!(blocks[2].kind, "bullet");

        let md = "# Heading\n\n- Item A\n\n```rs\nfn main() {}\n```";
        let md_blocks = parse_content_for_reading(md, &FileType::Md);
        assert_eq!(md_blocks.len(), 3);
        assert_eq!(md_blocks[2].kind, "code");
    }

    #[test]
    fn detects_binary_payload_safely() {
        assert!(is_likely_binary("PK\u{0003}\u{0004}\u{0000}\u{0001}"));
        assert!(!is_likely_binary("# Normal Markdown"));
    }
}
