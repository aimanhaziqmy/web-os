# User Interface Specification

## 1. Layout Structure
The Web OS UI mimics a traditional desktop operating system layout (e.g., Windows/Linux desktop environments).

### Desktop Area
- **Canvas:** Full viewport (`100vw`, `100vh`).
- **Grid System:** Invisible grid for aligning desktop shortcut icons.
- **Background:** Customizable wallpaper image or solid hex color.

### Taskbar (Bottom/Top anchored)
- **Start Menu Button:** Toggles the main application list.
- **Active Apps List:** Displays horizontal chips for currently open windows. Clicking toggles visibility/focus.
- **System Tray:** Right-aligned clock, network status, and quick settings.

### Window Component
- **Title Bar:** Contains the app title, drag handle, and window controls (Minimize, Maximize, Close).
- **Content Area:** An `iframe` or isolated `div` rendering the specific application content.
- **Behavior:** Absolute positioning, draggable via mouse/touch events, resizable borders, dynamic `z-index` updates on click.

## 2. Default Applications (Initial Scope)
- **System Settings:** UI to change background and themes.
- **File Explorer:** A hierarchical view of the simulated file system.
- **Terminal:** A mock command-line interface communicating with the backend.
