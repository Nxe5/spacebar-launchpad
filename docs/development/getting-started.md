# Getting Started with Development

This guide will help you set up your development environment for Spacebar Labs Launchpad.

## Prerequisites

- **Node.js**: 18.0.0 or higher
- **npm**: 9.0.0 or higher (or yarn/pnpm)
- **Git**: For version control
- **Code Editor**: VS Code recommended (with extensions below)

### Recommended VS Code Extensions

- ESLint
- Prettier
- TypeScript
- Tailwind CSS IntelliSense

## Initial Setup

### 1. Clone the Repository

```bash
git clone https://github.com/spacebar-labs/launchpad.git
cd launchpad
```

### 2. Install Dependencies

```bash
npm install
```

This will install:
- Electron and related dependencies
- React and React DOM
- TypeScript and type definitions
- Build tools (Vite)
- Linting and formatting tools

### 3. Development Scripts

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Run type checking
npm run type-check

# Lint code
npm run lint

# Format code
npm run format

# Run tests
npm run test
```

## Project Structure

```
spacebar-launchpad/
├── src/
│   ├── main/              # Electron main process (Node.js)
│   │   ├── index.ts       # Main entry point
│   │   ├── manifest/      # Manifest loading system
│   │   ├── modules/       # Device module management
│   │   └── config/        # Configuration management
│   ├── preload/          # Preload scripts
│   ├── renderer/         # React renderer process
│   │   ├── components/   # React components
│   │   ├── store/        # State management
│   │   └── styles/       # CSS styles
│   └── shared/           # Shared types and utilities
├── modules/              # Device modules
│   ├── official/         # Official device modules
│   └── community/        # Community device modules
└── docs/                 # Documentation
```

## Development Workflow

### Starting Development

1. Run `npm run dev` to start the development server
2. The Electron app will launch automatically
3. Hot reload is enabled for both main and renderer processes

### Making Changes

- **Main Process**: Changes to `src/main/` require app restart
- **Renderer Process**: Changes to `src/renderer/` hot-reload automatically
- **Preload Scripts**: Changes require app restart

### Debugging

#### Main Process Debugging

1. Open DevTools in Electron (View → Toggle Developer Tools)
2. Use `console.log()` for debugging
3. Check terminal output for main process logs

#### Renderer Process Debugging

1. Use React DevTools extension
2. Browser DevTools are available in the Electron window
3. Use `console.log()` in React components

#### VS Code Debugging

Create `.vscode/launch.json`:

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Main Process",
      "type": "node",
      "request": "launch",
      "cwd": "${workspaceFolder}",
      "runtimeExecutable": "${workspaceFolder}/node_modules/.bin/electron",
      "windows": {
        "runtimeExecutable": "${workspaceFolder}/node_modules/.bin/electron.cmd"
      },
      "args": ["./dist-electron/main.js"],
      "outputCapture": "std",
      "console": "integratedTerminal"
    }
  ]
}
```

## Common Tasks

### Adding a New Device Module

1. Create module directory in `modules/official/` or `modules/community/`
2. Create `manifest.json` following the schema
3. Implement device entry point (`index.js`)
4. Create UI components in `components/` directory
5. Test by loading the manifest

See [Creating Device Modules](../modules/creating-modules.md) for details.

### Adding a New UI Component

1. Create component in `src/renderer/components/`
2. Use TypeScript for type safety
3. Follow Tailwind CSS styling conventions
4. Add to appropriate parent component

### Modifying IPC Communication

1. Add handler in `src/main/index.ts` (`setupIpcHandlers`)
2. Expose in `src/preload/index.ts`
3. Use in renderer via `window.electronAPI`

## Troubleshooting

### Port Already in Use

If port 5173 is already in use:

```bash
# Kill process on port 5173 (macOS/Linux)
lsof -ti:5173 | xargs kill

# Or change port in vite.config.ts
```

### Module Not Found Errors

```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### TypeScript Errors

```bash
# Check for type errors
npm run type-check

# Fix common issues
npm run lint -- --fix
```

### Build Failures

1. Check Node.js version: `node --version` (should be 18+)
2. Clear build cache: `rm -rf dist dist-electron`
3. Rebuild: `npm run build`

## Next Steps

- Read [Architecture Documentation](../architecture.md)
- Learn about [Device Modules](../modules/manifest-system.md)
- Check [API Reference](../api/main-process.md)
- Review [Code Style Guidelines](./code-style.md)

