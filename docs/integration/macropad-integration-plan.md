# Macropad Integration Plan

## Overview

This document outlines the plan to integrate the existing ESP32 macropad code (Svelte frontend + firmware) into our React Electron launchpad application.

## Current Macropad System Analysis

### Frontend Features (Svelte)
- **Macros Management**: Create/edit/delete complex macro sequences
- **Lighting Control**: RGB LED configuration with layer-based colors
- **Configuration Editor**: Direct JSON editing of device configs
- **Real-time Updates**: WebSocket connection for live feedback
- **WiFi Management**: Network configuration and connection status
- **Firmware Updates**: OTA update management
- **Visual Layout**: Button mapping and encoder configuration

### Firmware Features (ESP32-S3)
- **WiFi Web Server**: RESTful API on `192.168.4.1` (AP mode) or network IP
- **HID Implementation**: Full keyboard, mouse, consumer control emulation
- **Layer System**: Multiple configuration layers with switching
- **Macro Execution**: Complex sequences with delays and key combinations
- **LED Control**: RGB lighting with animations and effects
- **Display Support**: OLED display for status and information
- **Encoder Support**: Rotary encoders with button press detection
- **OTA Updates**: Over-the-air firmware update capability

## Integration Strategy

### Phase 1: Communication Layer

#### 1.1 WiFi Device Discovery
```typescript
// src/main/services/WiFiDiscovery.ts
class WiFiDiscovery {
  async scanForMacropads(): Promise<MacropadDevice[]>
  async connectToDevice(ip: string): Promise<boolean>
  async testConnection(ip: string): Promise<boolean>
}
```

#### 1.2 REST API Client
```typescript
// src/main/api/MacropadAPI.ts
class MacropadAPI {
  // Configuration endpoints
  async getConfig(type: 'info' | 'components' | 'actions' | 'leds' | 'reports'): Promise<any>
  async updateConfig(type: string, data: any): Promise<boolean>
  
  // Macro endpoints
  async getAllMacros(): Promise<Macro[]>
  async getMacro(id: string): Promise<Macro>
  async saveMacro(macro: Macro): Promise<boolean>
  async deleteMacro(id: string): Promise<boolean>
  
  // System endpoints
  async getStatus(): Promise<SystemStatus>
  async reboot(): Promise<boolean>
  async factoryReset(): Promise<boolean>
}
```

#### 1.3 WebSocket Manager
```typescript
// src/main/services/WebSocketManager.ts
class WebSocketManager {
  async connect(deviceIP: string): Promise<void>
  onDeviceEvent(callback: (event: DeviceEvent) => void): void
  onStatusUpdate(callback: (status: StatusUpdate) => void): void
}
```

### Phase 2: React Component Conversion

#### 2.1 Core Components to Convert

**From Svelte → React:**

1. **MacroEditor** (`MacroCard.svelte` → `MacroEditor.tsx`)
   - Macro creation/editing interface
   - Command sequence builder
   - Drag-and-drop command ordering

2. **LightingControl** (`LEDGrid.svelte` → `LightingControl.tsx`)
   - RGB color picker for each key
   - Layer-based lighting configuration
   - Animation effects selection

3. **KeymapEditor** (`Button.svelte` → `KeymapEditor.tsx`)
   - Visual key mapping interface
   - HID key code assignment
   - Modifier key combinations

4. **ConfigurationEditor** (`JsonEditor.svelte` → `ConfigurationEditor.tsx`)
   - Raw JSON configuration editing
   - Schema validation
   - Import/export functionality

5. **DeviceStatus** (`WiFiStatus.svelte` → `DeviceStatus.tsx`)
   - Connection status display
   - Device information panel
   - Network configuration

#### 2.2 Enhanced MP-01 Pages

**Update existing pages with new functionality:**

```typescript
// src/renderer/components/pages/mp01/MacrosPage.tsx
interface MacrosPageProps {
  device: ConnectedDevice;
  onMacroUpdate: (macros: Macro[]) => void;
}

// Features:
// - List all device macros
// - Create/edit macro sequences
// - Test macro execution
// - Import/export macro collections
```

```typescript
// src/renderer/components/pages/mp01/LightingPage.tsx
interface LightingPageProps {
  device: ConnectedDevice;
  onLightingUpdate: (config: LightingConfig) => void;
}

// Features:
// - Per-key RGB configuration
// - Layer-based lighting
// - Animation effects
// - Brightness control
```

```typescript
// src/renderer/components/pages/mp01/KeyBindingPage.tsx
interface KeyBindingPageProps {
  device: ConnectedDevice;
  onKeysUpdate: (keymap: KeymapConfig) => void;
}

// Features:
// - Visual keymap editor
// - HID key assignment
// - Modifier combinations
// - Layer switching keys
```

### Phase 3: Type Definitions

#### 3.1 Device Types
```typescript
// src/shared/types/macropad.ts
interface MacropadDevice {
  id: string;
  name: string;
  ip: string;
  version: string;
  status: 'connected' | 'disconnected' | 'error';
  capabilities: {
    buttons: number;
    encoders: number;
    leds: boolean;
    display: boolean;
    layers: number;
  };
}

interface Macro {
  id: string;
  name: string;
  description: string;
  commands: MacroCommand[];
}

interface MacroCommand {
  type: 'key_press' | 'key_release' | 'delay' | 'type_text' | 'layer_switch';
  data: any;
}

interface LightingConfig {
  layers: Record<string, LayerLighting>;
  animations: AnimationConfig[];
  brightness: number;
}

interface KeymapConfig {
  layers: Record<string, Record<string, KeyAction>>;
  defaultLayer: string;
}
```

### Phase 4: IPC Integration

#### 4.1 Main Process Handlers
```typescript
// src/main/ipc/macropadHandlers.ts
export function setupMacropadHandlers() {
  // Device discovery and connection
  ipcMain.handle('macropad:discover', async () => {
    return await wifiDiscovery.scanForMacropads();
  });
  
  ipcMain.handle('macropad:connect', async (_, deviceIP: string) => {
    return await macropadAPI.connect(deviceIP);
  });
  
  // Configuration management
  ipcMain.handle('macropad:getConfig', async (_, type: string) => {
    return await macropadAPI.getConfig(type);
  });
  
  ipcMain.handle('macropad:updateConfig', async (_, type: string, data: any) => {
    return await macropadAPI.updateConfig(type, data);
  });
  
  // Macro management
  ipcMain.handle('macropad:getMacros', async () => {
    return await macropadAPI.getAllMacros();
  });
  
  ipcMain.handle('macropad:saveMacro', async (_, macro: Macro) => {
    return await macropadAPI.saveMacro(macro);
  });
}
```

#### 4.2 Renderer Process API
```typescript
// src/preload/macropadAPI.ts
export const macropadAPI = {
  // Device management
  discoverDevices: () => ipcRenderer.invoke('macropad:discover'),
  connectToDevice: (ip: string) => ipcRenderer.invoke('macropad:connect', ip),
  
  // Configuration
  getConfig: (type: string) => ipcRenderer.invoke('macropad:getConfig', type),
  updateConfig: (type: string, data: any) => ipcRenderer.invoke('macropad:updateConfig', type, data),
  
  // Macros
  getMacros: () => ipcRenderer.invoke('macropad:getMacros'),
  saveMacro: (macro: Macro) => ipcRenderer.invoke('macropad:saveMacro', macro),
  
  // Real-time events
  onDeviceEvent: (callback: (event: DeviceEvent) => void) => {
    ipcRenderer.on('macropad:deviceEvent', (_, event) => callback(event));
  }
};
```

### Phase 5: Enhanced MP-01 Manifest

#### 5.1 Updated Manifest
```json
{
  "device": {
    "id": "mp-01",
    "name": "MP-01",
    "manufacturer": "Spacebar Labs",
    "type": "macropad",
    "category": "productivity",
    "description": "8-key programmable macropad with RGB lighting"
  },
  "connection": {
    "types": ["wifi", "usb-hid"],
    "wifi": {
      "defaultIP": "192.168.4.1",
      "discoveryPort": 80,
      "protocol": "http"
    }
  },
  "capabilities": {
    "macros": {
      "enabled": true,
      "maxMacros": 100,
      "maxCommands": 50,
      "supportedTypes": ["key_press", "delay", "type_text", "layer_switch"]
    },
    "lighting": {
      "enabled": true,
      "type": "rgb-per-key",
      "colors": 16777216,
      "effects": ["solid", "breathing", "wave", "reactive"],
      "layers": true
    },
    "layers": {
      "enabled": true,
      "maxLayers": 4,
      "switchable": true
    },
    "keyBinding": {
      "enabled": true,
      "hidSupport": true,
      "modifierKeys": true
    }
  },
  "ui": {
    "navigation": [
      {
        "id": "macros",
        "label": "Macros",
        "icon": "command",
        "component": "./components/mp01/Macros",
        "order": 10
      },
      {
        "id": "lighting",
        "label": "Lighting",
        "icon": "lightbulb",
        "component": "./components/mp01/Lighting",
        "order": 20
      },
      {
        "id": "keybinding",
        "label": "Key Binding",
        "icon": "keyboard",
        "component": "./components/mp01/KeyBinding",
        "order": 30
      },
      {
        "id": "firmware",
        "label": "Firmware",
        "icon": "upload",
        "component": "./components/Firmware",
        "order": 99
      }
    ]
  }
}
```

### Phase 6: Implementation Timeline

#### Week 1: Foundation
- [ ] Set up WiFi discovery service
- [ ] Implement basic REST API client
- [ ] Add macropad types to shared types
- [ ] Update MP-01 manifest with new capabilities

#### Week 2: Core Components
- [ ] Convert MacroEditor from Svelte to React
- [ ] Convert LightingControl from Svelte to React
- [ ] Implement basic device connection UI
- [ ] Add IPC handlers for device communication

#### Week 3: Advanced Features
- [ ] Convert KeymapEditor component
- [ ] Implement WebSocket real-time updates
- [ ] Add configuration import/export
- [ ] Create device status monitoring

#### Week 4: Polish & Testing
- [ ] Error handling and offline modes
- [ ] Performance optimization
- [ ] Documentation updates
- [ ] End-to-end testing with hardware

## Firmware Compatibility

### Current Firmware API Support
The existing ESP32 firmware provides all necessary endpoints:
- ✅ Configuration management (`/api/config/*`)
- ✅ Macro management (`/api/macros/*`)
- ✅ System status (`/api/status`)
- ✅ WebSocket events for real-time updates
- ✅ OTA firmware updates

### Recommended Firmware Enhancements
1. **Device Discovery**: Add mDNS/Bonjour for automatic device discovery
2. **Authentication**: Add basic auth for security
3. **Batch Operations**: Support bulk configuration updates
4. **Backup/Restore**: Add full device backup capabilities

## Development Considerations

### Electron-Specific Adaptations
1. **Network Access**: Ensure renderer has network permissions
2. **File System**: Use Electron's file system APIs for config storage
3. **Updates**: Integrate with existing update system
4. **Security**: Validate all device communications

### User Experience
1. **Auto-Discovery**: Automatically find devices on network
2. **Offline Mode**: Cache configurations for offline editing
3. **Multi-Device**: Support multiple connected macropads
4. **Sync Status**: Clear indication of device sync state

### Performance
1. **Lazy Loading**: Load device configurations on-demand
2. **Caching**: Cache frequently accessed configurations
3. **Debouncing**: Debounce rapid configuration changes
4. **Background Sync**: Sync changes in background

## Migration Path

1. **Start with MP-01**: Focus integration on existing MP-01 device
2. **Parallel Development**: Keep existing Svelte app functional during transition
3. **Feature Parity**: Ensure React version matches Svelte functionality
4. **Gradual Migration**: Move users from Svelte to Electron app
5. **Deprecation**: Eventually deprecate standalone Svelte app

## Success Metrics

- [ ] All Svelte features converted to React
- [ ] WiFi device discovery working reliably
- [ ] Real-time device synchronization functional
- [ ] Firmware update process integrated
- [ ] Performance matches or exceeds Svelte version
- [ ] User testing validates improved experience
