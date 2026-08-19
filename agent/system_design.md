# System Design: Web OS

## 1. Architecture Overview
The system follows a standard Client-Server architecture using a monolithic backend to serve static frontend assets and handle API requests. 
- **Frontend:** A single-page application (SPA) acting as the "desktop environment" within the browser.
- **Backend:** A Rust-based HTTP server managing state, authentication, and file system emulation.
- **Database:** A local SQLite file to persist user settings, simulated file paths, and app states.

## 2. Core Components
- **Window Manager (Client):** Handles dragging, resizing, minimizing, and z-index ordering of HTML `div` elements representing "windows".
- **API Router (Server):** Exposes RESTful endpoints for CRUD operations (e.g., `/api/fs/list`, `/api/settings/get`).
- **State Manager (Server):** Interfaces with SQLite to maintain persistence across browser sessions.

## 3. Directory Structure
```text
.
├── backend/
│   ├── src/           # Rust source code (Axum routes, SQLx models)
│   ├── Cargo.toml
│   └── Dockerfile
├── frontend/
│   ├── public/        # Static assets (HTML, CSS, JS, Icons)
│   ├── src/           # Frontend source (if using a build step)
│   └── Dockerfile
├── db/                # SQLite database volume mount
├── docker-compose.yml
├── system_design.md
├── user_interface.md
├── features_added.md
├── learning.md
└── tech_stack.md
```
## 4. Container Deployment Strategy
Web Service: Runs the Rust compiled binary, exposing port 8080.

Data Persistence: The SQLite database is stored in a Docker volume to prevent data loss on container restart.
