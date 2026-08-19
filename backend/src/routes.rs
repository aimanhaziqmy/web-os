use axum::{http::StatusCode, Json};
use serde::{Deserialize, Serialize};
use sqlx::Row;
use tracing;

use crate::db::AppState;

// ===== File System Routes =====

pub mod fs {
    use super::*;

    #[derive(Deserialize)]
    pub struct ListRequest {
        pub parent_id: Option<i64>,
    }

    #[derive(Deserialize)]
    pub struct CreateRequest {
        pub parent_id: i64,
        pub name: String,
        pub entry_type: String,
        pub content: Option<String>,
        pub size: Option<i64>,
    }

    #[derive(Deserialize)]
    pub struct DeleteRequest {
        pub id: i64,
    }

    #[derive(Deserialize)]
    pub struct ReadRequest {
        pub id: i64,
    }

    #[derive(Deserialize)]
    pub struct WriteRequest {
        pub id: i64,
        pub content: String,
    }

    #[derive(Deserialize)]
    pub struct RenameRequest {
        pub id: i64,
        pub name: String,
    }

    #[derive(Serialize)]
    pub struct FsEntry {
        pub id: i64,
        pub parent_id: i64,
        pub name: String,
        pub entry_type: String,
        pub content: Option<String>,
        pub size: i64,
        pub created_at: String,
        pub modified_at: String,
    }

    pub async fn list(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: Option<axum::extract::Json<ListRequest>>,
    ) -> Result<Json<Vec<FsEntry>>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;
        let parent_id = body.map(|b| b.parent_id.unwrap_or(0)).unwrap_or(0);

        let rows = sqlx::query("SELECT id, parent_id, name, entry_type, content, size, created_at, modified_at FROM fs_entries WHERE parent_id = ? ORDER BY entry_type DESC, name ASC")
            .bind(parent_id)
            .fetch_all(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": format!("Failed to list: {}", e)}))))?;

        let entries: Vec<FsEntry> = rows.iter().map(|row| FsEntry {
            id: row.get("id"),
            parent_id: row.get("parent_id"),
            name: row.get("name"),
            entry_type: row.get("entry_type"),
            content: row.get("content"),
            size: row.get("size"),
            created_at: row.get("created_at"),
            modified_at: row.get("modified_at"),
        }).collect();

        tracing::info!("Listed {} fs entries", entries.len());
        Ok(Json(entries))
    }

    pub async fn create(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: axum::extract::Json<CreateRequest>,
    ) -> Result<Json<FsEntry>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;
        let entry_type = if body.entry_type == "directory" { "directory" } else { "file" };
        let content = &body.content;
        let size = body.size.unwrap_or_else(|| content.as_ref().map(|c| c.len() as i64).unwrap_or(0));

        let row = sqlx::query("INSERT INTO fs_entries (parent_id, name, entry_type, content, size) VALUES (?, ?, ?, ?, ?) RETURNING id, parent_id, name, entry_type, content, size, created_at, modified_at")
            .bind(body.parent_id)
            .bind(&body.name)
            .bind(entry_type)
            .bind(content)
            .bind(size)
            .fetch_one(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": format!("Failed to create: {}", e)}))))?;

        let entry = FsEntry {
            id: row.get("id"),
            parent_id: row.get("parent_id"),
            name: row.get("name"),
            entry_type: row.get("entry_type"),
            content: row.get("content"),
            size: row.get("size"),
            created_at: row.get("created_at"),
            modified_at: row.get("modified_at"),
        };

        tracing::info!("Created fs entry: {} (parent_id={})", body.name, body.parent_id);
        Ok(Json(entry))
    }

    pub async fn delete(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: axum::extract::Json<DeleteRequest>,
    ) -> Result<Json<serde_json::Value>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;

        sqlx::query("DELETE FROM fs_entries WHERE parent_id = ?")
            .bind(body.id)
            .execute(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": e.to_string()}))))?;

        let result = sqlx::query("DELETE FROM fs_entries WHERE id = ?")
            .bind(body.id)
            .execute(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": e.to_string()}))))?;

        if result.rows_affected() > 0 {
            tracing::info!("Deleted fs entry id={}", body.id);
            Ok(Json(serde_json::json!({"deleted": true, "id": body.id})))
        } else {
            Err((StatusCode::NOT_FOUND, Json(serde_json::json!({"error": "Entry not found"}))))
        }
    }

    pub async fn read(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: axum::extract::Json<ReadRequest>,
    ) -> Result<Json<FsEntry>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;

        let row = sqlx::query("SELECT id, parent_id, name, entry_type, content, size, created_at, modified_at FROM fs_entries WHERE id = ?")
            .bind(body.id)
            .fetch_optional(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": e.to_string()}))))?;

        match row {
            Some(r) => Ok(Json(FsEntry {
                id: r.get("id"),
                parent_id: r.get("parent_id"),
                name: r.get("name"),
                entry_type: r.get("entry_type"),
                content: r.get("content"),
                size: r.get("size"),
                created_at: r.get("created_at"),
                modified_at: r.get("modified_at"),
            })),
            None => Err((StatusCode::NOT_FOUND, Json(serde_json::json!({"error": "Entry not found"})))),
        }
    }

    pub async fn write(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: axum::extract::Json<WriteRequest>,
    ) -> Result<Json<FsEntry>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;
        let content = &body.content;

        let row = sqlx::query("UPDATE fs_entries SET content = ?, size = length(?), modified_at = datetime('now') WHERE id = ? RETURNING id, parent_id, name, entry_type, content, size, created_at, modified_at")
            .bind(content)
            .bind(content)
            .bind(body.id)
            .fetch_one(pool.as_ref())
            .await
            .map_err(|_| (StatusCode::NOT_FOUND, Json(serde_json::json!({"error": "Entry not found"}))))?;

        tracing::info!("Wrote to fs entry id={}", body.id);
        Ok(Json(FsEntry {
            id: row.get("id"),
            parent_id: row.get("parent_id"),
            name: row.get("name"),
            entry_type: row.get("entry_type"),
            content: row.get("content"),
            size: row.get("size"),
            created_at: row.get("created_at"),
            modified_at: row.get("modified_at"),
        }))
    }

    pub async fn rename(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: axum::extract::Json<RenameRequest>,
    ) -> Result<Json<FsEntry>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;

        let row = sqlx::query("UPDATE fs_entries SET name = ?, modified_at = datetime('now') WHERE id = ? RETURNING id, parent_id, name, entry_type, content, size, created_at, modified_at")
            .bind(&body.name)
            .bind(body.id)
            .fetch_one(pool.as_ref())
            .await
            .map_err(|_| (StatusCode::NOT_FOUND, Json(serde_json::json!({"error": "Entry not found"}))))?;

        tracing::info!("Renamed entry id={} to {}", body.id, body.name);
        Ok(Json(FsEntry {
            id: row.get("id"),
            parent_id: row.get("parent_id"),
            name: row.get("name"),
            entry_type: row.get("entry_type"),
            content: row.get("content"),
            size: row.get("size"),
            created_at: row.get("created_at"),
            modified_at: row.get("modified_at"),
        }))
    }
}

// ===== Settings Routes =====

pub mod settings {
    use super::*;

    #[derive(Serialize)]
    pub struct SettingsResponse {
        pub items: Vec<Setting>,
    }

    #[derive(Serialize)]
    pub struct Setting {
        pub id: i64,
        pub key: String,
        pub value: String,
        pub updated_at: String,
    }

    #[derive(Deserialize)]
    pub struct SetSetting {
        pub key: String,
        pub value: String,
    }

    pub async fn get(
        axum::extract::State(state): axum::extract::State<AppState>,
    ) -> Result<Json<SettingsResponse>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;

        let rows = sqlx::query("SELECT id, key, value, updated_at FROM settings ORDER BY key ASC")
            .fetch_all(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": e.to_string()}))))?;

        let items = rows.iter().map(|r| Setting {
            id: r.get("id"),
            key: r.get("key"),
            value: r.get("value"),
            updated_at: r.get("updated_at"),
        }).collect();

        Ok(Json(SettingsResponse { items }))
    }

    pub async fn set(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: axum::extract::Json<SetSetting>,
    ) -> Result<Json<Setting>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;

        let row = sqlx::query("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now') RETURNING id, key, value, updated_at")
            .bind(&body.key)
            .bind(&body.value)
            .fetch_one(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": e.to_string()}))))?;

        tracing::info!("Updated setting: {}", body.key);
        Ok(Json(Setting {
            id: row.get("id"),
            key: row.get("key"),
            value: row.get("value"),
            updated_at: row.get("updated_at"),
        }))
    }
}

// ===== Apps Routes =====

pub mod apps {
    use super::*;
    use uuid::Uuid;

    #[derive(Serialize)]
    pub struct AppItem {
        pub id: i64,
        pub name: String,
        pub icon: String,
        pub description: String,
    }

    #[derive(Serialize)]
    pub struct AppList {
        pub apps: Vec<AppItem>,
    }

    #[derive(Serialize)]
    pub struct AppOpened {
        pub window_id: String,
        pub app_id: i64,
        pub title: String,
        pub icon: String,
    }

    #[derive(Deserialize)]
    pub struct OpenAppRequest {
        pub app_id: i64,
        pub title: Option<String>,
    }

    pub async fn list(
        axum::extract::State(state): axum::extract::State<AppState>,
    ) -> Result<Json<AppList>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;

        let rows = sqlx::query("SELECT id, name, icon, description FROM apps ORDER BY name ASC")
            .fetch_all(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": e.to_string()}))))?;

        let apps = rows.iter().map(|r| AppItem {
            id: r.get("id"),
            name: r.get("name"),
            icon: r.get("icon"),
            description: r.get("description"),
        }).collect();

        Ok(Json(AppList { apps }))
    }

    pub async fn open(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: axum::extract::Json<OpenAppRequest>,
    ) -> Result<Json<AppOpened>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;

        let row = sqlx::query("SELECT id, name, icon FROM apps WHERE id = ?")
            .bind(body.app_id)
            .fetch_optional(pool.as_ref())
            .await
            .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": e.to_string()}))))?;

        let row = match row {
            Some(r) => r,
            None => return Err((StatusCode::NOT_FOUND, Json(serde_json::json!({"error": "App not found"})))),
        };

        let title = body.title.clone().unwrap_or_else(|| row.get("name"));

        Ok(Json(AppOpened {
            window_id: Uuid::new_v4().to_string(),
            app_id: row.get("id"),
            title,
            icon: row.get("icon"),
        }))
    }

    #[derive(Deserialize)]
    pub struct RegisterAppRequest {
        pub name: String,
        pub icon: String,
        pub description: String,
    }

    pub async fn register(
        axum::extract::State(state): axum::extract::State<AppState>,
        body: axum::extract::Json<RegisterAppRequest>,
    ) -> Result<Json<AppItem>, (StatusCode, Json<serde_json::Value>)> {
        let pool = &state.pool;
        let name = &body.name;
        let icon = &body.icon;
        let description = &body.description;

        let row = sqlx::query(
            "INSERT INTO apps (name, icon, description) VALUES (?, ?, ?) RETURNING id, name, icon, description"
        )
        .bind(name)
        .bind(icon)
        .bind(description)
        .fetch_one(pool.as_ref())
        .await
        .map_err(|e| (StatusCode::INTERNAL_SERVER_ERROR, Json(serde_json::json!({"error": format!("Failed to register: {}", e)}))))?;

        let app = AppItem {
            id: row.get("id"),
            name: row.get("name"),
            icon: row.get("icon"),
            description: row.get("description"),
        };

        Ok(Json(app))
    }
}
