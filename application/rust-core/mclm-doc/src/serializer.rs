use crate::dom::{BlockKind, DocumentDom};

pub fn serialize_markdown(dom: &DocumentDom) -> String {
    let mut lines = Vec::with_capacity(dom.blocks.len());
    for block in &dom.blocks {
        let text = block.plain_text();
        let line = match block.kind {
            BlockKind::Heading => format!("{} {}", "#".repeat(block.level.max(1) as usize), text),
            BlockKind::BulletItem => format!("- {text}"),
            BlockKind::NumberedItem => format!("1. {text}"),
            BlockKind::Quote => format!("> {text}"),
            BlockKind::Code => format!("`{text}`"),
            BlockKind::PageBreak => "===PAGE===".to_string(),
            BlockKind::Paragraph => text,
        };
        lines.push(line);
    }
    lines.join("\n\n")
}

pub fn serialize_plain_text(dom: &DocumentDom) -> String {
    dom.blocks
        .iter()
        .map(|b| b.plain_text())
        .collect::<Vec<_>>()
        .join("\n\n")
}
