# Spacebar Labs Launchpad

A minimalistic, modular Electron application serving as a unified control center for Spacebar Labs hardware ecosystem.

> **📘 Firmware Developers**: See [FIRMWARE_COMPATIBILITY_GUIDE.md](./FIRMWARE_COMPATIBILITY_GUIDE.md) for complete instructions on making your firmware compatible with the launchpad.

## Architecture

This application follows a modular architecture where each device is represented by a self-contained module with a manifest file that describes its capabilities, requirements, and interface.

See [architecture.md](./architecture.md) and [manifest-system.md](./manifest-system.md) for detailed documentation.

## Technology Stack

- **Framework**: Electron 28+
- **Frontend**: React 18+ with TypeScript
- **Styling**: Tailwind CSS 3.4+
- **State Management**: Zustand
- **Build Tool**: Vite
- **Persistence**: electron-store

## Project Structure

```
spacebar-launchpad/
├── src/
│   ├── main/              # Electron main process
│   │   ├── index.ts       # Main entry point
│   │   ├── manifest/      # Manifest loading system
│   │   ├── modules/       # Device module management
│   │   └── config/        # Configuration management
│   ├── preload/           # Preload scripts
│   ├── renderer/          # React renderer process
│   │   ├── components/    # UI components
│   │   ├── store/         # Zustand stores
│   │   └── styles/        # CSS styles
│   └── shared/            # Shared types and utilities
├── modules/               # Device modules
│   ├── official/          # Official Spacebar Labs devices
│   └── community/         # Third-party devices
└── docs/                  # Documentation

```

## Development

### Prerequisites

- Node.js 18.0.0 or higher
- npm or yarn

### Setup

```bash
# Install dependencies
npm install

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
```

## Documentation

Comprehensive documentation is available in the [`docs/`](./docs/) directory:

- **[Architecture](./docs/architecture.md)** - Application architecture and design
- **[Getting Started](./docs/development/getting-started.md)** - Development setup
- **[Module Development](./docs/modules/)** - Creating device modules
- **[API Reference](./docs/api/)** - API documentation
- **[Contributing](./docs/contributing/)** - Contribution guidelines

## Device Modules

Device modules are self-contained packages that describe device capabilities through a manifest.json file. Each module can define:

- Device identification and connection parameters
- Capabilities (lighting, key binding, macros, etc.)
- UI navigation structure
- Communication protocols
- Requirements and dependencies

See the [manifest system documentation](./docs/modules/manifest-system.md) for detailed information on creating device modules.

## License

MIT

