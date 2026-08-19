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
