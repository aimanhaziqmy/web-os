mod db;
mod models;
mod routes;

use axum::routing::get;
use axum::routing::post;
use axum::{Router, Json};
use tower_http::trace::TraceLayer;
use tracing::info;

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(
            std::env::var("RUST_LOG")
                .unwrap_or_else(|_| "info".to_string()),
        )
        .init();

    let init = db::InitState::new().await;

    if let Some(e) = &init.error {
        eprintln!("Failed to initialize: {}", e);
        std::process::exit(1);
    }

    let pool = init.pool.expect("pool should exist if no error");

    let app = Router::new()
        .route("/api/health", get(health_check))
        .route("/api/fs/list", post(routes::fs::list))
        .route("/api/fs/create", post(routes::fs::create))
        .route("/api/fs/delete", post(routes::fs::delete))
        .route("/api/fs/read", post(routes::fs::read))
        .route("/api/fs/write", post(routes::fs::write))
        .route("/api/fs/rename", post(routes::fs::rename))
        .route("/api/settings/get", get(routes::settings::get))
        .route("/api/settings/set", post(routes::settings::set))
        .route("/api/apps/list", get(routes::apps::list))
        .route("/api/apps/open", post(routes::apps::open))
        .route("/api/apps/register", post(routes::apps::register))
        .route("/api/system/stats", get(routes::system::get_stats))
        .with_state(db::AppState { pool });

    let app = app.layer(TraceLayer::new_for_http());

    let addr = "0.0.0.0:8080";
    info!("Listening on http://{}", addr);

    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("failed to bind");
    axum::serve(listener, app)
        .await
        .expect("server failed");
}

async fn health_check() -> Json<serde_json::Value> {
    Json(serde_json::json!({ "status": "ok" }))
}
