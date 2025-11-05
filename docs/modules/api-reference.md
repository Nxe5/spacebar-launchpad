# Device Module API Reference

This document describes the API that device modules must implement and can use.

## Module Entry Point

### Class Structure

Device modules must export a default class from their entry point:

```javascript
class MyDevice {
  constructor(manifest) {
    this.manifest = manifest;
    this.connection = null;
  }
}

export default MyDevice;
```

### Constructor

The constructor receives the device manifest:

```javascript
constructor(manifest) {
  this.manifest = manifest;
  // Initialize device state
}
```

**Parameters:**
- `manifest` (DeviceManifest): The loaded device manifest

## Required Methods

### `connect(connection)`

Called when the device is connected.

```javascript
async connect(connection) {
  this.connection = connection;
  await connection.open();
  // Initialize device
}
```

**Parameters:**
- `connection` (Connection): Connection instance (Serial, USB HID, etc.)

**Returns:** `Promise<void>`

**Example:**
```javascript
async connect(connection) {
  try {
    await connection.open();
    this.connection = connection;
    await this.initializeDevice();
  } catch (error) {
    throw new Error(`Failed to connect: ${error.message}`);
  }
}
```

### `disconnect()`

Called when the device is disconnected.

```javascript
async disconnect() {
  if (this.connection) {
    await this.connection.close();
    this.connection = null;
  }
  // Cleanup
}
```

**Returns:** `Promise<void>`

**Example:**
```javascript
async disconnect() {
  if (this.connection) {
    try {
      await this.connection.close();
    } finally {
      this.connection = null;
      this.state.connected = false;
    }
  }
}
```

## Connection API

### Serial Connection

```javascript
class SerialConnection {
  async open() {
    // Opens serial port
  }

  async close() {
    // Closes serial port
  }

  async send(data) {
    // Sends data to device
  }

  async receive() {
    // Receives data from device
  }

  on(event, callback) {
    // Register event listener
  }

  off(event, callback) {
    // Remove event listener
  }
}
```

**Events:**
- `data`: Data received from device
- `error`: Connection error
- `close`: Connection closed

**Example:**
```javascript
async connect(connection) {
  await connection.open();
  
  connection.on('data', (data) => {
    this.handleData(data);
  });
  
  connection.on('error', (error) => {
    this.handleError(error);
  });
  
  this.connection = connection;
}
```

### USB HID Connection

```javascript
class USBHIDConnection {
  async open() {
    // Opens USB device
  }

  async close() {
    // Closes USB device
  }

  async send(data) {
    // Sends HID report
  }

  async receive() {
    // Receives HID report
  }
}
```

## Optional Methods

### `sendCommand(command, data)`

Send a command to the device.

```javascript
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
```

**Parameters:**
- `command` (string): Command name
- `data` (object): Command data

**Returns:** `Promise<any>`

### `getState()`

Get current device state.

```javascript
getState() {
  return {
    connected: this.connection !== null,
    config: this.config,
    // ... other state
  };
}
```

**Returns:** `object`

### `updateConfig(config)`

Update device configuration.

```javascript
async updateConfig(config) {
  this.config = { ...this.config, ...config };
  await this.sendCommand('updateConfig', this.config);
}
```

**Parameters:**
- `config` (object): Configuration updates

**Returns:** `Promise<void>`

### `getCapabilities()`

Get device capabilities.

```javascript
getCapabilities() {
  return this.manifest.capabilities || {};
}
```

**Returns:** `object`

## Event System

### Emitting Events

```javascript
class MyDevice {
  constructor(manifest) {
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

**Example:**
```javascript
// In device module
this.emit('stateChanged', { connected: true });

// In application
device.on('stateChanged', (state) => {
  console.log('State changed:', state);
});
```

## UI Components

### Component Props

Components receive these props:

```typescript
interface ComponentProps {
  device: Device;        // Device instance
  manifest: DeviceManifest;  // Device manifest
  connection: Connection;     // Connection instance
}
```

### Component Structure

```typescript
import React from 'react';

interface LightingProps {
  device: any;
  manifest: any;
  connection: any;
}

export function Lighting({ device, manifest, connection }: LightingProps) {
  const [state, setState] = React.useState({});

  const handleChange = async (value: any) => {
    try {
      await device.sendCommand('setLighting', value);
      setState(value);
    } catch (error) {
      console.error('Failed to update lighting:', error);
    }
  };

  return (
    <div className="p-6">
      <h2>Lighting</h2>
      {/* Component UI */}
    </div>
  );
}

export default Lighting;
```

### Export Format

Components can be exported as:

```typescript
// Default export
export default Lighting;

// Named export
export { Lighting };
```

## Error Handling

### Custom Errors

```javascript
class DeviceError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'DeviceError';
    this.code = code;
  }
}

// Usage
throw new DeviceError('Connection failed', 'CONNECTION_ERROR');
```

### Error Handling Pattern

```javascript
async sendCommand(command, data) {
  try {
    if (!this.connection) {
      throw new DeviceError('Device not connected', 'NOT_CONNECTED');
    }

    return await this.connection.send({ command, data });
  } catch (error) {
    if (error instanceof DeviceError) {
      throw error;
    }
    throw new DeviceError(`Command failed: ${error.message}`, 'COMMAND_ERROR');
  }
}
```

## State Management

### Device State

```javascript
class MyDevice {
  constructor(manifest) {
    this.state = {
      connected: false,
      config: {},
      // Device-specific state
    };
  }

  getState() {
    return { ...this.state };
  }

  setState(updates) {
    this.state = { ...this.state, ...updates };
    this.emit('stateChanged', this.state);
  }
}
```

## Configuration

### Reading Configuration

```javascript
// From manifest
const capabilities = this.manifest.capabilities;

// From connection
const baudRate = this.manifest.connection.serial.baudRate;
```

### Storing Configuration

```javascript
class MyDevice {
  constructor(manifest) {
    this.config = {
      // Default config
      ...manifest.capabilities,
    };
  }

  async updateConfig(updates) {
    this.config = { ...this.config, ...updates };
    await this.saveConfig();
  }

  async saveConfig() {
    // Save to device or local storage
  }
}
```

## Utility Functions

### Data Validation

```javascript
function validateCommand(command, data) {
  if (!command || typeof command !== 'string') {
    throw new Error('Invalid command');
  }
  
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid data');
  }
  
  return true;
}
```

### Data Formatting

```javascript
function formatMessage(command, data) {
  return JSON.stringify({
    command,
    data,
    timestamp: Date.now(),
    checksum: calculateChecksum(data)
  });
}
```

## Best Practices

1. **Error Handling**: Always handle errors gracefully
2. **State Management**: Keep device state synchronized
3. **Event System**: Use events for async operations
4. **Validation**: Validate all inputs and outputs
5. **Documentation**: Document public methods
6. **Testing**: Write tests for device logic

## Examples

### Complete Device Module

```javascript
class MyMacroBoard {
  constructor(manifest) {
    this.manifest = manifest;
    this.connection = null;
    this.state = {
      connected: false,
      keys: {}
    };
    this.listeners = [];
  }

  async connect(connection) {
    try {
      await connection.open();
      this.connection = connection;
      this.setState({ connected: true });
      
      connection.on('data', (data) => this.handleData(data));
      connection.on('error', (error) => this.handleError(error));
    } catch (error) {
      throw new Error(`Connection failed: ${error.message}`);
    }
  }

  async disconnect() {
    if (this.connection) {
      await this.connection.close();
      this.connection = null;
      this.setState({ connected: false });
    }
  }

  async sendCommand(command, data) {
    if (!this.connection) {
      throw new Error('Device not connected');
    }

    const message = this.formatMessage(command, data);
    return await this.connection.send(message);
  }

  getState() {
    return { ...this.state };
  }

  setState(updates) {
    this.state = { ...this.state, ...updates };
    this.emit('stateChanged', this.state);
  }

  on(event, callback) {
    this.listeners.push({ event, callback });
  }

  emit(event, data) {
    this.listeners
      .filter(l => l.event === event)
      .forEach(l => l.callback(data));
  }

  formatMessage(command, data) {
    return JSON.stringify({ command, data, timestamp: Date.now() });
  }

  handleData(data) {
    // Process incoming data
  }

  handleError(error) {
    console.error('Device error:', error);
    this.emit('error', error);
  }
}

export default MyMacroBoard;
```

## Next Steps

- [Creating Device Modules](./creating-modules.md)
- [Manifest System](./manifest-system.md)
- [Main Process API](../api/main-process.md)

