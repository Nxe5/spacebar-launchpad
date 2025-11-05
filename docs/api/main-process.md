# Main Process API

The Electron main process runs in Node.js and has access to system APIs. This document describes the main process architecture and APIs.

## Architecture

The main process is responsible for:
- Application lifecycle
- Window management
- IPC communication
- Device communication
- File system access
- Native module access

## Entry Point

**File**: `src/main/index.ts`

The main process entry point initializes:
1. IPC handlers
2. Module manager
3. Configuration manager
4. Electron window

## Module Manager

### Class: `ModuleManager`

Manages device module loading and lifecycle.

```typescript
import ModuleManager from '@main/modules/ModuleManager';

const moduleManager = new ModuleManager();

// Initialize and load all manifests
await moduleManager.initialize();

// Load a specific module
const deviceModule = await moduleManager.loadModule('mp-01');

// Get all manifests
const manifests = moduleManager.getManifests();

// Unload a module
await moduleManager.unloadModule('mp-01');
```

### Methods

#### `initialize(): Promise<void>`

Loads all device manifests from the modules directory.

```typescript
await moduleManager.initialize();
```

#### `loadModule(deviceId: string): Promise<DeviceModule | null>`

Loads and initializes a device module.

```typescript
const module = await moduleManager.loadModule('mp-01');
if (module) {
  await module.initialize();
}
```

#### `getManifests(): DeviceManifest[]`

Returns all loaded device manifests.

```typescript
const manifests = moduleManager.getManifests();
manifests.forEach(manifest => {
  console.log(manifest.device.name);
});
```

#### `getModule(deviceId: string): DeviceModule | undefined`

Gets a loaded module instance.

```typescript
const module = moduleManager.getModule('mp-01');
```

#### `unloadModule(deviceId: string): Promise<void>`

Unloads a module and cleans up resources.

```typescript
await moduleManager.unloadModule('mp-01');
```

## Manifest System

### Class: `ManifestLoader`

Loads and validates device manifests.

```typescript
import { ManifestLoader } from '@main/manifest/ManifestLoader';

const loader = new ManifestLoader();

// Load a single manifest
const manifest = await loader.loadManifest('/path/to/module');

// Load all manifests
const manifests = await loader.loadAllManifests('/path/to/modules');

// Get a manifest
const manifest = loader.getManifest('mp-01');
```

### Methods

#### `loadManifest(modulePath: string): Promise<DeviceManifest>`

Loads and validates a manifest from a module directory.

```typescript
try {
  const manifest = await loader.loadManifest('/modules/official/mp-01');
  console.log('Manifest loaded:', manifest.device.name);
} catch (error) {
  console.error('Failed to load manifest:', error);
}
```

#### `loadAllManifests(modulesPath: string): Promise<DeviceManifest[]>`

Loads all manifests from official and community directories.

```typescript
const manifests = await loader.loadAllManifests('/modules');
console.log(`Loaded ${manifests.length} manifests`);
```

#### `getManifest(deviceId: string): DeviceManifest | undefined`

Gets a previously loaded manifest.

```typescript
const manifest = loader.getManifest('mp-01');
```

### Class: `ManifestValidator`

Validates manifest schemas and requirements.

```typescript
import ManifestValidator from '@main/manifest/ManifestValidator';

const validator = new ManifestValidator();

// Validate schema
await validator.validateSchema(manifest);

// Validate requirements
validator.validateRequirements(manifest);
```

### Methods

#### `validateSchema(manifest: DeviceManifest): Promise<void>`

Validates manifest against schema.

```typescript
try {
  await validator.validateSchema(manifest);
  console.log('Manifest is valid');
} catch (error) {
  console.error('Validation failed:', error);
}
```

#### `validateRequirements(manifest: DeviceManifest): void`

Validates app version, OS, and runtime requirements.

```typescript
try {
  validator.validateRequirements(manifest);
} catch (error) {
  console.error('Requirements not met:', error);
}
```

## Configuration Manager

### Class: `ConfigManager`

Manages application configuration with persistence.

```typescript
import ConfigManager from '@main/config/ConfigManager';

const config = new ConfigManager();

// Get configuration
const appConfig = config.get('app');
const theme = config.getNested('app', 'theme');

// Set configuration
config.set('app', { theme: 'dark', language: 'en' });
config.setNested('app', 'theme', 'light');

// Get all configuration
const allConfig = config.getAll();
```

### Methods

#### `get<K extends keyof AppConfig>(key: K): AppConfig[K] | undefined`

Gets a configuration section.

```typescript
const devices = config.get('devices');
```

#### `set<K extends keyof AppConfig>(key: K, value: AppConfig[K]): void`

Sets a configuration section.

```typescript
config.set('app', {
  theme: 'dark',
  language: 'en',
  updateChannel: 'stable',
  telemetry: false
});
```

#### `getNested<K, T>(key: K, nestedKey: T): AppConfig[K][T]`

Gets a nested configuration value.

```typescript
const theme = config.getNested('app', 'theme');
```

#### `setNested<K, T>(key: K, nestedKey: T, value: AppConfig[K][T]): void`

Sets a nested configuration value.

```typescript
config.setNested('app', 'theme', 'light');
```

#### `getAll(): AppConfig`

Gets all configuration.

```typescript
const allConfig = config.getAll();
```

## IPC Handlers

IPC handlers are registered in `src/main/index.ts`:

### Manifest Handlers

#### `manifest:loadAll`

Loads all device manifests.

```typescript
// Handler
ipcMain.handle('manifest:loadAll', async () => {
  await moduleManager.initialize();
  return moduleManager.getManifests();
});

// Renderer usage
const manifests = await window.electronAPI.loadManifests();
```

#### `manifest:load`

Loads a specific manifest.

```typescript
// Handler
ipcMain.handle('manifest:load', async (_event, modulePath: string) => {
  const loader = new ManifestLoader();
  return await loader.loadManifest(modulePath);
});

// Renderer usage
const manifest = await window.electronAPI.loadManifest('/path/to/module');
```

### Device Handlers

#### `device:scan`

Scans for connected devices.

```typescript
// Handler (placeholder)
ipcMain.handle('device:scan', async () => {
  // TODO: Implement device scanning
  return [];
});

// Renderer usage
const devices = await window.electronAPI.scanDevices();
```

#### `device:connect`

Connects to a device.

```typescript
// Handler (placeholder)
ipcMain.handle('device:connect', async (_event, deviceId: string) => {
  // TODO: Implement device connection
  return true;
});

// Renderer usage
const connected = await window.electronAPI.connectDevice('mp-01');
```

#### `device:disconnect`

Disconnects from a device.

```typescript
// Handler (placeholder)
ipcMain.handle('device:disconnect', async (_event, deviceId: string) => {
  // TODO: Implement device disconnection
  return true;
});

// Renderer usage
await window.electronAPI.disconnectDevice('mp-01');
```

### Configuration Handlers

#### `config:get`

Gets configuration value.

```typescript
// Handler
ipcMain.handle('config:get', (_event, key: string) => {
  return configManager.get(key);
});

// Renderer usage
const appConfig = await window.electronAPI.getConfig('app');
```

#### `config:set`

Sets configuration value.

```typescript
// Handler
ipcMain.handle('config:set', (_event, key: string, value: unknown) => {
  configManager.set(key, value);
});

// Renderer usage
await window.electronAPI.setConfig('app', { theme: 'dark' });
```

## Events

### Device Events

Emit device events for renderer process:

```typescript
// Emit event
mainWindow?.webContents.send('device:connected', deviceId);
mainWindow?.webContents.send('device:disconnected', deviceId);

// Renderer listens
window.electronAPI.onDeviceConnected((deviceId) => {
  console.log('Device connected:', deviceId);
});
```

## Error Handling

### Custom Error Classes

```typescript
export class ManifestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ManifestError';
  }
}

export class ValidationError extends Error {
  constructor(message: string, public errors?: unknown[]) {
    super(message);
    this.name = 'ValidationError';
  }
}
```

### Error Handling Pattern

```typescript
try {
  const manifest = await loader.loadManifest(path);
} catch (error) {
  if (error instanceof ManifestError) {
    console.error('Manifest error:', error.message);
  } else if (error instanceof ValidationError) {
    console.error('Validation errors:', error.errors);
  } else {
    console.error('Unknown error:', error);
  }
}
```

## Best Practices

1. **Always handle errors** in async operations
2. **Validate inputs** before processing
3. **Use TypeScript** for type safety
4. **Log errors** with context
5. **Clean up resources** on module unload
6. **Use IPC events** for async communication

## Next Steps

- [IPC Communication](./ipc-communication.md)
- [Device Module API](./device-module-api.md)
- [Renderer API](./renderer-api.md)

