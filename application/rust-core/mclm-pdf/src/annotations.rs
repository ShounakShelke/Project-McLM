use chrono::Utc;
use mclm_core::{Annotation, AnnotationType};
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AnnotationDraft {
    pub page_index: i32,
    pub annotation_type: AnnotationType,
    pub payload_json: String,
}

pub struct AnnotationStore;

impl AnnotationStore {
    pub fn build(doc_id: &str, user_id: &str, draft: AnnotationDraft) -> Annotation {
        let now = Utc::now().to_rfc3339();
        Annotation {
            id: Uuid::new_v4().to_string(),
            document_id: doc_id.to_string(),
            user_id: user_id.to_string(),
            page_index: draft.page_index,
            annotation_type: draft.annotation_type,
            payload_json: draft.payload_json,
            created_at: now.clone(),
            updated_at: now,
        }
    }
}
