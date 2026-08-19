use sqlx::SqlitePool;
use thiserror::Error;

use std::sync::Arc;

#[derive(Clone)]
pub struct AppState {
    pub pool: Arc<SqlitePool>,
}

#[derive(Error, Debug)]
pub enum DbError {
    #[error("migration error: {0}")]
    Migration(#[from] sqlx::migrate::MigrateError),
    #[error("connection error: {0}")]
    Connection(String),
}

pub struct InitState {
    pub pool: Option<Arc<SqlitePool>>,
    pub error: Option<DbError>,
}

impl InitState {
    pub async fn new() -> Self {
        let raw_url = std::env::var("DATABASE_URL")
            .unwrap_or_else(|_| "sqlite:///app/db/webos.db?mode=rwc".to_string());

        // Strip the sqlite:// or sqlite: prefix to get the filesystem path
        let db_path = raw_url
            .strip_prefix("sqlite:///")
            .or_else(|| raw_url.strip_prefix("sqlite://"))
            .or_else(|| raw_url.strip_prefix("sqlite:"))
            .unwrap_or(&raw_url);

        // Ensure the parent directory exists
        if let Some(dir) = std::path::Path::new(db_path).parent().filter(|d| !d.as_os_str().is_empty()) {
            let _ = std::fs::create_dir_all(dir);
        }

        let pool = Self::create_pool(db_path).await;
        match pool {
            Some(p) => {
                if let Err(e) = sqlx::migrate!("./migrations").run(&p).await {
                    return Self {
                        pool: None,
                        error: Some(DbError::Migration(e)),
                    };
                }
                Self {
                    pool: Some(Arc::new(p)),
                    error: None,
                }
            }
            None => Self {
                pool: None,
                error: Some(DbError::Connection("Failed to connect".to_string())),
            },
        }
    }

    async fn create_pool(url: &str) -> Option<SqlitePool> {
        match SqlitePool::connect(url).await {
            Ok(p) => Some(p),
            Err(e) => {
                tracing::error!("Failed to connect to database: {}", e);
                None
            }
        }
    }
}
