# IPC Communication

Inter-Process Communication (IPC) allows the Electron main process (Node.js) and renderer process (browser) to communicate securely.

## Architecture

```
┌─────────────────┐         ┌──────────────┐         ┌─────────────────┐
│  Renderer       │         │  Preload     │         │  Main Process   │
│  (React)        │◄───────►│  (Bridge)    │◄───────►│  (Node.js)      │
└─────────────────┘         └──────────────┘         └─────────────────┘
```

## Security Model

- **Context Isolation**: Enabled (renderer cannot access Node.js APIs)
- **Node Integration**: Disabled (renderer runs in browser context)
- **Preload Script**: Acts as secure bridge between processes

## Preload Script

**File**: `src/preload/index.ts`

The preload script exposes a secure API to the renderer:

```typescript
contextBridge.exposeInMainWorld('electronAPI', {
  // Methods exposed to renderer
  scanDevices: () => ipcRenderer.invoke('device:scan'),
  // ...
});
```

## API Surface

### Device Management

#### `scanDevices(): Promise<Device[]>`

Scans for connected devices.

```typescript
// Renderer
const devices = await window.electronAPI.scanDevices();
devices.forEach(device => {
  console.log(device.name, device.id);
});
```

#### `connectDevice(deviceId: string): Promise<boolean>`

Connects to a device.

```typescript
// Renderer
const connected = await window.electronAPI.connectDevice('mp-01');
if (connected) {
  console.log('Device connected');
}
```

#### `disconnectDevice(deviceId: string): Promise<boolean>`

Disconnects from a device.

```typescript
// Renderer
await window.electronAPI.disconnectDevice('mp-01');
```

### Manifest Management

#### `loadManifests(): Promise<DeviceManifest[]>`

Loads all device manifests.

```typescript
// Renderer
const manifests = await window.electronAPI.loadManifests();
manifests.forEach(manifest => {
  console.log(manifest.device.name);
});
```

#### `loadManifest(modulePath: string): Promise<DeviceManifest>`

Loads a specific manifest.

```typescript
// Renderer
const manifest = await window.electronAPI.loadManifest('/path/to/module');
```

### Configuration

#### `getConfig(key: string): Promise<unknown>`

Gets configuration value.

```typescript
// Renderer
const appConfig = await window.electronAPI.getConfig('app');
const theme = appConfig?.theme;
```

#### `setConfig(key: string, value: unknown): Promise<void>`

Sets configuration value.

```typescript
// Renderer
await window.electronAPI.setConfig('app', {
  theme: 'dark',
  language: 'en'
});
```

## Event Listeners

### Device Events

#### `onDeviceConnected(callback: (deviceId: string) => void)`

Listens for device connection events.

```typescript
// Renderer
window.electronAPI.onDeviceConnected((deviceId) => {
  console.log('Device connected:', deviceId);
  // Update UI
  updateDeviceList();
});
```

#### `onDeviceDisconnected(callback: (deviceId: string) => void)`

Listens for device disconnection events.

```typescript
// Renderer
window.electronAPI.onDeviceDisconnected((deviceId) => {
  console.log('Device disconnected:', deviceId);
  // Update UI
  updateDeviceList();
});
```

## Type Definitions

### Renderer Type Declaration

Add to your TypeScript files:

```typescript
declare global {
  interface Window {
    electronAPI?: {
      // Device management
      scanDevices: () => Promise<Device[]>;
      connectDevice: (deviceId: string) => Promise<boolean>;
      disconnectDevice: (deviceId: string) => Promise<boolean>;
      
      // Manifest management
      loadManifests: () => Promise<DeviceManifest[]>;
      loadManifest: (modulePath: string) => Promise<DeviceManifest>;
      
      // Configuration
      getConfig: (key: string) => Promise<unknown>;
      setConfig: (key: string, value: unknown) => Promise<void>;
      
      // Events
      onDeviceConnected: (callback: (deviceId: string) => void) => void;
      onDeviceDisconnected: (callback: (deviceId: string) => void) => void;
    };
  }
}
```

## Usage Patterns

### Request-Response Pattern

Use `invoke` for request-response communication:

```typescript
// Main process
ipcMain.handle('get:data', async () => {
  return { data: 'value' };
});

// Renderer
const result = await window.electronAPI.invoke('get:data');
```

### Event Pattern

Use events for one-way communication:

```typescript
// Main process
mainWindow.webContents.send('event:data', { data: 'value' });

// Renderer
window.electronAPI.on('event:data', (data) => {
  console.log(data);
});
```

### Error Handling

Always handle errors:

```typescript
// Renderer
try {
  const result = await window.electronAPI.connectDevice('mp-01');
} catch (error) {
  console.error('Failed to connect:', error);
  // Show user-friendly error message
  showError('Failed to connect to device');
}
```

## Best Practices

### 1. Validate Inputs

```typescript
// Main process
ipcMain.handle('device:connect', async (_event, deviceId: string) => {
  if (!deviceId || typeof deviceId !== 'string') {
    throw new Error('Invalid device ID');
  }
  // ...
});
```

### 2. Handle Errors Gracefully

```typescript
// Main process
ipcMain.handle('device:connect', async (_event, deviceId: string) => {
  try {
    return await connectDevice(deviceId);
  } catch (error) {
    console.error('Connection failed:', error);
    throw error; // Re-throw for renderer to handle
  }
});
```

### 3. Use TypeScript

```typescript
// Define interfaces
interface Device {
  id: string;
  name: string;
  type: string;
}

// Use in handlers
ipcMain.handle('device:scan', async (): Promise<Device[]> => {
  // ...
});
```

### 4. Clean Up Event Listeners

```typescript
// Renderer
useEffect(() => {
  const handleConnect = (deviceId: string) => {
    console.log('Connected:', deviceId);
  };

  window.electronAPI?.onDeviceConnected(handleConnect);

  return () => {
    // Cleanup if needed
    ipcRenderer.removeAllListeners('device:connected');
  };
}, []);
```

## Common Patterns

### Loading Data

```typescript
// Renderer component
function DeviceList() {
  const [devices, setDevices] = useState<Device[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDevices() {
      try {
        const devices = await window.electronAPI?.scanDevices() || [];
        setDevices(devices);
      } catch (error) {
        console.error('Failed to load devices:', error);
      } finally {
        setLoading(false);
      }
    }

    loadDevices();
  }, []);

  if (loading) return <div>Loading...</div>;

  return (
    <div>
      {devices.map(device => (
        <div key={device.id}>{device.name}</div>
      ))}
    </div>
  );
}
```

### Subscribing to Events

```typescript
// Renderer component
function ConnectionStatus() {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);

    window.electronAPI?.onDeviceConnected(handleConnect);
    window.electronAPI?.onDeviceDisconnected(handleDisconnect);

    return () => {
      // Cleanup handled by Electron
    };
  }, []);

  return <div>Status: {connected ? 'Connected' : 'Disconnected'}</div>;
}
```

## Troubleshooting

### API Not Available

If `window.electronAPI` is undefined:

1. Check preload script is loaded
2. Verify context isolation is enabled
3. Check browser console for errors

### Events Not Firing

1. Verify event names match between main and renderer
2. Check event listeners are registered
3. Ensure main process is sending events

### Type Errors

1. Add type declarations to your TypeScript files
2. Use `window.electronAPI?.` for optional chaining
3. Check type definitions match implementation

## Next Steps

- [Main Process API](./main-process.md)
- [Renderer API](./renderer-api.md)
- [Device Module API](./device-module-api.md)

