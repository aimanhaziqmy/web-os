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
