# Web OS – Agent Instructions

## Repo shape

This repo is a browser-based desktop OS. All source code is committed.

| Doc | Purpose |
|---|---|
| `agent/system_design.md` | Architecture, directory layout, container strategy |
| `agent/tech_stack.md` | Rust/Axum backend, SQLite, vanilla JS frontend |
| `agent/user_interface.md` | Desktop OS UI specs (taskbar, windows, default apps) |
| `agent/features_added.md` | Implementation tracker – append new features here |
| `agent/learning.md` | Known pitfalls and fixes – read before working on Docker or DB |

## Quick start

```bash
docker compose up --build   # Backend:8080, Frontend:3000
```

Open http://localhost:3000

## Key gotchas

- **SQLite in Docker:** The `libsqlite3-sys` (v0.27+) bug means `DATABASE_URL` **must** use the `?mode=rwc` query parameter (e.g., `sqlite:///app/db/webos.db?mode=rwc`). Without it, the server crashes on startup with "unable to open database file".
- **Backend port:** `8080` (exposed by Docker Compose).
- **Frontend served by nginx;** API requests go through nginx proxy at `/api/` to the backend.
- **Rust image:** Use `rust:1.88-slim` – older versions fail on transitive deps (`idna_adapter` requires Rust 1.86+).
- **Backend healthcheck:** Backend container uses `curl` (not `wget`) — the image installs `curl` in the Dockerfile.

## API endpoints

- `GET /api/health` — health check
- `POST /api/fs/list` — `{ "parent_id": 0 }` — list directory
- `POST /api/fs/create` — `{ parent_id, name, entry_type, content }` — create
- `POST /api/fs/delete` — `{ "id": N }` — delete
- `POST /api/fs/read` — `{ "id": N }` — read file
- `POST /api/fs/write` — `{ "id": N, "content": "..." }` — write
- `POST /api/fs/rename` — `{ "id": N, "name": "..." }` — rename
- `GET /api/settings/get` — get all settings
- `POST /api/settings/set` — `{ "key": "bg_color", "value": "#..." }`
- `GET /api/apps/list` — list available apps
- `POST /api/apps/open` — `{ "app_id": N }` — open app window

## Working here

1. Read `agent/` docs for architecture before coding.
2. Backend changes: `backend/` (Cargo.toml, src/, migrations/).
3. Frontend changes: `frontend/public/` (index.html, styles.css, app.js).
4. Update `agent/features_added.md` when new features ship.
5. Log bugs/solutions in `agent/learning.md`.
