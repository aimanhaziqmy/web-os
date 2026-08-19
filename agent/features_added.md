# Features Added

*Note for AI Agent: Append new features to this list as they are successfully implemented and tested.*

## Version 0.1.0 (Initialization)
- [x] Initial project scaffolding and directory structure setup.
- [x] Documentation initialized (`system_design.md`, `tech_stack.md`, etc.).
- [x] Docker and Docker Compose configuration created.

## Core OS Features
- [x] Taskbar UI and Start Menu structure.
- [x] Draggable and resizable Window Manager logic.
- [x] Desktop icon grid layout.
- [x] Simulated File System backend API.
- [x] SQLite database connection and schema migrations.
- [x] File Explorer app (browsable filesystem via API)
- [x] Terminal app (commands: ls, cat, echo, help, clear, whoami, uname, settings, theme, open, exit)
- [x] Settings app (bg color, accent color, theme picker)
- [x] Notepad app (new, save, save as)
- [x] Image Viewer placeholder
- [x] Desktop context menu (refresh, open terminal, open settings, change background)
- [x] System tray with clock
- [x] Docker Compose orchestration (backend + nginx frontend + SQLite volume)
- [x] Health endpoint and server logging

## Glassmorphism UI Overhaul
- [x] Animated gradient background with floating color orbs for rich glass blur source
- [x] Glassmorphism windows — frosted-glass panels with `backdrop-filter: blur(24px)`, semi-transparent backgrounds, and subtle inner glow borders
- [x] Glass taskbar — enhanced blur (30px) with glow accent on active items
- [x] Glass start menu — frosted panel with gradient title and smooth slide-up animation
- [x] Glass context menus and tray menus — consistent frosted styling with inner glow
- [x] Glass-enhanced file explorer sidebar, toolbar, and path display
- [x] Glass-enhanced terminal with frosted header bar
- [x] Glass-enhanced notepad with frosted toolbar and status bar
- [x] Glass-enhanced settings cards with hover states and focus rings
- [x] Glass scrollbars with subtle borders
- [x] Desktop icon hover effects with lift and glow

## Critical Bug Fixes
- [x] Fixed unclickable UI: `#desktop::before` pseudo-element was intercepting all clicks (missing `pointer-events: none`)
- [x] Fixed unclickable UI: `#windows-container` covered entire desktop with `z-index: 10` and no `pointer-events: none` — added `pointer-events: none` to container, `pointer-events: auto` to `.window` elements
- [x] Fixed JS syntax error: terminal `help` command used backslash-newline string continuation (`'text\<newline>'`) which is invalid in Node v24 — replaced with template literal
- [x] Fixed start menu bug: click handler called `_hideAllFlyouts()` after every `_toggleStartMenu()` call, instantly closing the menu after opening it — added guard to only call `_hideAllFlyouts()` when closing (not opening) the start menu
- [x] Fixed start menu CSS cascade bug: `.start-menu` (class, specificity `0,1,0`) was being overridden by `#desktop > * { position: relative; }` (ID+type, specificity `1,0,1`) — replaced `.start-menu` with `#start-menu` ID selector (specificity `1,0,0`) and removed the harmful `#desktop > *` rule

## Terminal & File System Enhancements
- [x] Fixed terminal stuck after 2nd command: event listener was only on the first `<input>` element — replaced with event delegation on `.terminal-body` so ALL inputs (including dynamically created ones) capture Enter keypresses
- [x] Added debouncing flag to prevent duplicate command processing during async commands (e.g. `ls`, `settings`)
- [x] Fixed `clear` command: used `removeChild` on stale DOM references — replaced with filtering `.terminal-line` children, preserving all `.terminal-input-line` elements
- [x] Added `pwd` command to terminal
- [x] Added file upload via "📤 Upload" toolbar button — opens file picker, supports multiple files, shows progress indicators
- [x] Added "📦 Download" toolbar button — downloads all files in current directory
- [x] Added "📁 New Folder" sidebar button — prompts for name, creates directory
- [x] Added "📄 New File" sidebar button — prompts for name, creates empty file
- [x] Added glassmorphism styling to upload progress bar
- [x] Fixed file grid: `renderFileItems()` was defined but never called, causing empty file list — added call and fixed `loadDir` function structure
- [x] Added binary file upload support: images (PNG, JPG, GIF, SVG, WebP, BMP) stored as base64 data URLs
- [x] Added smart file opening: double-click on files opens them in the correct app (images → image-viewer, HTML/CSS → notepad with preview, PDF → image-viewer)
- [x] Enhanced file-viewer app: supports image display (PNG/JPG/GIF/SVG/WebP/BMP), PDF viewing via iframe, HTML/CSS preview with sandboxed iframe
- [x] Enhanced notepad with HTML/CSS preview: toggle between "Preview" (renders HTML) and "Source" (shows raw code) views; live-preview updates as you type
- [x] Added file selection checkboxes in file grid for multi-file download — click to select, individual or bulk download
- [x] Enhanced `_downloadFile` with base64 data URL decoding for binary file downloads
- [x] Added file type detection helpers: `_isImage()`, `_isPDF()`, `_isHTML()`, `_isText()` for smart routing
- [x] Expanded `_fileIcon()` with 50+ file type icons

## Browser & System Monitor Features
- [x] Resource Monitor app — real-time CPU usage, RAM/swap bars, disk usage with per-mount details, live-updating history chart (canvas)
- [x] Browser app — iframe-based web browser with URL bar, back/forward/reload/home buttons, status bar, cross-origin load handling
- [x] Backend `/api/system/stats` endpoint — Rust sysinfo crate fetching CPU %, core count, RAM/swap MB, disk sizes, uptime
- [x] Glassmorphism styling for both browser and resource monitor apps matching existing design language
