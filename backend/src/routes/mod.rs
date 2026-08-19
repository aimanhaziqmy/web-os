use axum::{http::StatusCode, Json};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use tracing;

use crate::db::AppState;

pub mod fs;
pub mod settings;
pub mod apps;
pub mod system;
