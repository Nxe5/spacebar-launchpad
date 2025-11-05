# Build System

This document describes the build system architecture and configuration for Spacebar Labs Launchpad.

## Overview

The application uses **Vite** as the build tool, configured to handle both the Electron main process and React renderer process.

## Technology Stack

- **Vite**: Fast build tool and dev server
- **TypeScript**: Type safety across the codebase
- **Electron**: Desktop application framework
- **React**: UI framework
- **Tailwind CSS**: Utility-first CSS framework

## Build Configuration

### Vite Configuration

The main Vite configuration is in `vite.config.ts`:

```typescript
export default defineConfig({
  plugins: [
    react(),
    electron([...]), // Main and preload processes
    renderer()
  ],
  // ...
})
```

### TypeScript Configuration

Three TypeScript configurations:

1. **`tsconfig.json`**: Renderer process configuration
2. **`tsconfig.main.json`**: Main process configuration (CommonJS)
3. **`tsconfig.node.json`**: Node.js tooling configuration

## Build Processes

### Development Build

```bash
npm run dev
```

This command:
1. Starts Vite dev server for renderer on port 5173
2. Watches and rebuilds main process on changes
3. Launches Electron with hot reload

### Production Build

```bash
npm run build
```

This command:
1. Type-checks the codebase
2. Builds renderer process (React app)
3. Builds main process (Electron)
4. Bundles everything for distribution

### Build Output

```
dist/                  # Renderer build output
dist-electron/         # Main process build output
  ├── main.js         # Main process entry
  └── index.js        # Preload script
```

## Main Process Build

The main process is built separately because:
- It runs in Node.js (not browser)
- Requires native modules (serialport, usb)
- Needs CommonJS output for Electron

Configuration:
- Uses `vite-plugin-electron` for Electron support
- Outputs to `dist-electron/`
- External dependencies are not bundled (electron, serialport, usb)

## Renderer Process Build

The renderer process is a standard React application:
- Built with Vite
- Uses React Fast Refresh
- Tailwind CSS is processed with PostCSS
- Outputs optimized production bundle

## Module System

### Device Modules

Device modules are **not** bundled with the main application:
- Loaded dynamically at runtime
- Located in `modules/` directory
- Can be added/removed without rebuilding

### Module Resolution

Modules are resolved at runtime:
- Development: `app.getAppPath() + '/../modules'`
- Production: `app.getAppPath() + '/modules'`

## Build Optimizations

### Code Splitting

- Renderer: Automatic code splitting by Vite
- Main: Minimal bundling (mostly external deps)

### Tree Shaking

- Unused code is automatically removed
- TypeScript ensures only used exports are included

### Minification

- Production builds are minified
- Source maps are generated for debugging

## Environment Variables

### Development

```bash
NODE_ENV=development
```

### Production

```bash
NODE_ENV=production
```

### Custom Variables

Create `.env` files:
- `.env` - Default
- `.env.local` - Local overrides (gitignored)
- `.env.production` - Production overrides

Access via `import.meta.env` in renderer or `process.env` in main.

## External Dependencies

These dependencies are marked as external and not bundled:

- `electron` - Provided by Electron runtime
- `serialport` - Native module
- `usb` - Native module

This reduces bundle size and ensures native modules work correctly.

## Build Scripts

### Individual Builds

```bash
# Build main process only
npm run build:main

# Build renderer only
npm run build:renderer
```

### Type Checking

```bash
# Type check without emitting
npm run type-check
```

## Performance

### Build Time

- Initial build: ~5-10 seconds
- Incremental builds: ~1-2 seconds
- Hot reload: <1 second

### Bundle Sizes

Target sizes:
- Main process: <2MB
- Renderer: <5MB (gzipped)
- Total: <50MB (unpacked)

## Troubleshooting

### Build Failures

1. **Type Errors**: Run `npm run type-check` to see all errors
2. **Module Resolution**: Check `tsconfig.json` paths
3. **Native Modules**: Ensure correct Node.js version

### Slow Builds

1. Check `node_modules` size
2. Disable unnecessary plugins
3. Use `--watch=false` for faster one-time builds

### Missing Dependencies

```bash
# Reinstall native modules
npm rebuild serialport usb
```

## Future Improvements

- [ ] Parallel build processes
- [ ] Incremental TypeScript compilation
- [ ] Build caching
- [ ] Bundle analysis tools

