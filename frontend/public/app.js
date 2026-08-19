const API_BASE = '/api';

class OS {
    constructor() {
        this.zIndexCounter = 15;
        this.windows = new Map();
        this.apps = [];
        this.settings = {};
        this.fileSystem = {};
        this.settingsCache = {};
        this._init();
    }

    async _init() {
        await this._loadSettings();
        await this._loadApps();
        this._renderDesktopIcons();
        this._setupEventListeners();
        this._updateTime();
        setInterval(() => this._updateTime(), 1000);
    }

    async _loadSettings() {
        try {
            const res = await fetch(`${API_BASE}/settings/get`);
            if (res.ok) {
                const data = await res.json();
                data.items.forEach(s => {
                    this.settings[s.key] = s.value;
                    this.settingsCache[s.key] = s.value;
                });
            }
        } catch (e) {
            console.warn('Failed to load settings:', e);
        }
        this._applySettings();
    }

    _applySettings() {
        const root = document.documentElement.style;
        if (this.settings.bg_color) root.setProperty('--bg-color', this.settings.bg_color);
        if (this.settings.theme) {
            if (this.settings.theme === 'light') {
                document.body.style.color = '#333';
            }
        }
        if (this.settings.accent_color) {
            root.setProperty('--accent-color', this.settings.accent_color);
        }
    }

    async _loadApps() {
        try {
            const res = await fetch(`${API_BASE}/apps/list`);
            if (res.ok) {
                const data = await res.json();
                this.apps = data.apps || [];
            }
        } catch (e) {
            console.warn('Failed to load apps:', e);
            this.apps = [
                { name: 'file-explorer', icon: '📁', description: 'File Manager' },
                { name: 'terminal', icon: '⌨️', description: 'Terminal' },
                { name: 'notepad', icon: '📝', description: 'Text Editor' },
                { name: 'settings', icon: '⚙️', description: 'System Settings' },
                { name: 'image-viewer', icon: '🖼️', description: 'Image Viewer' },
                { name: 'browser', icon: '🌐', description: 'Web Browser' },
                { name: 'resource-monitor', icon: '📊', description: 'System Monitor' },
            ];
        }
        this._renderAppList();
    }

    // ===== Desktop Icons =====

    _renderDesktopIcons() {
        const container = document.getElementById('desktop-icons');
        container.innerHTML = '';
        this.apps.forEach(app => {
            const icon = document.createElement('div');
            icon.className = 'desktop-icon';
            icon.innerHTML = `
                <span class="icon">${app.icon}</span>
                <span class="label">${app.name.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</span>
            `;
            icon.addEventListener('dblclick', () => this._openApp(app.name));
            container.appendChild(icon);
        });
    }

    // ===== Start Menu =====

    _renderAppList() {
        const container = document.getElementById('app-list');
        container.innerHTML = '';
        this.apps.forEach(app => {
            const item = document.createElement('div');
            item.className = 'app-list-item';
            item.innerHTML = `
                <span class="app-icon">${app.icon}</span>
                <div class="app-info">
                    <div class="app-name">${app.name.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</div>
                    <div class="app-desc">${app.description}</div>
                </div>
            `;
            item.addEventListener('click', () => {
                this._openApp(app.name);
                this._toggleStartMenu(false);
            });
            container.appendChild(item);
        });
    }

    _toggleStartMenu(forceState) {
        const menu = document.getElementById('start-menu');
        const isHidden = menu.classList.contains('hidden');
        const shouldShow = forceState !== undefined ? forceState : isHidden;

        if (shouldShow) {
            menu.classList.remove('hidden');
        } else {
            menu.classList.add('hidden');
        }
    }

    // ===== Event Listeners =====

    _setupEventListeners() {
        // Start menu
        const trigger = document.getElementById('start-menu-trigger');
        trigger.addEventListener('click', (e) => {
            e.stopPropagation();
            const menu = document.getElementById('start-menu');
            const wasHidden = menu.classList.contains('hidden');
            this._toggleStartMenu();
            // Only hide other flyouts when closing the start menu, not when opening it
            if (!wasHidden) {
                this._hideAllFlyouts();
            }
        });

        document.getElementById('start-menu-close').addEventListener('click', () => {
            this._toggleStartMenu(false);
        });

        // Power button
        document.getElementById('power-btn').addEventListener('click', () => {
            if (confirm('Shut down Web OS?')) {
                document.body.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100vh;background:#000;color:#fff;font-size:18px;">System halted. Close this tab to exit.</div>';
            }
        });

        // Context menu on desktop
        const desktop = document.getElementById('desktop');
        desktop.addEventListener('contextmenu', (e) => {
            if (e.target === desktop || e.target.closest('#desktop-icons') || e.target === document.getElementById('windows-container')) {
                e.preventDefault();
                this._showContextMenu(e.clientX, e.clientY);
            }
        });

        // Close context menus on click
        document.addEventListener('click', () => {
            this._hideAllFlyouts();
        });

        // Escape key
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this._toggleStartMenu(false);
                this._hideAllFlyouts();
                this._hideContextMenu();
            }
        });

        // Tray
        document.getElementById('tray-icon').addEventListener('click', (e) => {
            e.stopPropagation();
            const tray = document.getElementById('tray-context');
            tray.classList.toggle('hidden');
        });

        document.getElementById('tray-settings').addEventListener('click', () => {
            this._openApp('settings');
            this._hideAllFlyouts();
        });

        document.getElementById('tray-lock').addEventListener('click', () => {
            screen.lock?.();
        });

        // Start screen button
        document.getElementById('start-screen').addEventListener('click', () => {
            if (this.apps.length === 0) return;
            this._openApp(this.apps[0].name);
        });

        // Terminal focus
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('terminal-input') || e.target.closest('.terminal-body')) {
                const terminal = e.target.closest('.terminal');
                if (terminal) {
                    const input = terminal.querySelector('.terminal-input');
                    if (input) input.focus();
                }
            }
        });
    }

    // ===== Context Menu =====

    _showContextMenu(x, y) {
        const menu = document.getElementById('context-menu');
        menu.classList.remove('hidden');
        menu.classList.add('context-menu');

        // Position
        menu.style.left = x + 'px';
        menu.style.top = y + 'px';

        // Adjust if off screen
        requestAnimationFrame(() => {
            const rect = menu.getBoundingClientRect();
            if (rect.right > window.innerWidth) {
                menu.style.left = (x - rect.width) + 'px';
            }
            if (rect.bottom > window.innerHeight - 48) {
                menu.style.top = (y - rect.height) + 'px';
            }
        });

        // Action handlers
        menu.querySelectorAll('.context-item').forEach(item => {
            const handler = (e) => {
                e.stopPropagation();
                this._hideContextMenu();
                const action = item.dataset.action;
                switch (action) {
                    case 'refresh':
                        location.reload();
                        break;
                    case 'open-terminal':
                        this._openApp('terminal');
                        break;
                    case 'open-settings':
                        this._openApp('settings');
                        break;
                    case 'change-bg':
                        this._promptBackground();
                        break;
                }
            };
            item.onclick = handler;
        });
    }

    _hideContextMenu() {
        const menu = document.getElementById('context-menu');
        menu.classList.add('hidden');
        menu.classList.remove('context-menu');
    }

    _hideAllFlyouts() {
        this._toggleStartMenu(false);
        document.getElementById('tray-context').classList.add('hidden');
    }

    async _promptBackground() {
        const color = prompt('Enter hex color for background (e.g., #1a1a2e):', this.settings.bg_color || '#1a1a2e');
        if (color && color.startsWith('#') && color.length === 7) {
            await this._setSetting('bg_color', color);
            this._applySettings();
        }
    }

    // ===== Time =====

    _updateTime() {
        const el = document.getElementById('tray-time');
        if (!el) return;
        const now = new Date();
        el.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '  ' + now.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }

    // ===== Window Management =====

    async _openApp(appName, options = {}) {
        const app = this.apps.find(a => a.name === appName) || {};

        let result;
        try {
            const res = await fetch(`${API_BASE}/apps/open`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ app_id: app.id || 0, title: options.title || null }),
            });
            if (res.ok) {
                result = await res.json();
            }
        } catch (e) {
            console.warn('Failed to open app via API:', e);
            result = {
                window_id: 'win-' + Date.now(),
                app_id: 0,
                title: appName.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
                icon: app.icon || '📱',
                name: app.name,
            };
        }

        const windowId = result.window_id || 'win-' + Date.now();
        const title = options.title || result.title || appName;
        const icon = result.icon || app.icon || '📱';

        this._createWindow(windowId, title, icon, appName, options);
    }

    _createWindow(id, title, icon, appType, options = {}) {
        // Remove existing window if same id
        const existing = document.getElementById('window-' + id);
        if (existing) {
            this._removeWindowContent(id);
        }

        const zIndex = ++this.zIndexCounter;

        const container = document.getElementById('windows-container');

        const winX = options.x ?? (50 + (this.windows.size % 8) * 30);
        const winY = options.y ?? (30 + (this.windows.size % 8) * 25);
        const winW = options.width ?? (options.minWidth ?? 600);
        const winH = options.height ?? (options.minHeight ?? 400);

        const winEl = document.createElement('div');
        winEl.id = 'window-' + id;
        winEl.className = 'window';
        winEl.style.cssText = `
            left: ${winX}px;
            top: ${winY}px;
            width: ${winW}px;
            height: ${winH}px;
            z-index: ${zIndex};
        `;

        winEl.innerHTML = `
            <div class="resize-handle resize-handle-n"></div>
            <div class="resize-handle resize-handle-s"></div>
            <div class="resize-handle resize-handle-e"></div>
            <div class="resize-handle resize-handle-w"></div>
            <div class="resize-handle resize-handle-ne"></div>
            <div class="resize-handle resize-handle-nw"></div>
            <div class="resize-handle resize-handle-se"></div>
            <div class="resize-handle resize-handle-sw"></div>
            <div class="window-header" data-window-id="${id}">
                <div class="window-header-left">
                    <span class="window-icon">${icon}</span>
                    <span class="window-title">${title}</span>
                </div>
                <div class="window-controls">
                    <button class="minimize" title="Minimize">─</button>
                    <button class="maximize" title="Maximize">□</button>
                    <button class="close" title="Close">×</button>
                </div>
            </div>
            <div class="window-content"></div>
        `;

        container.appendChild(winEl);
        this._focusWindow(id);

        // Store window info
        this.windows.set(id, {
            element: winEl,
            title,
            icon,
            appType,
            minimized: false,
            appInfo: options.appInfo || {},
        });

        // Bind events
        this._bindWindowEvents(winEl, id);

        // Add taskbar item
        this._addTaskbarItem(id, title, icon, appType);

        // Render app content
        this._renderAppContent(id, appType, options);
    }

    _bindWindowEvents(winEl, windowId) {
        const header = winEl.querySelector('.window-header');
        const content = winEl.querySelector('.window-content');

        // Focus on click
        winEl.addEventListener('mousedown', () => {
            this._focusWindow(windowId);
        });

        // Drag
        let isDragging = false;
        let dragStartX, dragStartY, winStartX, winStartY;

        header.addEventListener('mousedown', (e) => {
            if (e.target.tagName === 'BUTTON') return;
            if (winEl.classList.contains('minimized')) return;
            isDragging = true;
            const rect = winEl.getBoundingClientRect();
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            winStartX = rect.left;
            winStartY = rect.top;
            e.preventDefault();
        });

        document.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const dx = e.clientX - dragStartX;
            const dy = e.clientY - dragStartY;
            winEl.style.left = (winStartX + dx) + 'px';
            winEl.style.top = (winStartY + dy) + 'px';
            winEl.style.maxWidth = '100%';
            winEl.style.maxHeight = 'calc(100vh - 48px)';
        });

        document.addEventListener('mouseup', () => {
            isDragging = false;
        });

        // Resize
        winEl.querySelectorAll('.resize-handle').forEach(handle => {
            handle.addEventListener('mousedown', (e) => {
                if (winEl.classList.contains('minimized')) return;
                e.preventDefault();
                e.stopPropagation();

                const rect = winEl.getBoundingClientRect();
                const startX = e.clientX;
                const startY = e.clientY;
                const startWidth = rect.width;
                const startHeight = rect.height;
                const startLeft = rect.left;
                const startTop = rect.top;

                const dir = [...handle.classList].find(c => c.startsWith('resize-handle-')).replace('resize-handle-', '');

                isDragging = true;
                const onResize = (e2) => {
                    const dx = e2.clientX - startX;
                    const dy = e2.clientY - startY;

                    let newW = startWidth, newH = startHeight, newL = startLeft, newT = startTop;

                    if (dir.includes('e')) newW = Math.max(300, startWidth + dx);
                    if (dir.includes('w')) { newW = Math.max(300, startWidth - dx); newL = startLeft + dx; }
                    if (dir.includes('s')) newH = Math.max(200, startHeight + dy);
                    if (dir.includes('n')) { newH = Math.max(200, startHeight - dy); newT = startTop + dy; }

                    winEl.style.width = newW + 'px';
                    winEl.style.height = newH + 'px';
                    winEl.style.left = newL + 'px';
                    winEl.style.top = newT + 'px';
                };

                const stopResize = () => {
                    document.removeEventListener('mousemove', onResize);
                    document.removeEventListener('mouseup', stopResize);
                    isDragging = false;
                };

                document.addEventListener('mousemove', onResize);
                document.addEventListener('mouseup', stopResize);
            });
        });

        // Minimize
        winEl.querySelector('.minimize').addEventListener('click', () => {
            this._minimizeWindow(windowId);
        });

        // Maximize/restore
        let isMaximized = false;
        let prevRect = null;
        winEl.querySelector('.maximize').addEventListener('click', () => {
            if (isMaximized) {
                winEl.style.left = prevRect.left;
                winEl.style.top = prevRect.top;
                winEl.style.width = prevRect.width;
                winEl.style.height = prevRect.height;
                isMaximized = false;
            } else {
                prevRect = {
                    left: winEl.style.left,
                    top: winEl.style.top,
                    width: winEl.style.width,
                    height: winEl.style.height,
                };
                winEl.style.left = '0';
                winEl.style.top = '0';
                winEl.style.width = '100%';
                winEl.style.height = '100%';
                isMaximized = true;
            }
        });

        // Close
        winEl.querySelector('.close').addEventListener('click', () => {
            this._closeWindow(windowId);
        });
    }

    _focusWindow(windowId) {
        const id = windowId;
        this.zIndexCounter++;
        this.windows.forEach((win, winId) => {
            const el = win.element;
            if (winId === id) {
                el.style.zIndex = this.zIndexCounter;
                el.classList.add('focused');
                if (win.minimized) {
                    win.minimized = false;
                    el.classList.remove('minimized');
                }
            } else {
                el.classList.remove('focused');
            }
        });
        // Update taskbar
        this._updateTaskbarActive(id);
    }

    _minimizeWindow(windowId) {
        const win = this.windows.get(windowId);
        if (!win) return;
        win.minimized = true;
        win.element.classList.add('minimized');
    }

    _toggleWindow(windowId) {
        const win = this.windows.get(windowId);
        if (!win) return;
        if (win.minimized) {
            this._focusWindow(windowId);
        } else if (win.element.classList.contains('focused')) {
            this._minimizeWindow(windowId);
        } else {
            this._focusWindow(windowId);
        }
    }

    _closeWindow(windowId) {
        const el = document.getElementById('window-' + windowId);
        if (el) el.remove();
        this.windows.delete(windowId);
        this._removeTaskbarItem(windowId);
    }

    _removeWindowContent(windowId) {
        const el = document.getElementById('window-' + windowId);
        if (el) el.remove();
        this.windows.delete(windowId);
    }

    // ===== Taskbar =====

    _addTaskbarItem(windowId, title, icon, appType) {
        const container = document.getElementById('taskbar-apps');

        const item = document.createElement('div');
        item.className = 'taskbar-app active';
        item.dataset.windowId = windowId;
        item.innerHTML = `<span class="app-icon">${icon}</span><span class="app-name">${title}</span>`;

        item.addEventListener('click', () => {
            this._toggleWindow(windowId);
        });

        container.appendChild(item);
    }

    _removeTaskbarItem(windowId) {
        const item = document.querySelector(`.taskbar-app[data-window-id="${windowId}"]`);
        if (item) item.remove();
    }

    _updateTaskbarActive(activeWindowId) {
        document.querySelectorAll('.taskbar-app').forEach(item => {
            item.classList.toggle('active', item.dataset.windowId === activeWindowId);
        });
    }

    // ===== App Content Rendering =====

    _renderAppContent(windowId, appType, options = {}) {
        const winData = this.windows.get(windowId);
        if (!winData) return;
        const content = this.windows.get(windowId).element.querySelector('.window-content');
        if (!content) return;

        switch (appType) {
            case 'file-explorer':
                this._renderFileExplorer(content, windowId, options);
                break;
            case 'terminal':
                this._renderTerminal(content, windowId, options);
                break;
            case 'notepad':
                this._renderNotepad(content, windowId, options);
                break;
            case 'settings':
                this._renderSettings(content, windowId, options);
                break;
            case 'image-viewer':
                this._renderImageViewer(content, windowId, options);
                break;
            case 'minesweeper':
                this._renderMinesweeper(content, windowId, options);
                break;
            case 'browser':
                this._renderBrowser(content, windowId, options);
                break;
            case 'resource-monitor':
                this._renderResourceMonitor(content, windowId, options);
                break;
            default:
                content.innerHTML = `<div class="image-viewer-placeholder"><span class="big-icon">${winData.icon}</span><p>${appType.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())} - Not implemented yet</p></div>`;
        }
    }

    // ===== File Explorer =====

    async _renderFileExplorer(contentEl, windowId) {
        const explorer = document.createElement('div');
        explorer.className = 'file-explorer';
        explorer.innerHTML = `
            <div class="file-explorer-sidebar">
                <div class="sidebar-section-title">Locations</div>
                <div class="sidebar-item active" data-parent-id="0">🏠 Home</div>
                <div class="sidebar-item" data-parent-id="-1">📂 Directories</div>
                <div class="sidebar-section-title" style="margin-top:12px;">Actions</div>
                <div class="sidebar-item" data-action="new-folder">📁 New Folder</div>
                <div class="sidebar-item" data-action="new-file">📄 New File</div>
            </div>
            <div class="file-explorer-main">
                <div class="file-explorer-toolbar">
                    <button class="toolbar-btn" data-action="back">←</button>
                    <button class="toolbar-btn" data-action="up">↑</button>
                    <button class="toolbar-btn" data-action="upload">📤 Upload</button>
                    <button class="toolbar-btn" data-action="download-all">📦 Download</button>
                    <div class="path-display">/</div>
                </div>
                <div class="file-grid"></div>
            </div>
        `;

        // Hidden file input for uploads
        const fileInput = document.createElement('input');
        fileInput.type = 'file';
        fileInput.multiple = true;
        fileInput.style.display = 'none';
        explorer.appendChild(fileInput);

        contentEl.appendChild(explorer);

        const fileGrid = explorer.querySelector('.file-grid');
        const pathDisplay = explorer.querySelector('.path-display');
        let currentParentId = 0;

        const loadDir = async (parentId) => {
            try {
                const res = await fetch(`${API_BASE}/fs/list`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ parent_id: parentId }),
                });
                if (!res.ok) throw new Error('Failed to load');
                const entries = await res.json();
                fileGrid.innerHTML = '';
                currentParentId = parentId;
                pathDisplay.textContent = parentId === 0 ? '/' : `/${entries[0]?.name || '...'}`;

                // Sort: directories first
                entries.sort((a, b) => {
                    if (a.entry_type === 'directory' && b.entry_type !== 'directory') return -1;
                    if (a.entry_type !== 'directory' && b.entry_type === 'directory') return 1;
                    return a.name.localeCompare(b.name);
                });

                // Track selected files for multi-download
        const selectedFiles = new Set();
        let lastClickTime = 0;
        let singleClickAction = null;

        // Render file grid items
        const renderFileItems = () => {
            fileGrid.innerHTML = '';

            entries.forEach(entry => {
                const item = document.createElement('div');
                item.className = 'file-item';
                item.dataset.id = entry.id;
                item.dataset.name = entry.name;
                item.dataset.type = entry.entry_type;
                const icon = entry.entry_type === 'directory' ? '📁' : this._fileIcon(entry.name);
                item.innerHTML = `
                    <input type="checkbox" class="file-checkbox" data-id="${entry.id}" ${selectedFiles.has(entry.id) ? 'checked' : ''}>
                    <span class="file-icon">${icon}</span>
                    <span class="file-name">${entry.name}</span>
                `;

                // Checkbox toggle
                const checkbox = item.querySelector('.file-checkbox');
                checkbox.addEventListener('change', (e) => {
                    e.stopPropagation();
                    if (e.target.checked) {
                        selectedFiles.add(entry.id);
                    } else {
                        selectedFiles.delete(entry.id);
                    }
                });

                // Click handler: single-click opens text/HTML files, double-click opens everything
                item.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (e.target.classList.contains('file-checkbox')) return;
                    const now = Date.now();
                    if (now - lastClickTime < 300) {
                        // Double click
                        clearTimeout(singleClickAction);
                        singleClickAction = null;
                        if (entry.entry_type === 'directory') {
                            loadDir(entry.id);
                        } else {
                            _openFileInWindow(windowId, entry.id);
                        }
                    } else {
                        // Single click - schedule as potential open
                        singleClickAction = setTimeout(() => {
                            singleClickAction = null;
                            // Just focus/hide keyboard, no action for single click on items
                        }, 250);
                    }
                    lastClickTime = now;
                });

                fileGrid.appendChild(item);
            });
        };

        const _openFileInWindow = async (currentWindowId, fileId) => {
            try {
                const res = await fetch(`${API_BASE}/fs/read`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: fileId }),
                });
                if (!res.ok) throw new Error('Failed to read');
                const file = await res.json();
                const ext = file.name.split('.').pop().toLowerCase();
                const isImage = this._isImage(file.name);
                const isPDF = this._isPDF(file.name);
                const isHTML = this._isHTML(file.name);
                const isText = this._isText(file.name);

                if (isImage || isPDF) {
                    // Open in image viewer
                    this._openApp('image-viewer', {
                        title: file.name,
                        icon: this._fileIcon(file.name),
                        content: file.content,
                        filename: file.name,
                        fileType: isImage ? 'image' : 'pdf',
                        width: 800,
                        height: 600,
                    });
                } else if (isHTML) {
                    // Open in notepad with preview
                    this._openApp('notepad', {
                        title: file.name,
                        icon: this._fileIcon(file.name),
                        filename: file.name,
                        content: file.content,
                        fileId: file.id,
                        width: 700,
                        height: 500,
                    });
                } else {
                    // Open text file in notepad
                    this._openApp('notepad', {
                        title: file.name,
                        icon: this._fileIcon(file.name),
                        filename: file.name,
                        content: file.content,
                        fileId: file.id,
                        width: 600,
                        height: 400,
                    });
                }
            } catch (e) {
                console.error('Failed to open file:', e);
            }
        };

        // Download selected files
        const downloadSelected = async () => {
            if (selectedFiles.size === 0) {
                alert('No files selected. Click files to select checkboxes.');
                return;
            }
            for (const id of selectedFiles) {
                try {
                    const res = await fetch(`${API_BASE}/fs/read`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id }),
                    });
                    if (res.ok) {
                        const file = await res.json();
                        // Determine MIME type
                        let mimeType = 'text/plain';
                        const ext = file.name.split('.').pop().toLowerCase();
                        if (['jpg','jpeg','png','gif','webp','bmp'].includes(ext)) mimeType = `image/${ext === 'jpeg' ? 'jpeg' : ext}`;
                        else if (ext === 'pdf') mimeType = 'application/pdf';
                        else if (ext === 'svg') mimeType = 'image/svg+xml';
                        else if (ext === 'html') mimeType = 'text/html';
                        else if (ext === 'css') mimeType = 'text/css';
                        else if (ext === 'js') mimeType = 'application/javascript';

                        this._downloadFile(file.name, file.content, mimeType);
                    }
                } catch (e) {
                    console.error(`Failed to download ${id}:`, e);
                }
            }
        };

        // Download-all button — now downloads ALL files (keeps old behavior)
        explorer.querySelector('[data-action="download-all"]').addEventListener('click', async () => {
            try {
                const res = await fetch(`${API_BASE}/fs/list`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ parent_id: currentParentId }),
                });
                if (!res.ok) throw new Error('Failed to list');
                const entries = await res.json();
                const files = entries.filter(e => e.entry_type !== 'directory');
                if (files.length === 0) {
                    alert('No files in this directory to download.');
                    return;
                }
                // Download first file; for bulk, use the selected download instead
                const file = files[0];
                const res2 = await fetch(`${API_BASE}/fs/read`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ id: file.id }),
                });
                if (res2.ok) {
                    const data = await res2.json();
                    let mimeType = 'text/plain';
                    const ext = data.name.split('.').pop().toLowerCase();
                    if (['jpg','jpeg','png','gif','webp','bmp'].includes(ext)) mimeType = `image/${ext === 'jpeg' ? 'jpeg' : ext}`;
                    else if (ext === 'pdf') mimeType = 'application/pdf';
                    this._downloadFile(data.name, data.content, mimeType);
                }
            } catch (e) {
                console.error('Download failed:', e);
            }
        });

        renderFileItems();
    } catch (e) {
                console.error('Failed to load directory:', e);
                fileGrid.innerHTML = '<p style="padding:20px;color:#f48771;">Failed to load directory</p>';
            }
        };

        // Initialize the file browser
        loadDir(0);

        // Sidebar navigation
        explorer.querySelectorAll('.sidebar-item').forEach(item => {
            item.addEventListener('click', () => {
                explorer.querySelectorAll('.sidebar-item').forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                const action = item.dataset.action;
                if (action === 'new-folder') {
                    const name = prompt('Folder name:', 'New Folder');
                    if (!name) return;
                    this._createEntry(windowId, name, 'directory', 0).then(() => loadDir(currentParentId));
                } else if (action === 'new-file') {
                    const name = prompt('File name:', 'untitled.txt');
                    if (!name) return;
                    this._createEntry(windowId, name, 'file', '', currentParentId).then(() => loadDir(currentParentId));
                } else {
                    const parentId = parseInt(item.dataset.parentId);
                    if (parentId === 0) {
                        loadDir(0);
                    } else if (parentId === -1) {
                        // List directories only
                        this._loadDirectories(fileGrid, pathDisplay);
                    }
                }
            });
        });

        // Toolbar button handlers
        explorer.querySelector('[data-action="back"]').addEventListener('click', () => {
            if (currentParentId === 0) return;
            loadDir(0);
        });

        explorer.querySelector('[data-action="up"]').addEventListener('click', async () => {
            if (currentParentId === 0) return;
            // For home, go to root; for subdirs, go up one level
            try {
                const parentRes = await fetch(`${API_BASE}/fs/list`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ parent_id: 0 }),
                });
                if (parentRes.ok) {
                    // Simple: just reload from root for now
                    loadDir(0);
                }
            } catch (e) {
                console.error('Navigate up failed:', e);
            }
        });

        // Upload button — triggers the hidden file input
        explorer.querySelector('[data-action="upload"]').addEventListener('click', () => {
            fileInput.value = '';
            fileInput.click();
        });

        // Handle file selection and upload
        fileInput.addEventListener('change', async (e) => {
            const files = Array.from(e.target.files);
            if (files.length === 0) return;

            const progressBar = await this._showUploadProgress(explorer, files);

            let successCount = 0;
            let failCount = 0;

            for (const file of files) {
                try {
                    const content = await this._readFileContent(file);
                    const entry = await this._createEntry(windowId, file.name, 'file', content, currentParentId);
                    if (entry) {
                        successCount++;
                        progressBar.update(file.name, 'success');
                    } else {
                        failCount++;
                        progressBar.update(file.name, 'error');
                    }
                } catch (err) {
                    failCount++;
                    progressBar.update(file.name, 'error');
                    console.error(`Failed to upload ${file.name}:`, err);
                }
            }

            setTimeout(() => {
                progressBar.hide();
                loadDir(currentParentId); // Refresh the file grid
            }, 800);
        });

        // Download-all button — download all files in current directory as ZIP
        explorer.querySelector('[data-action="download-all"]').addEventListener('click', async () => {
            try {
                const res = await fetch(`${API_BASE}/fs/list`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ parent_id: currentParentId }),
                });
                if (!res.ok) throw new Error('Failed to list');
                const entries = await res.json();
                const files = entries.filter(e => e.entry_type !== 'directory');
                if (files.length === 0) {
                    alert('No files in this directory to download.');
                    return;
                }

                for (const file of files) {
                    try {
                        const res2 = await fetch(`${API_BASE}/fs/read`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: file.id }),
                        });
                        if (res2.ok) {
                            const data = await res2.json();
                            this._downloadFile(data.name, data.content || '', 'text/plain');
                        }
                    } catch (e) {
                        console.error(`Failed to download ${file.name}:`, e);
                    }
                }
            } catch (e) {
                console.error('Download all failed:', e);
            }
        });

        loadDir(0);
    }

    // ===== File Upload Helpers =====

    _readFileContent(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            const ext = file.name.split('.').pop().toLowerCase();
            const isText = ['txt','md','js','ts','html','css','json','py','rs','sh','log','yaml','yml','xml','csv','svg','sql','ini','cfg','conf','toml','env','bat','ps1','dockerfile','makefile','gitignore','dockerignore','prettierrc','eslintrc','editorconfig','bashrc','zshrc','profile','bash_profile','bash_logout','npmrc','gitconfig','gitattributes'].includes(ext);
            if (isText) {
                reader.readAsText(file, 'UTF-8');
            } else {
                reader.readAsDataURL(file);
            }
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
        });
    }

    async _createEntry(windowId, name, entryType, content, parentId) {
        try {
            const res = await fetch(`${API_BASE}/fs/create`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    parent_id: parentId ?? 0,
                    name,
                    entry_type: entryType,
                    content: entryType === 'file' ? content : '',
                    size: entryType === 'file' ? (content?.length ?? 0) : 0,
                }),
            });
            if (!res.ok) throw new Error('Create failed');
            const entry = await res.json();
            return entry;
        } catch (e) {
            console.error(`Failed to create ${name}:`, e);
            return null;
        }
    }

    _downloadFile(name, content, mimeType = 'text/plain') {
        let blob;
        if (content && content.startsWith('data:')) {
            // Base64 data URL — decode to blob
            const [header, base64] = content.split(',');
            const type = header.match(/data:([^;]+)/)?.[1] || mimeType;
            const binary = atob(base64);
            const array = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) {
                array[i] = binary.charCodeAt(i);
            }
            blob = new Blob([array], { type });
        } else {
            blob = new Blob([content], { type: mimeType });
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
    }

    _isImage(name) {
        const ext = name.split('.').pop().toLowerCase();
        return ['jpg','jpeg','png','gif','svg','webp','bmp','ico','tiff'].includes(ext);
    }

    _isPDF(name) {
        return name.split('.').pop().toLowerCase() === 'pdf';
    }

    _isHTML(name) {
        const ext = name.split('.').pop().toLowerCase();
        return ['html','htm','css','xml','svg'].includes(ext);
    }

    _isText(name) {
        const ext = name.split('.').pop().toLowerCase();
        return ['txt','md','js','ts','jsx','tsx','py','rs','json','sh','sql','log','csv','yaml','yml','toml','ini','cfg','conf','bat','ps1','dockerfile','gitignore','env'].includes(ext);
    }

    _showUploadProgress(explorer, files) {
        // Create a floating progress bar in the explorer
        const progress = document.createElement('div');
        progress.style.cssText = `
            position: absolute; bottom: 12px; left: 12px; right: 12px;
            background: rgba(15, 15, 35, 0.9); backdrop-filter: blur(12px);
            border: 1px solid rgba(255,255,255,0.1); border-radius: 10px;
            padding: 12px 16px; z-index: 100; font-size: 13px;
            color: var(--text-color); max-height: 200px; overflow-y: auto;
            box-shadow: 0 8px 32px rgba(0,0,0,0.4);
        `;

        const header = document.createElement('div');
        header.style.cssText = 'font-weight: 600; margin-bottom: 8px;';
        header.textContent = `Uploading ${files.length} file${files.length > 1 ? 's' : ''}...`;
        progress.appendChild(header);

        const list = document.createElement('div');
        list.style.cssText = 'font-size: 12px; color: var(--text-dim); line-height: 1.6;';
        progress.appendChild(list);

        explorer.style.position = 'relative';
        explorer.appendChild(progress);

        return {
            update(fileName, status) {
                const icon = status === 'success' ? '✅' : '❌';
                list.innerHTML += `<div>${icon} ${fileName}</div>`;
                progress.scrollTop = progress.scrollHeight;
            },
            hide() {
                progress.style.opacity = '0';
                progress.style.transition = 'opacity 0.4s';
                setTimeout(() => progress.remove(), 400);
            },
        };
    }

    async _navigateUp(fileGrid, pathDisplay, loadDir) {
        // Navigate up in directory tree by going back to root
        // A proper implementation would track directory stack per window
        loadDir(0);
    }

    async _loadDirectories(fileGrid, pathDisplay) {
        try {
            const res = await fetch(`${API_BASE}/fs/list`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parent_id: 0 }),
            });
            if (!res.ok) throw new Error('Failed');
            const entries = await res.json();
            const dirs = entries.filter(e => e.entry_type === 'directory');
            fileGrid.innerHTML = '';
            pathDisplay.textContent = '/';

            dirs.forEach(entry => {
                const item = document.createElement('div');
                item.className = 'file-item';
                item.innerHTML = `<span class="file-icon">📁</span><span class="file-name">${entry.name}</span>`;
                item.addEventListener('dblclick', async () => {
                    try {
                        const res = await fetch(`${API_BASE}/fs/list`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ parent_id: entry.id }),
                        });
                        if (res.ok) {
                            const subEntries = await res.json();
                            fileGrid.innerHTML = '';
                            pathDisplay.textContent = `/${entry.name}`;
                            subEntries.sort((a, b) => {
                                if (a.entry_type === 'directory' && b.entry_type !== 'directory') return -1;
                                return a.name.localeCompare(b.name);
                            });
                            subEntries.forEach(subEntry => {
                                const subItem = document.createElement('div');
                                subItem.className = 'file-item';
                                const icon = subEntry.entry_type === 'directory' ? '📁' : this._fileIcon(subEntry.name);
                                subItem.innerHTML = `<span class="file-icon">${icon}</span><span class="file-name">${subEntry.name}</span>`;
                                subItem.addEventListener('dblclick', async () => {
                                    if (subEntry.entry_type === 'directory') {
                                        this._loadDirectoriesSub(fileGrid, pathDisplay, subEntry.id, subEntry.name);
                                    }
                                });
                                fileGrid.appendChild(subItem);
                            });
                        }
                    } catch (e) {
                        console.error('Failed to load subdirectory:', e);
                    }
                });
                fileGrid.appendChild(item);
            });

            // Add back navigation
            const backItem = document.createElement('div');
            backItem.className = 'file-item';
            backItem.innerHTML = `<span class="file-icon">↩️</span><span class="file-name">Back to Home</span>`;
            backItem.addEventListener('dblclick', () => {
                this._renderFileExplorer(document.getElementById('windows-container')?.querySelector(`[data-window-id="${pathDisplay.getAttribute('data-wid')}"]`), '');
            });
            fileGrid.prepend(backItem);
        } catch (e) {
            console.error('Failed to load directories:', e);
        }
    }

    async _loadDirectoriesSub(fileGrid, pathDisplay, parentId, parentName) {
        try {
            const res = await fetch(`${API_BASE}/fs/list`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ parent_id: parentId }),
            });
            if (!res.ok) throw new Error('Failed');
            const entries = await res.json();
            fileGrid.innerHTML = '';
            pathDisplay.textContent = `/${parentName}`;

            entries.sort((a, b) => {
                if (a.entry_type === 'directory' && b.entry_type !== 'directory') return -1;
                return a.name.localeCompare(b.name);
            });

            entries.forEach(entry => {
                const item = document.createElement('div');
                item.className = 'file-item';
                const icon = entry.entry_type === 'directory' ? '📁' : this._fileIcon(entry.name);
                item.innerHTML = `<span class="file-icon">${icon}</span><span class="file-name">${entry.name}</span>`;
                item.addEventListener('dblclick', async () => {
                    if (entry.entry_type === 'directory') {
                        this._loadDirectoriesSub(fileGrid, pathDisplay, entry.id, parentName + '/' + entry.name);
                    } else {
                        // Smart open: images/PDFs in viewer, HTML/CSS in notepad with preview, text in notepad
                        try {
                            const res = await fetch(`${API_BASE}/fs/read`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ id: entry.id }),
                            });
                            if (res.ok) {
                                const file = await res.json();
                                const isImg = this._isImage(file.name);
                                const isPDF = this._isPDF(file.name);
                                const isHTML = this._isHTML(file.name);
                                if (isImg || isPDF) {
                                    this._openApp('image-viewer', {
                                        title: file.name, icon: this._fileIcon(file.name),
                                        content: file.content, filename: file.name,
                                        fileType: isImg ? 'image' : 'pdf',
                                        width: 800, height: 600,
                                    });
                                } else {
                                    this._openApp('notepad', {
                                        title: file.name, icon: this._fileIcon(file.name),
                                        filename: file.name, content: file.content,
                                        fileId: file.id,
                                        width: 700, height: 500,
                                    });
                                }
                            }
                        } catch (e) {
                            console.error('Failed to read file:', e);
                        }
                    }
                });
                fileGrid.appendChild(item);
            });
        } catch (e) {
            console.error('Failed to load:', e);
        }
    }

    _fileIcon(name) {
        const ext = name.split('.').pop().toLowerCase();
        const icons = {
            // Text / source
            txt: '📄', md: '📄', log: '📝',
            // Code
            js: '📜', ts: '📜', jsx: '⚛️', tsx: '⚛️', py: '🐍', rs: '🦀', sh: '⚙️',
            html: '🌐', css: '🎨', json: '📋', xml: '📋', yaml: '📋', yml: '📋',
            sql: '🗃️', ini: '⚙️', cfg: '⚙️', conf: '⚙️', toml: '⚙️',
            // Images
            jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', svg: '🎨', webp: '🖼️', bmp: '🖼️', ico: '🖼️', tiff: '🖼️',
            // Documents
            pdf: '📕', doc: '📘', docx: '📘', xls: '📗', xlsx: '📗', ppt: '📙', pptx: '📙',
            // Archives
            zip: '📦', tar: '📦', gz: '📦', rar: '📦', '7z': '📦', bz2: '📦',
            // Media
            mp3: '🎵', wav: '🎵', ogg: '🎵', flac: '🎵', aac: '🎵', m4a: '🎵',
            mp4: '🎬', avi: '🎬', mkv: '🎬', mov: '🎬', webm: '🎬', wmv: '🎬',
            // Config
            env: '🔒', dockerfile: '🐳', makefile: '🛠️', gitignore: '🚫',
        };
        return icons[ext] || '📄';
    }

    _openNotepad(windowId, filename, content) {
        const win = this.windows.get(windowId);
        if (!win) return;
        win.appType = 'notepad';
        this._renderNotepad(win.element.querySelector('.window-content'), windowId, { filename, content, readOnly: true });
    }

    // ===== File Operations via Drag/Drop =====

    // ===== Terminal =====

    _renderTerminal(contentEl, windowId, options = {}) {
        const term = document.createElement('div');
        term.className = 'terminal';

        term.innerHTML = `
            <div class="terminal-header">
                <span>Web OS Terminal</span>
            </div>
            <div class="terminal-body" data-window-id="${windowId}">
                <div class="terminal-line success">Web OS Terminal v0.2.0</div>
                <div class="terminal-line" style="color:var(--text-dim);">Type 'help' for available commands.</div>
                <div class="terminal-line"> </div>
            </div>
        `;

        contentEl.appendChild(term);
        const body = term.querySelector('.terminal-body');

        const addLine = (text, className = '') => {
            const line = document.createElement('div');
            line.className = `terminal-line ${className}`;
            line.textContent = text;
            body.insertBefore(line, body.lastElementChild);
            body.scrollTop = body.scrollHeight;
        };

        const addOutput = (text) => {
            const line = document.createElement('div');
            line.className = 'terminal-line terminal-output';
            line.innerHTML = text.replace(/\n/g, '<br>') || '&nbsp;';
            body.insertBefore(line, body.lastElementChild);
            body.scrollTop = body.scrollHeight;
        };

        const createInputLine = () => {
            const inputLine = document.createElement('div');
            inputLine.className = 'terminal-input-line';
            inputLine.innerHTML = `
                <span class="terminal-prompt">user@webos:~$</span>
                <input type="text" class="terminal-input" autocomplete="off" spellcheck="false">
            `;
            body.appendChild(inputLine);
            const input = inputLine.querySelector('.terminal-input');
            input.focus();
            return { inputLine, input };
        };

        // Initialize the first input line
        createInputLine();

        // Debounce flag — prevents duplicate command processing during async commands
        let processingCommand = false;

        // Event delegation: listen on the body for all keydown events
        // This works for ANY input, including ones created after initialization
        body.addEventListener('keydown', async (e) => {
            const input = e.target.closest('.terminal-input');
            if (!input) return;
            if (e.key !== 'Enter') return;
            e.preventDefault();
            e.stopPropagation();

            // Debounce: skip if already processing a command
            if (processingCommand) return;
            processingCommand = true;

            const val = input.value;
            // Clear this input's value
            input.value = '';

            // Show the command that was typed
            const cmdLine = document.createElement('div');
            cmdLine.className = 'terminal-line';
            cmdLine.innerHTML = `<span class="terminal-prompt">user@webos:~$</span> ${this._escapeHtml(val)}`;
            body.insertBefore(cmdLine, body.lastElementChild);

            if (val.trim() === 'exit') {
                addLine('Goodbye!');
                setTimeout(() => {
                    const winEl = document.getElementById('window-' + windowId);
                    if (winEl) {
                        winEl.classList.add('minimized');
                        setTimeout(() => this._closeWindow(windowId), 200);
                    }
                }, 500);
                processingCommand = false;
                return;
            }

            // Process command
            await handleCommand(val.trim());

            // Create a new input line
            createInputLine();

            // Release debounce lock
            processingCommand = false;
        });

        const commands = {
            help: () => {
                addOutput(`Available commands:<br>
  <span style="color:#569cd6">help</span>        Show this help<br>
  <span style="color:#569cd6">clear</span>       Clear terminal<br>
  <span style="color:#569cd6">ls</span>          List files (API sync)<br>
  <span style="color:#569cd6">cat &lt;file&gt;</span>  Read a file<br>
  <span style="color:#569cd6">echo &lt;text&gt;</span> Print text<br>
  <span style="color:#569cd6">pwd</span>         Show current path<br>
  <span style="color:#569cd6">date</span>        Current date/time<br>
  <span style="color:#569cd6">whoami</span>      Show user<br>
  <span style="color:#569cd5">uname</span>       System info<br>
  <span style="color:#569cd6">open &lt;app&gt;</span>  Open an app<br>
  <span style="color:#569cd6">settings</span>    Show settings<br>
  <span style="color:#569cd6">theme &lt;theme&gt;</span> Set theme (dark/light)<br>
  <span style="color:#569cd6">exit</span>        Close terminal
`);
            },
            clear: () => {
                // Remove all children before the LAST input-line (the active one)
                const inputLines = body.querySelectorAll('.terminal-input-line');
                const lastInputLine = inputLines[inputLines.length - 1];
                // Keep all input-lines, only remove output lines
                const children = Array.from(body.children);
                children.forEach(child => {
                    if (child.classList.contains('terminal-line')) {
                        body.removeChild(child);
                    }
                });
            },
            pwd: () => addOutput('/home/user'),
            ls: async () => {
                try {
                    const res = await fetch(`${API_BASE}/fs/list`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ parent_id: 0 }),
                    });
                    if (res.ok) {
                        const entries = await res.json();
                        entries.sort((a, b) => a.name.localeCompare(b.name));
                        addOutput(entries.map(e =>
                            e.entry_type === 'directory' ? `📁 <span style="color:#569cd6">${e.name}</span>` : `  ${e.name}`
                        ).join('\n'));
                    }
                } catch (e) {
                    addOutput('Error listing files', 'error');
                }
            },
            date: () => addOutput(new Date().toString()),
            whoami: () => addOutput('user'),
            uname: () => addOutput('WebOS 0.2.0 x86_64 Browser/JS (Linux-like)'),
            settings: async () => {
                try {
                    const res = await fetch(`${API_BASE}/settings/get`);
                    if (res.ok) {
                        const data = await res.json();
                        addOutput(data.items.map(s => `  ${s.key} = ${s.value}`).join('\n'));
                    }
                } catch (e) {
                    addOutput('Error reading settings', 'error');
                }
            },
            exit: () => {
                // Just close the terminal window - handled by app
            },
        };

        const handleCommand = async (cmdRaw) => {
            const cmd = cmdRaw.trim();
            if (!cmd) return;

            if (cmd === 'theme dark') {
                await this._setSetting('theme', 'dark');
                addOutput('Theme set to dark');
                return;
            }
            if (cmd === 'theme light') {
                await this._setSetting('theme', 'light');
                addOutput('Theme set to light');
                return;
            }
            if (cmd.startsWith('theme ')) {
                await this._setSetting('theme', cmd.replace('theme ', ''));
                return;
            }

            if (cmd.startsWith('open ')) {
                const appName = cmd.replace('open ', '').toLowerCase().replace(' ', '-');
                this._openApp(appName);
                return;
            }

            if (commands[cmd.split(' ')[0]]) {
                if (cmd.startsWith('cat ')) {
                    const fileName = cmd.split(' ').slice(1).join(' ');
                    try {
                        const res = await fetch(`${API_BASE}/fs/list`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ parent_id: 0 }),
                        });
                        if (res.ok) {
                            const entries = await res.json();
                            const target = entries.find(e => e.name === fileName);
                            if (target) {
                                const readRes = await fetch(`${API_BASE}/fs/read`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ id: target.id }),
                                });
                                if (readRes.ok) {
                                    const file = await readRes.json();
                                    addOutput(file.content || '(empty file)');
                                }
                            } else {
                                addOutput(`cat: ${fileName}: No such file`, 'error');
                            }
                        }
                    } catch (e) {
                        addOutput('Error reading file', 'error');
                    }
                } else if (cmd.startsWith('echo ')) {
                    addOutput(cmd.slice(5));
                } else {
                    await commands[cmd.split(' ')[0]]();
                }
            } else {
                addOutput(`Command not found: ${cmd.split(' ')[0]}`, 'error');
                addOutput("Type 'help' for available commands.");
            }
        };
    }

    // ===== Settings App =====

    async _renderSettings(contentEl) {
        const settingsDiv = document.createElement('div');
        settingsDiv.className = 'settings-app';

        settingsDiv.innerHTML = `
            <div class="settings-title">System Settings</div>

            <div class="settings-category">
                <h3>Appearance</h3>
                <div class="settings-option">
                    <label for="bg-color">Background Color</label>
                    <input type="color" id="bg-color" value="${this.settings.bg_color || '#1a1a2e'}">
                </div>
                <div class="settings-option">
                    <label for="accent-color">Accent Color</label>
                    <input type="text" id="accent-color" value="${this.settings.accent_color || '#0f3460'}" style="width:100px;padding:6px 10px;background:rgba(0,0,0,0.3);border:1px solid var(--window-border);border-radius:4px;color:var(--text-color);font-size:13px;">
                </div>
                <div class="settings-option">
                    <label for="theme-select">Theme</label>
                    <select id="theme-select">
                        <option value="dark" ${this.settings.theme === 'dark' ? 'selected' : ''}>Dark</option>
                        <option value="light" ${this.settings.theme === 'light' ? 'selected' : ''}>Light</option>
                    </select>
                </div>
            </div>

            <div class="settings-category">
                <h3>Information</h3>
                <div class="settings-option">
                    <label>System</label>
                    <span style="color:var(--text-dim);font-size:13px;">Web OS v0.1.0</span>
                </div>
                <div class="settings-option">
                    <label>Runtime</label>
                    <span style="color:var(--text-dim);font-size:13px;">Linux-like / Browser</span>
                </div>
            </div>
        `;

        contentEl.appendChild(settingsDiv);

        // Bind events
        settingsDiv.querySelector('#bg-color').addEventListener('change', async (e) => {
            await this._setSetting('bg_color', e.target.value);
            this._applySettings();
        });

        settingsDiv.querySelector('#accent-color').addEventListener('change', async (e) => {
            await this._setSetting('accent_color', e.target.value);
            this._applySettings();
        });

        settingsDiv.querySelector('#theme-select').addEventListener('change', async (e) => {
            await this._setSetting('theme', e.target.value);
            if (e.target.value === 'light') {
                this._applySettings();
            } else {
                const root = document.documentElement.style;
                root.removeProperty('--bg-color');
            }
        });
    }

    async _setSetting(key, value) {
        try {
            const res = await fetch(`${API_BASE}/settings/set`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ key, value }),
            });
            if (res.ok) {
                await res.json();
                this.settingsCache[key] = value;
            }
        } catch (e) {
            console.error('Failed to set setting:', e);
        }
    }

    // ===== Notepad =====

    _renderNotepad(contentEl, windowId, options = {}) {
        const filename = options.filename || 'Untitled';
        const content = options.content || '';
        const readOnly = options.readOnly || false;

        const isHTML = this._isHTML(filename);
        const isText = this._isText(filename);

        let toolbarHTML = `
            <button class="notepad-btn" data-action="new">📄 New</button>
            <button class="notepad-btn" data-action="save">💾 Save</button>
            <button class="notepad-btn" data-action="save-as">💾 Save As</button>
        `;
        let editorHTML = `<textarea class="notepad-textarea" spellcheck="false" placeholder="Start typing...">${this._escapeHtml(content)}</textarea>`;
        let bodyHTML = `<div class="notepad-statusbar"><span class="filename">${filename}</span><span style="float:right" class="char-count">${(content||'').length} characters</span></div>`;

        if (isHTML) {
            toolbarHTML += `
                <button class="notepad-btn viewer-toggle" data-action="preview">👁️ Preview</button>
                <button class="notepad-btn viewer-toggle" data-action="source">📝 Source</button>
            `;
            editorHTML = `
                <iframe class="notepad-preview" sandbox="allow-scripts allow-same-origin" style="width:100%;height:100%;border:none;background:#fff;"></iframe>
                <textarea class="notepad-textarea" spellcheck="false" placeholder="Start typing...">${this._escapeHtml(content)}</textarea>
            `;
            bodyHTML = `
                <div class="notepad-statusbar">
                    <span class="filename">${filename}</span>
                    <span style="float:right" class="char-count">${(content||'').length} characters</span>
                </div>
            `;
        }

        const notepad = document.createElement('div');
        notepad.className = 'notepad-app';
        notepad.innerHTML = `
            <div class="notepad-toolbar">${toolbarHTML}</div>
            <div class="notepad-editor">${editorHTML}</div>
            ${bodyHTML}
        `;

        contentEl.appendChild(notepad);

        const textarea = notepad.querySelector('.notepad-textarea');
        const previewFrame = notepad.querySelector('.notepad-preview');
        const filenameSpan = notepad.querySelector('.filename');
        const charCount = notepad.querySelector('.char-count');

        let currentFileId = options.fileId || null;

        if (textarea) {
            textarea.addEventListener('input', () => {
                charCount.textContent = textarea.value.length + ' characters';
                // Update preview if HTML file
                if (previewFrame && !textarea.classList.contains('source-only')) {
                    try {
                        const blob = new Blob([textarea.value], { type: 'text/html' });
                        const blobUrl = URL.createObjectURL(blob);
                        previewFrame.src = blobUrl;
                    } catch(e) {}
                }
            });
        }

        if (isHTML && previewFrame) {
            // Show preview by default
            const blob = new Blob([content], { type: 'text/html' });
            const blobUrl = URL.createObjectURL(blob);
            previewFrame.src = blobUrl;

            // Set preview as visible by default
            notepad.querySelector('.notepad-editor iframe').style.display = 'block';
            notepad.querySelector('.notepad-textarea').style.display = 'none';

            // Toggle between preview and source
            notepad.querySelector('[data-action="preview"]').addEventListener('click', () => {
                previewFrame.style.display = 'block';
                if (textarea) textarea.style.display = 'none';
            });
            notepad.querySelector('[data-action="source"]').addEventListener('click', () => {
                previewFrame.style.display = 'none';
                if (textarea) textarea.style.display = 'block';
                if (textarea) textarea.focus();
            });

            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        }

        notepad.querySelector('[data-action="new"]').addEventListener('click', () => {
            if (textarea) { textarea.value = ''; charCount.textContent = '0 characters'; }
            filenameSpan.textContent = 'Untitled';
            currentFileId = null;
        });

        notepad.querySelector('[data-action="save"]').addEventListener('click', async () => {
            if (currentFileId && textarea) {
                try {
                    const res = await fetch(`${API_BASE}/fs/write`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: currentFileId, content: textarea.value }),
                    });
                    if (res.ok) {
                        charCount.textContent = 'Saved!';
                    }
                } catch (e) {
                    console.error('Failed to save:', e);
                }
            }
        });

        notepad.querySelector('[data-action="save-as"]').addEventListener('click', () => {
            const name = prompt('File name:', filenameSpan.textContent);
            if (!name) return;
            (async () => {
                try {
                    const res = await fetch(`${API_BASE}/fs/create`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            parent_id: 0,
                            name,
                            entry_type: 'file',
                            content: textarea?.value || content,
                            size: (textarea?.value || content).length,
                        }),
                    });
                    if (res.ok) {
                        const entry = await res.json();
                        currentFileId = entry.id;
                        filenameSpan.textContent = name;
                        charCount.textContent = 'Saved!';
                    }
                } catch (e) {
                    console.error('Failed to save as:', e);
                }
            })();
        });
    }

    _escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // ===== Image / File Viewer =====

    _renderImageViewer(contentEl, windowId, options = {}) {
        const fileContent = options.content || '';
        const fileName = options.filename || '';
        const fileType = options.fileType || 'image'; // 'image', 'pdf', 'html', 'text'

        const viewer = document.createElement('div');
        viewer.className = 'file-viewer';

        if (fileType === 'image') {
            viewer.innerHTML = `
                <div class="file-viewer-header">
                    <span class="file-viewer-title">${fileName}</span>
                </div>
                <div class="file-viewer-body">
                    <img src="${fileContent}" alt="${fileName}" style="max-width:100%;max-height:100%;object-fit:contain;display:block;margin:0 auto;">
                </div>
            `;
        } else if (fileType === 'pdf') {
            viewer.innerHTML = `
                <div class="file-viewer-header">
                    <span class="file-viewer-title">${fileName}</span>
                </div>
                <div class="file-viewer-body">
                    <iframe src="${fileContent}" style="width:100%;height:100%;border:none;"></iframe>
                </div>
            `;
        } else if (fileType === 'html') {
            viewer.innerHTML = `
                <div class="file-viewer-header">
                    <span class="file-viewer-title">${fileName}</span>
                </div>
                <div class="file-viewer-tabs">
                    <button class="viewer-tab active" data-tab="preview">👁️ Preview</button>
                    <button class="viewer-tab" data-tab="source">📝 Source</button>
                </div>
                <div class="file-viewer-body">
                    <iframe class="viewer-preview" sandbox="allow-scripts allow-same-origin" style="width:100%;height:100%;border:none;background:#fff;"></iframe>
                    <textarea class="viewer-source" spellcheck="false" style="display:none;width:100%;height:100%;padding:12px;background:transparent;border:none;color:var(--text-color);font-family:'Fira Code',monospace;font-size:13px;resize:none;line-height:1.6;tab-size:4;"></textarea>
                </div>
            `;

            // Set up preview iframe with blob URL
            const blob = new Blob([fileContent], { type: 'text/html' });
            const blobUrl = URL.createObjectURL(blob);
            viewer.querySelector('.viewer-preview').src = blobUrl;
            viewer.querySelector('.viewer-source').value = fileContent;

            // Tab switching
            viewer.querySelectorAll('.viewer-tab').forEach(tab => {
                tab.addEventListener('click', () => {
                    viewer.querySelectorAll('.viewer-tab').forEach(t => t.classList.remove('active'));
                    tab.classList.add('active');
                    const target = tab.dataset.tab;
                    viewer.querySelector('.viewer-preview').style.display = target === 'preview' ? 'block' : 'none';
                    viewer.querySelector('.viewer-source').style.display = target === 'source' ? 'block' : 'none';
                });
            });

            // Clean up blob URL when window closes
            setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
        } else {
            // Text file viewer
            viewer.innerHTML = `
                <div class="file-viewer-header">
                    <span class="file-viewer-title">${fileName}</span>
                </div>
                <div class="file-viewer-body">
                    <pre style="white-space:pre-wrap;word-break:break-word;padding:16px;font-family:'Fira Code',monospace;font-size:13px;line-height:1.6;color:var(--text-color);height:100%;overflow:auto;"></pre>
                </div>
            `;
            viewer.querySelector('pre').textContent = fileContent || '(empty file)';
        }

        contentEl.appendChild(viewer);
    }

    // ===== Browser App =====

    _renderBrowser(contentEl, windowId, options = {}) {
        const browserDiv = document.createElement('div');
        browserDiv.className = 'browser-app';
        browserDiv.innerHTML = `
            <div class="browser-toolbar">
                <button class="browser-btn browser-back" title="Back">◀</button>
                <button class="browser-btn browser-fwd" title="Forward">▶</button>
                <button class="browser-btn browser-reload" title="Reload">🔄</button>
                <button class="browser-btn browser-home" title="Home">🏠</button>
                <input type="text" class="browser-url" placeholder="Enter URL (e.g. https://example.com)" value="${options.url || 'https://www.google.com'}" spellcheck="false" autocomplete="off">
                <button class="browser-btn browser-go" title="Go">→</button>
            </div>
            <div class="browser-frame-container">
                <iframe class="browser-frame" sandbox="allow-same-origin allow-scripts allow-popups allow-forms allow-navigation allow-modals" src="${options.url || 'https://www.google.com'}"></iframe>
            </div>
            <div class="browser-statusbar">
                <span class="browser-status-text">Ready</span>
            </div>
        `;

        contentEl.appendChild(browserDiv);

        const urlInput = browserDiv.querySelector('.browser-url');
        const frame = browserDiv.querySelector('.browser-frame');
        const statusText = browserDiv.querySelector('.browser-status-text');
        let navigateCount = 0;
        let maxRedirects = 10;

        const navigate = (url) => {
            if (!url) return;
            // Ensure protocol
            if (!url.startsWith('http://') && !url.startsWith('https://')) {
                url = 'https://' + url;
            }
            urlInput.value = url;
            statusText.textContent = 'Loading...';
            frame.src = url;
            navigateCount++;
            if (navigateCount > maxRedirects) {
                statusText.textContent = 'Error: Too many redirects';
            }
        };

        // Go button
        browserDiv.querySelector('.browser-go').addEventListener('click', () => {
            navigate(urlInput.value.trim());
        });

        // Enter key on URL input
        urlInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                navigate(urlInput.value.trim());
            }
        });

        // Back button
        browserDiv.querySelector('.browser-back').addEventListener('click', () => {
            try { frame.contentWindow.history.back(); } catch(e) { statusText.textContent = 'Cannot navigate back (cross-origin)'; }
        });

        // Forward button
        browserDiv.querySelector('.browser-fwd').addEventListener('click', () => {
            try { frame.contentWindow.history.forward(); } catch(e) { statusText.textContent = 'Cannot navigate forward (cross-origin)'; }
        });

        // Reload button
        browserDiv.querySelector('.browser-reload').addEventListener('click', () => {
            try { frame.contentWindow.location.reload(); } catch(e) { frame.src = frame.src; }
        });

        // Home button
        browserDiv.querySelector('.browser-home').addEventListener('click', () => {
            navigate('https://www.google.com');
        });

        // Frame load events
        frame.addEventListener('load', () => {
            try {
                statusText.textContent = frame.contentWindow.document?.title || frame.src;
            } catch(e) {
                statusText.textContent = frame.src || 'Loaded';
            }
        });

        frame.addEventListener('error', () => {
            statusText.textContent = 'Failed to load page';
        });

        // Focus URL bar on double-click
        urlInput.addEventListener('dblclick', () => {
            urlInput.select();
        });
    }

    // ===== Resource Monitor App =====

    _renderResourceMonitor(contentEl, windowId, options = {}) {
        const monitorDiv = document.createElement('div');
        monitorDiv.className = 'resource-monitor';
        monitorDiv.innerHTML = `
            <div class="monitor-header">
                <span class="monitor-title">📊 System Resource Monitor</span>
                <span class="monitor-uptime"></span>
            </div>
            <div class="monitor-grid">
                <!-- CPU Card -->
                <div class="monitor-card">
                    <div class="card-header">
                        <span class="card-icon">🔲</span>
                        <span class="card-label">CPU</span>
                        <span class="card-value card-cpu-value">0%</span>
                    </div>
                    <div class="card-body">
                        <div class="usage-bar-bg"><div class="usage-bar-fill usage-bar-cpu" style="width:0%"></div></div>
                        <div class="card-details">
                            <span class="detail-item">Cores: <strong class="cpu-cores">0</strong></span>
                        </div>
                    </div>
                </div>

                <!-- RAM Card -->
                <div class="monitor-card">
                    <div class="card-header">
                        <span class="card-icon">💾</span>
                        <span class="card-label">Memory</span>
                        <span class="card-value card-ram-value">0 MB</span>
                    </div>
                    <div class="card-body">
                        <div class="usage-bar-bg"><div class="usage-bar-fill usage-bar-ram" style="width:0%"></div></div>
                        <div class="card-details">
                            <span class="detail-item">Used: <strong class="ram-used">0 / 0</strong> MB</span>
                        </div>
                    </div>
                </div>

                <!-- Swap Card -->
                <div class="monitor-card">
                    <div class="card-header">
                        <span class="card-icon">🔄</span>
                        <span class="card-label">Swap</span>
                        <span class="card-value card-swap-value">0 MB</span>
                    </div>
                    <div class="card-body">
                        <div class="usage-bar-bg"><div class="usage-bar-fill usage-bar-swap" style="width:0%"></div></div>
                        <div class="card-details">
                            <span class="detail-item">Used: <strong class="swap-used">0 / 0</strong> MB</span>
                        </div>
                    </div>
                </div>

                <!-- Disk Card -->
                <div class="monitor-card card-disk">
                    <div class="card-header">
                        <span class="card-icon">💿</span>
                        <span class="card-label">Disk</span>
                    </div>
                    <div class="card-body">
                        <div class="disk-list"></div>
                    </div>
                </div>
            </div>

            <!-- History Chart -->
            <div class="monitor-chart-section">
                <div class="chart-header">
                    <span>CPU History</span>
                    <span class="chart-values">
                        <span class="chart-cpu-val" style="color:#4fc3f7">0%</span>
                    </span>
                </div>
                <canvas id="resource-chart" height="120"></canvas>
            </div>
        `;

        contentEl.appendChild(monitorDiv);

        const cpuValue = monitorDiv.querySelector('.card-cpu-value');
        const ramValue = monitorDiv.querySelector('.card-ram-value');
        const swapValue = monitorDiv.querySelector('.card-swap-value');
        const cpuCores = monitorDiv.querySelector('.cpu-cores');
        const ramUsed = monitorDiv.querySelector('.ram-used');
        const swapUsedEl = monitorDiv.querySelector('.swap-used');
        const uptimeEl = monitorDiv.querySelector('.monitor-uptime');
        const diskList = monitorDiv.querySelector('.disk-list');
        const cpuBar = monitorDiv.querySelector('.usage-bar-cpu');
        const ramBar = monitorDiv.querySelector('.usage-bar-ram');
        const swapBar = monitorDiv.querySelector('.usage-bar-swap');
        const chartCanvas = monitorDiv.querySelector('#resource-chart');
        const chartCpuVal = monitorDiv.querySelector('.chart-cpu-val');
        const ctx = chartCanvas.getContext('2d');

        // Set chart canvas size
        const resizeChart = () => {
            const container = chartCanvas.parentElement;
            chartCanvas.width = container.clientWidth;
            chartCanvas.height = 120;
        };
        resizeChart();

        // History data
        const history = [];
        const maxHistory = 60; // 60 seconds of data

        // Format bytes
        const formatMB = (mb) => {
            if (mb >= 1024) return (mb / 1024).toFixed(1) + ' GB';
            return mb + ' MB';
        };

        const formatUptime = (secs) => {
            const h = Math.floor(secs / 3600);
            const m = Math.floor((secs % 3600) / 60);
            const s = secs % 60;
            return `${h}h ${m}m ${s}s`;
        };

        // Draw chart
        const drawChart = () => {
            ctx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);

            if (history.length < 2) {
                ctx.fillStyle = 'var(--text-dim)';
                ctx.font = '13px Segoe UI';
                ctx.textAlign = 'center';
                ctx.fillText('Collecting data...', chartCanvas.width / 2, chartCanvas.height / 2);
                return;
            }

            const w = chartCanvas.width;
            const h = chartCanvas.height;
            const padding = 10;
            const chartW = w - padding * 2;
            const chartH = h - padding * 2;

            // Grid lines
            ctx.strokeStyle = 'rgba(255,255,255,0.05)';
            ctx.lineWidth = 1;
            for (let i = 0; i <= 4; i++) {
                const y = padding + (chartH / 4) * i;
                ctx.beginPath();
                ctx.moveTo(padding, y);
                ctx.lineTo(w - padding, y);
                ctx.stroke();
            }

            // Draw CPU line
            ctx.strokeStyle = '#4fc3f7';
            ctx.lineWidth = 2;
            ctx.beginPath();

            history.forEach((val, i) => {
                const x = padding + (chartW / (maxHistory - 1)) * i;
                const y = padding + chartH - (val / 100) * chartH;
                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            });
            ctx.stroke();

            // Fill gradient under line
            const lastX = padding + (chartW / (maxHistory - 1)) * (history.length - 1);
            ctx.lineTo(lastX, padding + chartH);
            ctx.lineTo(padding, padding + chartH);
            ctx.closePath();
            const gradient = ctx.createLinearGradient(0, padding, 0, padding + chartH);
            gradient.addColorStop(0, 'rgba(79, 195, 247, 0.3)');
            gradient.addColorStop(1, 'rgba(79, 195, 247, 0.02)');
            ctx.fillStyle = gradient;
            ctx.fill();

            // Draw 0% and 100% labels
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.font = '10px Segoe UI';
            ctx.textAlign = 'left';
            ctx.fillText('100%', w - padding + 2, padding + 4);
            ctx.fillText('0%', w - padding + 2, h - padding);
        };

        // Fetch stats
        let startTime = Date.now();
        const fetchStats = async () => {
            try {
                const res = await fetch('/api/system/stats');
                if (!res.ok) throw new Error('Failed');
                const stats = await res.json();

                // Update CPU
                cpuValue.textContent = stats.cpu_usage.toFixed(1) + '%';
                cpuValue.style.color = stats.cpu_usage > 80 ? '#ff6b6b' : stats.cpu_usage > 60 ? '#ffa726' : '#4fc3f7';
                cpuBar.style.width = Math.min(stats.cpu_usage, 100) + '%';
                cpuCores.textContent = stats.cpu_cores;

                // Update RAM
                ramValue.textContent = formatMB(stats.ram_used_mb) + ' / ' + formatMB(stats.ram_total_mb);
                ramBar.style.width = Math.min(stats.ram_percent, 100) + '%';
                ramUsed.textContent = formatMB(stats.ram_used_mb) + ' / ' + formatMB(stats.ram_total_mb);
                ramBar.style.background = stats.ram_percent > 80 ? 'linear-gradient(90deg, #ff6b6b, #ff8e53)' : stats.ram_percent > 60 ? 'linear-gradient(90deg, #ffa726, #ffca28)' : 'linear-gradient(90deg, #4fc3f7, #29b6f6)';

                // Update Swap
                swapValue.textContent = formatMB(stats.swap_used_mb) + ' / ' + formatMB(stats.swap_total_mb);
                const swapPct = stats.swap_total_mb > 0 ? (stats.swap_used_mb / stats.swap_total_mb * 100) : 0;
                swapBar.style.width = swapPct + '%';

                // Update Uptime
                uptimeEl.textContent = 'Uptime: ' + formatUptime(stats.uptime_secs);

                // Update Disks
                diskList.innerHTML = '';
                stats.disks.forEach(d => {
                    const diskEl = document.createElement('div');
                    diskEl.className = 'disk-item';
                    const diskColor = d.usage_percent > 80 ? '#ff6b6b' : d.usage_percent > 60 ? '#ffa726' : '#4fc3f7';
                    diskEl.innerHTML = `
                        <div class="disk-info">
                            <span class="disk-name">${d.mount_point}</span>
                            <span class="disk-size">${d.total_space_mb} MB</span>
                        </div>
                        <div class="usage-bar-bg"><div class="usage-bar-fill usage-bar-disk" style="width:${d.usage_percent}%;background:${diskColor}"></div></div>
                        <div class="disk-detail">${d.usage_percent.toFixed(1)}% used · ${d.available_space_mb} MB free</div>
                    `;
                    diskList.appendChild(diskEl);
                });

                // Chart history
                history.push(stats.cpu_usage);
                if (history.length > maxHistory) history.shift();
                chartCpuVal.textContent = stats.cpu_usage.toFixed(1) + '%';
                drawChart();
            } catch(e) {
                statusText.textContent = 'Failed to fetch stats';
            }
        };

        // Add a status element to the monitor
        let statusText = monitorDiv.querySelector('.browser-status-text');

        // Initial fetch and then every 1 second
        fetchStats();
        const interval = setInterval(fetchStats, 1000);

        // Clean up on window close
        const observer = new MutationObserver(() => {
            if (!monitorDiv.parentElement) {
                clearInterval(interval);
                observer.disconnect();
            }
        });
        observer.observe(monitorDiv.parentElement || document.body, { childList: true, subtree: true });
    }

    // ===== Minesweeper =====

    _renderMinesweeper(contentEl, windowId, options = {}) {
        const startLevel = options.level || 1;

        // Level definitions: [rows, cols, mineCount]
        const levels = [
            { rows: 8,  cols: 8,  mines: 8,   label: 'Level 1: Novice' },
            { rows: 9,  cols: 9,  mines: 10,  label: 'Level 2: Easy' },
            { rows: 10, cols: 10, mines: 14,  label: 'Level 3: Easy+' },
            { rows: 10, cols: 12, mines: 18,  label: 'Level 4: Moderate' },
            { rows: 12, cols: 12, mines: 22,  label: 'Level 5: Moderate+' },
            { rows: 12, cols: 15, mines: 28,  label: 'Level 6: Medium' },
            { rows: 14, cols: 16, mines: 35,  label: 'Level 7: Medium+' },
            { rows: 15, cols: 18, mines: 45,  label: 'Level 8: Hard' },
            { rows: 16, cols: 20, mines: 55,  label: 'Level 9: Hard+' },
            { rows: 16, cols: 24, mines: 70,  label: 'Level 10: Expert' },
        ];

        const game = levels[startLevel - 1] || levels[0];
        const { rows, cols, mines: mineCount, label } = game;

        // Game state
        let board = [];      // 2D array: { mine, revealed, flagged, adjacentMines }
        let gameOver = false;
        let gameWon = false;
        let firstClick = true;
        let flagCount = 0;
        let timer = 0;
        let timerInterval = null;

        // Build the game UI
        const gameDiv = document.createElement('div');
        gameDiv.className = 'minesweeper';
        gameDiv.innerHTML = `
            <div class="minesweeper-header">
                <div class="minesweeper-levels"></div>
                <div class="minesweeper-mine-count">💣 <span class="ms-mine-count">${mineCount}</span></div>
                <div class="minesweeper-timer">⏱️ <span class="ms-timer">000</span></div>
                <button class="minesweeper-restart" title="Restart">😊</button>
            </div>
            <div class="minesweeper-board"></div>
        `;

        contentEl.appendChild(gameDiv);

        const boardEl = gameDiv.querySelector('.minesweeper-board');
        const mineCountEl = gameDiv.querySelector('.ms-mine-count');
        const timerEl = gameDiv.querySelector('.ms-timer');
        const restartBtn = gameDiv.querySelector('.minesweeper-restart');
        const levelsContainer = gameDiv.querySelector('.minesweeper-levels');

        // Level selector
        levels.forEach((lvl, i) => {
            const btn = document.createElement('button');
            btn.className = 'ms-level-btn' + (i === startLevel - 1 ? ' active' : '');
            btn.textContent = `Lv${i + 1}`;
            btn.title = lvl.label;
            btn.addEventListener('click', () => {
                if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
                restartBtn.click();
            });
            btn.addEventListener('click', (function(levelIdx) {
                return () => {
                    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
                    gameDiv.querySelectorAll('.ms-level-btn').forEach(b => b.classList.remove('active'));
                    btn.classList.add('active');
                    setTimeout(() => {
                        mineCountEl.textContent = levels[levelIdx].mines;
                        gameDiv.querySelector('.ms-timer').textContent = '000';
                        timer = 0;
                        _initBoard(levels[levelIdx]);
                        _renderBoard();
                        restartBtn.textContent = '😊';
                    }, 50);
                };
            })(i));
            levelsContainer.appendChild(btn);
        });

        function _initBoard(lvl) {
            const { rows, cols, mines } = lvl;
            board = [];
            for (let r = 0; r < rows; r++) {
                board[r] = [];
                for (let c = 0; c < cols; c++) {
                    board[r][c] = { mine: false, revealed: false, flagged: false, adjacentMines: 0 };
                }
            }
            firstClick = true;
            gameOver = false;
            gameWon = false;
            flagCount = 0;
        }

        function _placeMines(safeRow, safeCol) {
            const { rows, cols, mines: mineCount } = game;
            let placed = 0;
            // Create safe zone around first click
            const safe = new Set();
            for (let dr = -1; dr <= 1; dr++) {
                for (let dc = -1; dc <= 1; dc++) {
                    const nr = safeRow + dr, nc = safeCol + dc;
                    if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                        safe.add(nr * cols + nc);
                    }
                }
            }

            while (placed < mineCount) {
                const r = Math.floor(Math.random() * rows);
                const c = Math.floor(Math.random() * cols);
                const idx = r * cols + c;
                if (!board[r][c].mine && !safe.has(idx)) {
                    board[r][c].mine = true;
                    placed++;
                }
            }

            // Calculate adjacent mines
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (board[r][c].mine) continue;
                    let count = 0;
                    for (let dr = -1; dr <= 1; dr++) {
                        for (let dc = -1; dc <= 1; dc++) {
                            if (dr === 0 && dc === 0) continue;
                            const nr = r + dr, nc = c + dc;
                            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && board[nr][nc].mine) {
                                count++;
                            }
                        }
                    }
                    board[r][c].adjacentMines = count;
                }
            }
        }

        function _renderBoard() {
            boardEl.innerHTML = '';
            // Set grid
            boardEl.style.display = 'grid';
            boardEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
            boardEl.style.gap = '1px';
            boardEl.style.padding = '4px';

            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const cell = board[r][c];
                    const el = document.createElement('div');
                    el.className = 'ms-cell';
                    el.dataset.row = r;
                    el.dataset.col = c;

                    if (cell.revealed) {
                        el.classList.add('revealed');
                        if (cell.mine) {
                            el.textContent = '💣';
                            el.classList.add('mine');
                        } else if (cell.adjacentMines > 0) {
                            el.textContent = cell.adjacentMines;
                            const colors = ['', '#4fc3f7', '#81c784', '#ff8a65', '#ba68c8', '#e57373', '#4db6ac', '#7986cb', '#607d8b'];
                            el.style.color = colors[cell.adjacentMines] || '#fff';
                        }
                    } else if (cell.flagged) {
                        el.textContent = '🚩';
                        el.classList.add('flagged');
                    }

                    el.addEventListener('click', () => _handleClick(r, c));
                    el.addEventListener('contextmenu', (e) => {
                        e.preventDefault();
                        _handleRightClick(r, c);
                    });

                    boardEl.appendChild(el);
                }
            }
        }

        function _startTimer() {
            if (timerInterval) return;
            timerInterval = setInterval(() => {
                timer++;
                if (timer > 999) timer = 999;
                timerEl.textContent = String(timer).padStart(3, '0');
            }, 1000);
        }

        function _handleClick(r, c) {
            if (gameOver || gameWon) return;
            const cell = board[r][c];
            if (cell.revealed || cell.flagged) return;

            if (firstClick) {
                firstClick = false;
                _placeMines(r, c);
                _startTimer();
            }

            if (cell.mine) {
                // Game over - lose
                cell.revealed = true;
                gameOver = true;
                if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
                // Reveal all mines
                for (let rr = 0; rr < rows; rr++) {
                    for (let cc = 0; cc < cols; cc++) {
                        if (board[rr][cc].mine) board[rr][cc].revealed = true;
                    }
                }
                restartBtn.textContent = '😵';
                _renderBoard();
                return;
            }

            // Flood fill reveal
            _reveal(r, c);
            _renderBoard();

            // Check win
            if (_checkWin()) {
                gameWon = true;
                if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
                restartBtn.textContent = '😎';
                // Flag all remaining mines
                for (let rr = 0; rr < rows; rr++) {
                    for (let cc = 0; cc < cols; cc++) {
                        if (board[rr][cc].mine) board[rr][cc].flagged = true;
                    }
                }
                flagCount = mineCount;
                mineCountEl.textContent = '0';
                _renderBoard();
            }
        }

        function _reveal(r, c) {
            if (r < 0 || r >= rows || c < 0 || c >= cols) return;
            const cell = board[r][c];
            if (cell.revealed || cell.flagged || cell.mine) return;

            cell.revealed = true;
            if (cell.adjacentMines === 0 && !cell.mine) {
                // Flood fill
                for (let dr = -1; dr <= 1; dr++) {
                    for (let dc = -1; dc <= 1; dc++) {
                        if (dr === 0 && dc === 0) continue;
                        _reveal(r + dr, c + dc);
                    }
                }
            }
        }

        function _handleRightClick(r, c) {
            if (gameOver || gameWon) return;
            const cell = board[r][c];
            if (cell.revealed) return;

            cell.flagged = !cell.flagged;
            flagCount += cell.flagged ? 1 : -1;
            mineCountEl.textContent = Math.max(0, mineCount - flagCount);
            _renderBoard();
        }

        function _checkWin() {
            let revealedCount = 0;
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    if (board[r][c].revealed) revealedCount++;
                }
            }
            return revealedCount === rows * cols - mineCount;
        }

        function _restart() {
            if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
            timer = 0;
            timerEl.textContent = '000';
            flagCount = 0;
            mineCountEl.textContent = game.mines;
            restartBtn.textContent = '😊';
            _initBoard(game);
            _renderBoard();
        }

        restartBtn.addEventListener('click', _restart);
        restartBtn.addEventListener('mousedown', () => { restartBtn.textContent = '😮'; });
        restartBtn.addEventListener('mouseup', () => { restartBtn.textContent = '😊'; });

        // Initialize board
        _initBoard(game);
        _renderBoard();
    }
}

// Initialize OS on DOM ready
document.addEventListener('DOMContentLoaded', () => {
    window.os = new OS();
});
