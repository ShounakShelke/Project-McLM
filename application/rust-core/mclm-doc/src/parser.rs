use crate::dom::{BlockKind, DocBlock, DocumentDom, TextRun};
use crate::DocError;
use mclm_core::FileType;
use quick_xml::events::Event;
use quick_xml::Reader;
use std::io::{Cursor, Read};
use uuid::Uuid;
use zip::ZipArchive;

pub fn parse_markdown(doc_id: &str, title: &str, source: &str) -> DocumentDom {
    let mut blocks = Vec::new();
    for raw in source.replace("\r\n", "\n").lines() {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        let (kind, level, text) = if let Some(rest) = trimmed.strip_prefix("### ") {
            (BlockKind::Heading, 3, rest)
        } else if let Some(rest) = trimmed.strip_prefix("## ") {
            (BlockKind::Heading, 2, rest)
        } else if let Some(rest) = trimmed.strip_prefix("# ") {
            (BlockKind::Heading, 1, rest)
        } else if let Some(rest) = trimmed.strip_prefix("- ").or_else(|| trimmed.strip_prefix("* ")) {
            (BlockKind::BulletItem, 0, rest)
        } else if let Some(rest) = trimmed.strip_prefix("> ") {
            (BlockKind::Quote, 0, rest)
        } else if trimmed == "===PAGE===" {
            (BlockKind::PageBreak, 0, "")
        } else {
            (BlockKind::Paragraph, 0, trimmed)
        };
        blocks.push(DocBlock {
            id: Uuid::new_v4().to_string(),
            kind,
            level,
            runs: vec![TextRun {
                text: text.to_string(),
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

/// Parses `.docx` / `.docm` OOXML archives by reading `word/document.xml` text safely (macros ignored).
fn parse_ooxml_text(bytes: &[u8]) -> Result<String, DocError> {
    let reader = Cursor::new(bytes);
    let mut archive = ZipArchive::new(reader).map_err(|e| DocError::Parse(e.to_string()))?;
    let mut xml_file = archive
        .by_name("word/document.xml")
        .map_err(|e| DocError::Parse(e.to_string()))?;
    let mut xml = String::new();
    xml_file.read_to_string(&mut xml)?;

    let mut xml_reader = Reader::from_str(&xml);
    let mut out = String::new();
    let mut in_text = false;
    let mut buf = Vec::new();
    loop {
        match xml_reader.read_event_into(&mut buf) {
            Ok(Event::Start(e)) if e.name().as_ref() == b"w:t" => in_text = true,
            Ok(Event::End(e)) if e.name().as_ref() == b"w:t" => in_text = false,
            Ok(Event::End(e)) if e.name().as_ref() == b"w:p" => out.push('\n'),
            Ok(Event::Text(e)) if in_text => {
                if let Ok(t) = e.unescape() {
                    out.push_str(&t);
                }
            }
            Ok(Event::Eof) => break,
            Err(e) => return Err(DocError::Parse(e.to_string())),
            _ => {}
        }
        buf.clear();
    }
    Ok(out)
}

pub fn parse_document_bytes(
    doc_id: &str,
    title: &str,
    file_type: &FileType,
    bytes: &[u8],
) -> Result<DocumentDom, DocError> {
    match file_type {
        FileType::Docx => {
            let text = parse_ooxml_text(bytes)
                .unwrap_or_else(|_| String::from_utf8_lossy(bytes).to_string());
            Ok(parse_markdown(doc_id, title, &text))
        }
        _ => {
            let text = String::from_utf8_lossy(bytes);
            Ok(parse_markdown(doc_id, title, &text))
        }
    }
}
