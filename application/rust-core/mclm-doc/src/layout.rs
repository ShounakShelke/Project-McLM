use crate::dom::{DocBlock, DocumentDom};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum LayoutMode {
    MobileReflow,
    PrintPaginated,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LayoutPage {
    pub page_index: u32,
    pub blocks: Vec<DocBlock>,
}

/// Dual layout engine modeled on wordcraft-android:
/// - MobileReflow: single continuous reflowed page
/// - PrintPaginated: approximate A4 pagination (~2400 chars / page)
pub fn compute_layout(dom: &DocumentDom, mode: LayoutMode) -> Vec<LayoutPage> {
    if mode == LayoutMode::MobileReflow {
        return vec![LayoutPage {
            page_index: 0,
            blocks: dom.blocks.clone(),
        }];
    }

    let mut pages = Vec::new();
    let mut current = Vec::new();
    let mut char_budget = 0usize;
    let mut page_index = 0u32;

    for block in &dom.blocks {
        let len = block.plain_text().len().max(40);
        if block.kind == crate::dom::BlockKind::PageBreak || (char_budget + len > 2400 && !current.is_empty()) {
            pages.push(LayoutPage {
                page_index,
                blocks: std::mem::take(&mut current),
            });
            page_index += 1;
            char_budget = 0;
        }
        if block.kind != crate::dom::BlockKind::PageBreak {
            char_budget += len;
            current.push(block.clone());
        }
    }
    if !current.is_empty() || pages.is_empty() {
        pages.push(LayoutPage {
            page_index,
            blocks: current,
        });
    }
    pages
}
