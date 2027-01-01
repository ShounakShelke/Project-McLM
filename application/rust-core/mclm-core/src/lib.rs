pub mod auth;
pub mod db;
pub mod models;
pub mod storage;
pub mod sync_engine;

pub use auth::{AuthClient, AuthSession};
pub use db::LocalDb;
pub use models::*;
pub use storage::StorageClient;
pub use sync_engine::{resolve_conflict, SyncEngine};

use thiserror::Error;

#[derive(Debug, Error)]
pub enum CoreError {
    #[error("Database error: {0}")]
    Database(#[from] rusqlite::Error),
    #[error("Network error: {0}")]
    Network(#[from] reqwest::Error),
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("Serialization error: {0}")]
    Serde(#[from] serde_json::Error),
    #[error("Authentication required or expired: {0}")]
    Auth(String),
    #[error("Not found: {0}")]
    NotFound(String),
    #[error("Invalid input: {0}")]
    InvalidInput(String),
    #[error("Sync error: {0}")]
    Sync(String),
}
