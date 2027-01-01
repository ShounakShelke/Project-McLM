use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum FormFieldType {
    Text,
    Checkbox,
    Radio,
    Signature,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct FormField {
    pub id: String,
    pub page: u32,
    pub field_type: FormFieldType,
    pub label: String,
    pub value: String,
}
