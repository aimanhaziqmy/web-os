# Web OS

A browser-based desktop operating system built with Rust/Axum, SQLite, and vanilla JavaScript.

## Architecture

- **Backend:** Rust (Axum) HTTP server with SQLite database
- **Frontend:** Vanilla JS desktop UI with draggable windows, taskbar, and apps
- **Deployment:** Docker Compose (backend + nginx frontend + SQLite volume)

## Quick Start

```bash
docker compose up --build
```

Then open http://localhost:3000

## API Endpoints

### Health
- `GET /api/health` - Server health check

### File System
- `POST /api/fs/list` - List directory contents `{ "parent_id": 0 }`
- `POST /api/fs/create` - Create file/directory `{ "parent_id": 0, "name": "test", "entry_type": "file", "content": null }`
- `POST /api/fs/delete` - Delete entry `{ "id": 1 }`
- `POST /api/fs/read` - Read file content `{ "id": 1 }`
- `POST /api/fs/write` - Write file content `{ "id": 1, "content": "hello" }`
- `POST /api/fs/rename` - Rename entry `{ "id": 1, "name": "newname" }`

### Settings
- `GET /api/settings/get` - Get all settings
- `POST /api/settings/set` - Update setting `{ "key": "bg_color", "value": "#1a1a2e" }`

### Apps
- `GET /api/apps/list` - List available apps
- `POST /api/apps/open` - Open an app `{ "app_id": 1 }`

## Default Apps

- **File Explorer** - Browse the simulated file system
- **Terminal** - Command-line with API integration
- **Notepad** - Text editor with save support
- **Settings** - Customize appearance
- **Image Viewer** - Coming in v0.2

## Directory Structure

```
backend/     # Rust server (Axum, SQLx, SQLite)
frontend/    # Static frontend served by nginx
db/          # SQLite database volume
```
