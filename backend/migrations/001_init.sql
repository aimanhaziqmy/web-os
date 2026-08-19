CREATE TABLE IF NOT EXISTS fs_entries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    parent_id INTEGER NOT NULL DEFAULT 0,
    name TEXT NOT NULL,
    entry_type TEXT NOT NULL DEFAULT 'file',
    content TEXT,
    size INTEGER DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    modified_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    key TEXT NOT NULL UNIQUE,
    value TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS apps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    icon TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS windows (
    id TEXT PRIMARY KEY,
    app_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    x INTEGER NOT NULL DEFAULT 100,
    y INTEGER NOT NULL DEFAULT 100,
    width INTEGER NOT NULL DEFAULT 600,
    height INTEGER NOT NULL DEFAULT 400,
    minimized INTEGER NOT NULL DEFAULT 0,
    z_index INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Seed default file system directories
INSERT INTO fs_entries (parent_id, name, entry_type, size) VALUES (0, 'root', 'directory', 0);
INSERT INTO fs_entries (parent_id, name, entry_type, size) VALUES (0, 'home', 'directory', 0);
INSERT INTO fs_entries (parent_id, name, entry_type, size) VALUES (0, 'etc', 'directory', 0);
INSERT INTO fs_entries (parent_id, name, entry_type, size) VALUES (0, 'var', 'directory', 0);
-- Seed a sample file under root
INSERT INTO fs_entries (parent_id, name, entry_type, content, size) VALUES (1, '.bashrc', 'file', '# ~/.bashrc\nexport PATH=$PATH\n', 24);

-- Seed default settings
INSERT INTO settings (key, value) VALUES ('bg_color', '#1a1a2e');
INSERT INTO settings (key, value) VALUES ('theme', 'dark');
INSERT INTO settings (key, value) VALUES ('accent_color', '#0f3460');

-- Seed default apps
INSERT INTO apps (name, icon, description) VALUES ('file-explorer', '📁', 'Browse the file system');
INSERT INTO apps (name, icon, description) VALUES ('terminal', '⌨️', 'Command-line interface');
INSERT INTO apps (name, icon, description) VALUES ('settings', '⚙️', 'System settings');
INSERT INTO apps (name, icon, description) VALUES ('notepad', '📝', 'Text editor');
INSERT INTO apps (name, icon, description) VALUES ('image-viewer', '🖼️', 'View images');
INSERT INTO apps (name, icon, description) VALUES ('browser', '🌐', 'Web browser');
INSERT INTO apps (name, icon, description) VALUES ('resource-monitor', '📊', 'System resource monitor');
