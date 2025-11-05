# Creating Device Modules

This guide walks you through creating a new device module for Spacebar Labs Launchpad.

## Overview

Device modules are self-contained packages that enable support for hardware devices. Each module consists of:

1. **Manifest file** (`manifest.json`) - Describes device capabilities
2. **Entry point** (`index.js`) - Device communication logic
3. **UI Components** - React components for device configuration
4. **Assets** - Icons, images, and other resources

## Module Structure

```
modules/
└── official/              # or community/
    └── your-device/
        ├── manifest.json  # Required
        ├── index.js       # Required
        ├── package.json   # Optional
        ├── components/    # Optional
        │   ├── Lighting.jsx
        │   └── Settings.jsx
        ├── api/           # Optional
        │   └── device-interface.js
        ├── assets/        # Optional
        │   └── device-icon.svg
        └── locales/       # Optional
            ├── en.json
            └── es.json
```

## Step 1: Create Module Directory

Choose the appropriate location:

- **Official modules**: `modules/official/your-device-id/`
- **Community modules**: `modules/community/your-device-id/`

```bash
mkdir -p modules/community/my-macro-board
cd modules/community/my-macro-board
```

## Step 2: Create Manifest File

Create `manifest.json` with device information:

```json
{
  "$schema": "https://spacebarlabs.com/schemas/device-manifest-v1.json",
  "manifestVersion": "1.0.0",
  
  "device": {
    "id": "my-macro-board",
    "name": "My Macro Board",
    "manufacturer": "Your Company",
    "type": "macropad",
    "category": "input-device",
    "description": "A custom macro board"
  },
  
  "module": {
    "version": "1.0.0",
    "author": "Your Name",
    "license": "MIT",
    "entryPoint": "./index.js"
  },
  
  "connection": {
    "types": ["serial"],
    "serial": {
      "baudRate": 115200,
      "dataBits": 8,
      "stopBits": 1,
      "parity": "none",
      "autoDetect": true
    }
  },
  
  "capabilities": {
    "keyBinding": {
      "enabled": true,
      "keys": 12,
      "remappable": true
    }
  },
  
  "ui": {
    "navigation": [
      {
        "id": "keybinding",
        "label": "Key Binding",
        "icon": "keyboard",
        "component": "./components/KeyBinding",
        "order": 1
      }
    ]
  }
}
```

### Required Fields

- `manifestVersion`: Manifest schema version
- `device.id`: Unique device identifier
- `device.name`: Human-readable device name
- `module.version`: Module version (semver)
- `module.entryPoint`: Path to entry point file
- `connection.types`: Array of connection types

### Optional Fields

See [Manifest System Documentation](./manifest-system.md) for complete schema.

## Step 3: Create Entry Point

Create `index.js` with device communication logic:

```javascript
// Device Module Entry Point
class MyMacroBoard {
  constructor(manifest) {
    this.manifest = manifest;
    this.connection = null;
    this.state = {
      connected: false,
      keys: {}
    };
  }

  /**
   * Initialize device connection
   * @param {Object} connection - Connection instance (serial, usb-hid, etc.)
   */
  async connect(connection) {
    this.connection = connection;
    await connection.open();
    this.state.connected = true;
    console.log(`${this.manifest.device.name} connected`);
  }

  /**
   * Disconnect device
   */
  async disconnect() {
    if (this.connection) {
      await this.connection.close();
      this.connection = null;
    }
    this.state.connected = false;
    console.log(`${this.manifest.device.name} disconnected`);
  }

  /**
   * Send command to device
   * @param {string} command - Command name
   * @param {Object} data - Command data
   */
  async sendCommand(command, data) {
    if (!this.connection) {
      throw new Error('Device not connected');
    }

    const message = {
      command,
      data,
      timestamp: Date.now()
    };

    return await this.connection.send(JSON.stringify(message));
  }

  /**
   * Get device state
   */
  getState() {
    return { ...this.state };
  }
}

export default MyMacroBoard;
```

### Required Methods

- `connect(connection)`: Initialize connection
- `disconnect()`: Clean up connection

### Optional Methods

- `sendCommand(command, data)`: Send commands to device
- `getState()`: Get current device state
- `updateConfig(config)`: Update device configuration

## Step 4: Create UI Components

Create React components in `components/` directory:

```typescript
// components/KeyBinding.tsx
import React from 'react';

interface KeyBindingProps {
  device: any; // Your device instance
  manifest: any; // Device manifest
  connection: any; // Connection instance
}

export function KeyBinding({ device, manifest, connection }: KeyBindingProps) {
  const [keys, setKeys] = React.useState({});

  const handleKeyChange = async (keyId: string, binding: string) => {
    try {
      await device.sendCommand('setKeyBinding', { keyId, binding });
      setKeys(prev => ({ ...prev, [keyId]: binding }));
    } catch (error) {
      console.error('Failed to update key binding:', error);
    }
  };

  return (
    <div className="p-6">
      <h2 className="text-2xl font-bold mb-4">Key Binding</h2>
      <div className="grid grid-cols-4 gap-4">
        {Array.from({ length: manifest.capabilities.keyBinding.keys }).map((_, i) => (
          <div key={i} className="border rounded p-4">
            <label className="block mb-2">Key {i + 1}</label>
            <input
              type="text"
              value={keys[i] || ''}
              onChange={(e) => handleKeyChange(i.toString(), e.target.value)}
              className="w-full px-3 py-2 border rounded"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export default KeyBinding;
```

### Component Props

Components receive:
- `device`: Device instance (from entry point)
- `manifest`: Device manifest
- `connection`: Connection instance

## Step 5: Add Assets (Optional)

Place assets in `assets/` directory:

- Device icons: `device-icon.svg`
- Images: `hero-image.png`
- Custom styles: `styles.css`

Reference in manifest:

```json
{
  "device": {
    "image": "./assets/hero-image.png"
  }
}
```

## Step 6: Testing

### Manual Testing

1. Place module in `modules/community/your-device/`
2. Restart the application
3. Module should appear in device list
4. Test connection and UI components

### Unit Testing

Create `__tests__/` directory:

```javascript
// __tests__/device.test.js
import MyMacroBoard from '../index.js';

describe('MyMacroBoard', () => {
  let device;
  const manifest = {
    device: { name: 'Test Device' }
  };

  beforeEach(() => {
    device = new MyMacroBoard(manifest);
  });

  it('should initialize correctly', () => {
    expect(device.manifest).toBe(manifest);
    expect(device.state.connected).toBe(false);
  });

  it('should connect successfully', async () => {
    const mockConnection = {
      open: jest.fn().mockResolvedValue(),
      close: jest.fn().mockResolvedValue()
    };

    await device.connect(mockConnection);
    expect(device.state.connected).toBe(true);
  });
});
```

## Best Practices

### 1. Error Handling

Always handle errors gracefully:

```javascript
async function sendCommand(command, data) {
  try {
    if (!this.connection) {
      throw new Error('Device not connected');
    }
    return await this.connection.send(data);
  } catch (error) {
    console.error(`Command failed: ${command}`, error);
    throw error;
  }
}
```

### 2. State Management

Keep device state in sync:

```javascript
class Device {
  constructor(manifest) {
    this.state = {
      connected: false,
      config: {}
    };
    this.listeners = [];
  }

  on(event, callback) {
    this.listeners.push({ event, callback });
  }

  emit(event, data) {
    this.listeners
      .filter(l => l.event === event)
      .forEach(l => l.callback(data));
  }
}
```

### 3. Connection Management

Handle connection lifecycle:

```javascript
async connect(connection) {
  try {
    await connection.open();
    this.connection = connection;
    this.setupListeners();
    this.emit('connected');
  } catch (error) {
    this.emit('error', error);
    throw error;
  }
}

setupListeners() {
  this.connection.on('data', (data) => {
    this.handleData(data);
  });

  this.connection.on('error', (error) => {
    this.handleError(error);
  });
}
```

### 4. Documentation

Document your module:

```javascript
/**
 * My Macro Board Device Module
 * 
 * Supports up to 12 programmable keys with per-key RGB lighting.
 * 
 * @example
 * const device = new MyMacroBoard(manifest);
 * await device.connect(connection);
 * await device.sendCommand('setKey', { key: 0, value: 'Ctrl+C' });
 */
class MyMacroBoard {
  // ...
}
```

## Module Distribution

### For Official Modules

1. Submit to Spacebar Labs for review
2. Include tests and documentation
3. Sign manifest with official key

### For Community Modules

1. Share on GitHub or community forum
2. Include installation instructions
3. Provide support contact

## Troubleshooting

### Module Not Loading

- Check manifest.json syntax
- Verify entryPoint path is correct
- Check console for errors

### Component Not Rendering

- Verify component path in manifest
- Check component export (default or named)
- Ensure React is imported correctly

### Connection Issues

- Verify connection type matches device
- Check serial port permissions
- Review connection configuration in manifest

## Next Steps

- Read [Manifest System Documentation](./manifest-system.md)
- Review [API Reference](./api-reference.md)
- Check [Example Modules](../examples/) (coming soon)

