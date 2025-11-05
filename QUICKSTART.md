# Quick Start Guide

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Start Development Server

```bash
npm run dev
```

This will:
- Start the Vite dev server for the renderer process
- Build and watch the Electron main process
- Launch the Electron application

### 3. Project Structure Overview

```
spacebar-launchpad/
├── src/
│   ├── main/              # Electron main process (Node.js)
│   │   ├── index.ts       # Main entry point
│   │   ├── manifest/      # Manifest loading & validation
│   │   ├── modules/       # Device module management
│   │   └── config/       # Configuration management
│   ├── preload/          # Preload scripts (bridge between main & renderer)
│   ├── renderer/         # React renderer process (UI)
│   │   ├── components/   # React components
│   │   ├── store/        # Zustand state management
│   │   └── styles/       # CSS styles
│   └── shared/           # Shared types and utilities
├── modules/              # Device modules
│   ├── official/         # Official Spacebar Labs devices
│   └── community/        # Third-party devices
```

## Key Features Implemented

### ✅ Core Infrastructure
- Electron + React + TypeScript setup
- Vite build system for both main and renderer
- Tailwind CSS with dark mode support
- Zustand for state management
- electron-store for configuration persistence

### ✅ Manifest System
- Manifest loading and validation
- Schema validation
- Signature verification (basic)
- Requirements checking
- Support for official and community modules

### ✅ Device Module System
- Module loading and initialization
- Dynamic component loading (structure ready)
- Connection management (placeholder)
- Module lifecycle management

### ✅ UI Components
- Header with device selector
- Sidebar with dynamic navigation
- Main content area
- Responsive layout

## Next Steps

### Immediate Priorities

1. **Device Communication**
   - Implement serial port communication
   - Implement USB HID communication
   - Add device scanning and auto-detection

2. **Device Module Components**
   - Create sample Lighting component
   - Create sample KeyBinding component
   - Implement dynamic component loading

3. **Connection Management**
   - Device connection/disconnection flows
   - Connection status indicators
   - Error handling and recovery

### Future Enhancements

- Firmware update system
- Configuration import/export
- Plugin marketplace
- Cloud sync (opt-in)
- Mobile companion app

## Development Tips

- The main process runs in Node.js - use Node APIs there
- The renderer process runs in a browser - use Web APIs there
- Communication between processes uses IPC via `window.electronAPI`
- Device modules are loaded dynamically from the `modules/` directory
- Manifest files define device capabilities and UI structure

## Troubleshooting

### Module not loading
- Check that manifest.json exists in the module directory
- Verify manifest.json is valid JSON
- Check console for validation errors

### Build errors
- Run `npm run type-check` to check TypeScript errors
- Run `npm run lint` to check ESLint errors
- Ensure all dependencies are installed

### Electron not launching
- Check that Vite dev server is running on port 5173
- Verify main process is building correctly
- Check console for errors

