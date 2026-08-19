# Tech Stack Definition

## Backend
- **Language:** Rust
- **Web Framework:** Axum (High performance, integrates well with Tokio).
- **Async Runtime:** Tokio.
- **Database ORM/Query Builder:** SQLx (Compile-time checked SQL queries).
- **Serialization:** Serde (JSON parsing).

## Database
- **Engine:** SQLite (Lightweight, file-based, perfect for a self-contained Web OS without needing a heavy database server).

## Frontend
- **Languages:** HTML5, CSS3, JavaScript (ES6+).
- **Framework:** Vanilla JS or a lightweight reactive library like Solid.js / Alpine.js (to keep the OS feeling fast and native).
- **Styling:** CSS Flexbox/Grid for layout, standard CSS for window themes.

## Infrastructure & Tooling
- **Containerization:** Docker (Multi-stage builds for Rust compilation).
- **Orchestration:** Docker Compose (Managing the backend and volume mounts).
- **Build Tools:** `cargo` (Rust).
