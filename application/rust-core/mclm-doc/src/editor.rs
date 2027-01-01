use crate::dom::{DocSnapshot, DocumentDom};
use crate::parser::parse_markdown;
use crate::serializer::serialize_markdown;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum EditOperation {
    ReplaceMarkdown { markdown: String },
    AppendBlock { markdown_line: String },
    ReplaceText { find: String, replace: String, case_sensitive: bool },
    Undo,
    Redo,
}

pub struct DocEditor {
    dom: DocumentDom,
    undo_stack: Vec<String>,
    redo_stack: Vec<String>,
}

impl DocEditor {
    pub fn new(dom: DocumentDom) -> Self {
        Self {
            dom,
            undo_stack: Vec::new(),
            redo_stack: Vec::new(),
        }
    }

    pub fn snapshot(&self) -> DocSnapshot {
        DocSnapshot {
            doc_id: self.dom.doc_id.clone(),
            title: self.dom.title.clone(),
            markdown: serialize_markdown(&self.dom),
            word_count: self.dom.word_count(),
            can_undo: !self.undo_stack.is_empty(),
            can_redo: !self.redo_stack.is_empty(),
            headings: self.dom.headings(),
        }
    }

    pub fn apply(&mut self, op: EditOperation) -> DocSnapshot {
        match op {
            EditOperation::Undo => {
                if let Some(prev) = self.undo_stack.pop() {
                    self.redo_stack.push(serialize_markdown(&self.dom));
                    self.dom = parse_markdown(&self.dom.doc_id, &self.dom.title, &prev);
                }
            }
            EditOperation::Redo => {
                if let Some(next) = self.redo_stack.pop() {
                    self.undo_stack.push(serialize_markdown(&self.dom));
                    self.dom = parse_markdown(&self.dom.doc_id, &self.dom.title, &next);
                }
            }
            EditOperation::ReplaceMarkdown { markdown } => {
                self.undo_stack.push(serialize_markdown(&self.dom));
                self.redo_stack.clear();
                self.dom = parse_markdown(&self.dom.doc_id, &self.dom.title, &markdown);
            }
            EditOperation::AppendBlock { markdown_line } => {
                let mut current = serialize_markdown(&self.dom);
                if !current.is_empty() {
                    current.push_str("\n\n");
                }
                current.push_str(&markdown_line);
                self.undo_stack.push(serialize_markdown(&self.dom));
                self.redo_stack.clear();
                self.dom = parse_markdown(&self.dom.doc_id, &self.dom.title, &current);
            }
            EditOperation::ReplaceText { find, replace, case_sensitive } => {
                if !find.is_empty() {
                    let current = serialize_markdown(&self.dom);
                    let updated = if case_sensitive {
                        current.replace(&find, &replace)
                    } else {
                        let pat = format!("(?i){}", regex::escape(&find));
                        regex::Regex::new(&pat)
                            .map(|re| re.replace_all(&current, replace.as_str()).to_string())
                            .unwrap_or(current.clone())
                    };
                    if updated != current {
                        self.undo_stack.push(current);
                        self.redo_stack.clear();
                        self.dom = parse_markdown(&self.dom.doc_id, &self.dom.title, &updated);
                    }
                }
            }
        }
        self.snapshot()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn undo_and_redo_work() {
        let dom = parse_markdown("d1", "Notes", "# Hello\n\nInitial text.");
        let mut editor = DocEditor::new(dom);
        let s1 = editor.apply(EditOperation::AppendBlock {
            markdown_line: "Second line.".into(),
        });
        assert!(s1.markdown.contains("Second line."));
        assert!(s1.can_undo);
        let s2 = editor.apply(EditOperation::Undo);
        assert!(!s2.markdown.contains("Second line."));
        assert!(s2.can_redo);
        let s3 = editor.apply(EditOperation::Redo);
        assert!(s3.markdown.contains("Second line."));
    }
}
