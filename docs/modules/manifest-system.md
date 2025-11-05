# Device Manifest System - Technical Documentation

## Overview

The device manifest system enables modular, plug-and-play hardware support in the Spacebar Labs application. Each device is represented by a self-contained module with a manifest file that describes its capabilities, requirements, and interface.

## Manifest Architecture

### File Structure

```
/modules
├── official/                    # Spacebar Labs official devices
│   ├── mp-01/
│   │   ├── manifest.json       # Device manifest
│   │   ├── index.js            # Main entry point
│   │   ├── package.json        # Dependencies
│   │   ├── components/         # UI components
│   │   ├── api/               # Device communication
│   │   ├── assets/            # Icons, images
│   │   └── locales/           # Translations
│   └── nano-01/
│       └── ...
└── community/                   # Third-party devices
    └── custom-macro-board/
        └── ...
```

## Core Manifest Schema

### Complete Manifest Example (MP-01)

```json
{
  "$schema": "https://spacebarlabs.com/schemas/device-manifest-v1.json",
  "manifestVersion": "1.0.0",
  
  "device": {
    "id": "mp-01",
    "name": "MP-01 Macropad",
    "manufacturer": "Spacebar Labs",
    "productId": "0x4D50",
    "vendorId": "0x5342",
    "serialPattern": "MP01-[A-Z0-9]{8}",
    "type": "macropad",
    "category": "input-device",
    "image": "./assets/mp-01-hero.png",
    "description": "16-key programmable macropad with RGB lighting"
  },

  "module": {
    "version": "1.0.0",
    "author": "Spacebar Labs",
    "license": "MIT",
    "repository": "https://github.com/spacebar-labs/mp-01-module",
    "entryPoint": "./index.js",
    "style": "./styles/main.css"
  },

  "signature": {
    "type": "RSA-SHA256",
    "publicKey": "spacebar-labs-public.pem",
    "hash": "3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c",
    "timestamp": "2024-01-01T00:00:00Z",
    "signer": "Spacebar Labs, Inc."
  },

  "connection": {
    "types": ["serial", "usb-hid"],
    "serial": {
      "baudRate": 115200,
      "dataBits": 8,
      "stopBits": 1,
      "parity": "none",
      "handshake": "custom",
      "autoDetect": true
    },
    "usbHid": {
      "usagePage": 0xFF60,
      "usage": 0x61,
      "reportSize": 64
    },
    "protocol": {
      "version": "2.0",
      "encoding": "binary",
      "endianness": "little",
      "checksumType": "crc32"
    }
  },

  "capabilities": {
    "lighting": {
      "enabled": true,
      "type": "rgb-per-key",
      "colors": 16777216,
      "effects": ["solid", "breathing", "wave", "reactive", "custom"],
      "zones": 16,
      "customizable": true
    },
    "keyBinding": {
      "enabled": true,
      "keys": 16,
      "layers": 4,
      "macroSupport": true,
      "remappable": true,
      "profiles": true
    },
    "macros": {
      "enabled": true,
      "maxLength": 1000,
      "storage": "device",
      "types": ["keypress", "text", "delay", "mouse"],
      "scripting": true
    },
    "firmware": {
      "updatable": true,
      "method": "dfu",
      "currentVersion": "3.2.1",
      "minVersion": "2.0.0",
      "maxSize": 262144
    },
    "storage": {
      "type": "flash",
      "size": 4096,
      "userAccessible": true
    },
    "display": {
      "enabled": false
    },
    "audio": {
      "enabled": false
    }
  },

  "requirements": {
    "app": {
      "minVersion": "1.0.0",
      "maxVersion": null
    },
    "os": {
      "windows": "10+",
      "macos": "10.15+",
      "linux": "kernel 5.4+"
    },
    "runtime": {
      "node": "18.0.0",
      "electron": "28.0.0"
    },
    "permissions": [
      "serial",
      "usb",
      "filesystem:read",
      "filesystem:write"
    ]
  },

  "ui": {
    "navigation": [
      {
        "id": "lighting",
        "label": "Lighting",
        "icon": "lightbulb",
        "component": "./components/Lighting",
        "order": 1,
        "enabled": true
      },
      {
        "id": "keybinding",
        "label": "Key Binding",
        "icon": "keyboard",
        "component": "./components/KeyBinding",
        "order": 2,
        "enabled": true
      },
      {
        "id": "macros",
        "label": "Macros",
        "icon": "code",
        "component": "./components/Macros",
        "order": 3,
        "enabled": true
      },
      {
        "id": "hardware",
        "label": "Hardware",
        "icon": "cpu",
        "component": "./components/Hardware",
        "order": 4,
        "enabled": true
      }
    ],
    "theme": {
      "primaryColor": "#6366f1",
      "accentColor": "#8b5cf6",
      "customCSS": true
    },
    "layout": {
      "type": "standard",
      "customizable": false
    }
  },

  "api": {
    "version": "1.0",
    "endpoints": {
      "firmware": "https://api.spacebarlabs.com/firmware/mp-01",
      "profiles": "https://api.spacebarlabs.com/profiles/mp-01",
      "updates": "https://api.spacebarlabs.com/updates/mp-01"
    },
    "authentication": {
      "required": false,
      "type": "api-key"
    }
  },

  "dependencies": {
    "serialport": "^12.0.0",
    "usb": "^2.11.0",
    "color": "^4.2.3"
  },

  "hooks": {
    "onConnect": "./hooks/onConnect.js",
    "onDisconnect": "./hooks/onDisconnect.js",
    "onFirmwareUpdate": "./hooks/onFirmwareUpdate.js",
    "beforeUnload": "./hooks/cleanup.js"
  },

  "localization": {
    "defaultLanguage": "en",
    "supportedLanguages": ["en", "es", "fr", "de", "ja", "zh"],
    "translationPath": "./locales"
  },

  "metadata": {
    "website": "https://spacebarlabs.com/products/mp-01",
    "documentation": "https://docs.spacebarlabs.com/mp-01",
    "support": "support@spacebarlabs.com",
    "changelog": "./CHANGELOG.md",
    "eula": "./LICENSE.md"
  }
}
```

## Manifest Variations

### Community Device Manifest (Unsigned)

```json
{
  "$schema": "https://spacebarlabs.com/schemas/device-manifest-v1.json",
  "manifestVersion": "1.0.0",
  
  "device": {
    "id": "community-macro-xl",
    "name": "Macro XL Board",
    "manufacturer": "Community Developer",
    "type": "macropad",
    "category": "input-device"
  },

  "module": {
    "version": "0.5.0",
    "author": "JohnDoe",
    "license": "GPL-3.0"
  },

  "signature": null,  // No signature for community devices

  "warning": {
    "unsigned": true,
    "message": "This is a community-developed module",
    "risks": [
      "Not verified by Spacebar Labs",
      "May void warranty",
      "Use at your own risk"
    ]
  }
  
  // ... rest of manifest
}
```

### Minimal Device Manifest

```json
{
  "$schema": "https://spacebarlabs.com/schemas/device-manifest-v1.json",
  "manifestVersion": "1.0.0",
  
  "device": {
    "id": "simple-button",
    "name": "Simple USB Button",
    "type": "button"
  },

  "module": {
    "version": "1.0.0",
    "entryPoint": "./index.js"
  },

  "connection": {
    "types": ["usb-hid"]
  },

  "capabilities": {
    "keyBinding": {
      "enabled": true,
      "keys": 1
    }
  },

  "ui": {
    "navigation": [
      {
        "id": "config",
        "label": "Configuration",
        "component": "./components/Config"
      }
    ]
  }
}
```

## Implementation Details

### Manifest Loading System

```javascript
// manifest-loader.js
class ManifestLoader {
  constructor() {
    this.manifests = new Map();
    this.validators = new ManifestValidator();
  }

  async loadManifest(modulePath) {
    const manifestPath = path.join(modulePath, 'manifest.json');
    
    try {
      // 1. Read manifest file
      const rawManifest = await fs.readFile(manifestPath, 'utf8');
      const manifest = JSON.parse(rawManifest);
      
      // 2. Validate schema
      await this.validators.validateSchema(manifest);
      
      // 3. Verify signature (if present)
      if (manifest.signature) {
        const isValid = await this.verifySignature(manifest);
        manifest.verified = isValid;
      } else {
        manifest.verified = false;
      }
      
      // 4. Check compatibility
      this.checkCompatibility(manifest);
      
      // 5. Load dependencies
      await this.loadDependencies(manifest);
      
      // 6. Register manifest
      this.manifests.set(manifest.device.id, manifest);
      
      return manifest;
      
    } catch (error) {
      throw new ManifestError(`Failed to load manifest: ${error.message}`);
    }
  }

  async verifySignature(manifest) {
    const { signature } = manifest;
    
    if (!signature) return false;
    
    // Verify the manifest hasn't been tampered with
    const manifestCopy = { ...manifest };
    delete manifestCopy.signature;
    
    const hash = crypto
      .createHash('sha256')
      .update(JSON.stringify(manifestCopy))
      .digest('hex');
    
    return hash === signature.hash && 
           await this.verifyPublicKey(signature.publicKey);
  }
}
```

### Device Module Interface

```javascript
// device-module.js
class DeviceModule {
  constructor(manifest, container) {
    this.manifest = manifest;
    this.container = container;
    this.components = new Map();
    this.connection = null;
  }

  async initialize() {
    // Load entry point
    const EntryPoint = await import(this.manifest.module.entryPoint);
    this.instance = new EntryPoint.default(this.manifest);
    
    // Load UI components
    for (const nav of this.manifest.ui.navigation) {
      const Component = await import(nav.component);
      this.components.set(nav.id, Component.default);
    }
    
    // Setup hooks
    await this.setupHooks();
    
    // Initialize connection
    await this.initializeConnection();
  }

  async initializeConnection() {
    const { connection } = this.manifest;
    
    for (const type of connection.types) {
      try {
        if (type === 'serial') {
          this.connection = new SerialConnection(connection.serial);
        } else if (type === 'usb-hid') {
          this.connection = new USBHIDConnection(connection.usbHid);
        }
        
        await this.connection.open();
        break;
      } catch (error) {
        console.warn(`Failed to connect via ${type}:`, error);
      }
    }
  }

  renderComponent(componentId) {
    const Component = this.components.get(componentId);
    if (!Component) return null;
    
    return React.createElement(Component, {
      device: this.instance,
      manifest: this.manifest,
      connection: this.connection
    });
  }
}
```

### Dynamic Navigation Generation

```javascript
// navigation-generator.js
class NavigationGenerator {
  generateNavigation(manifest) {
    const navigation = [];
    
    // Add device-specific navigation
    if (manifest.ui?.navigation) {
      navigation.push(...manifest.ui.navigation
        .filter(item => item.enabled !== false)
        .sort((a, b) => (a.order || 999) - (b.order || 999))
        .map(item => ({
          id: item.id,
          label: item.label,
          icon: item.icon,
          component: item.component,
          deviceId: manifest.device.id
        }))
      );
    }
    
    // Add separator
    navigation.push({ type: 'separator' });
    
    // Add persistent items
    navigation.push(
      { id: 'settings', label: 'Settings', icon: 'settings', persistent: true },
      { id: 'donate', label: 'Donate', icon: 'heart', persistent: true }
    );
    
    return navigation;
  }
}
```

### Capability Detection

```javascript
// capability-manager.js
class CapabilityManager {
  constructor(manifest) {
    this.capabilities = manifest.capabilities || {};
  }

  hasCapability(capability) {
    return this.capabilities[capability]?.enabled === true;
  }

  getCapabilityConfig(capability) {
    return this.capabilities[capability] || null;
  }

  // Check if device supports a specific feature
  supports(feature) {
    switch (feature) {
      case 'rgb-lighting':
        return this.capabilities.lighting?.type === 'rgb-per-key';
      
      case 'multi-layer':
        return this.capabilities.keyBinding?.layers > 1;
      
      case 'scripting':
        return this.capabilities.macros?.scripting === true;
      
      case 'firmware-update':
        return this.capabilities.firmware?.updatable === true;
      
      default:
        return false;
    }
  }

  // Get UI components to render based on capabilities
  getEnabledComponents() {
    const components = [];
    
    if (this.hasCapability('lighting')) {
      components.push('lighting');
    }
    if (this.hasCapability('keyBinding')) {
      components.push('keybinding');
    }
    if (this.hasCapability('macros')) {
      components.push('macros');
    }
    
    return components;
  }
}
```

### Manifest Validation

```javascript
// manifest-validator.js
class ManifestValidator {
  async validateSchema(manifest) {
    const schema = await this.loadSchema(manifest.$schema);
    
    const ajv = new Ajv();
    const validate = ajv.compile(schema);
    const valid = validate(manifest);
    
    if (!valid) {
      throw new ValidationError(validate.errors);
    }
  }

  validateRequirements(manifest) {
    const { requirements } = manifest;
    
    // Check app version
    if (requirements?.app?.minVersion) {
      if (!semver.gte(APP_VERSION, requirements.app.minVersion)) {
        throw new Error(`App version ${APP_VERSION} is below minimum ${requirements.app.minVersion}`);
      }
    }
    
    // Check OS compatibility
    const platform = process.platform;
    if (requirements?.os?.[platform]) {
      // Platform-specific checks
    }
    
    // Check permissions
    if (requirements?.permissions) {
      for (const permission of requirements.permissions) {
        if (!this.hasPermission(permission)) {
          throw new Error(`Missing required permission: ${permission}`);
        }
      }
    }
  }
}
```

### Hot Module Replacement

```javascript
// hot-reload.js
class HotModuleReloader {
  async reloadModule(deviceId) {
    const oldModule = this.modules.get(deviceId);
    
    // Save current state
    const state = await oldModule.saveState();
    
    // Cleanup old module
    await oldModule.cleanup();
    
    // Clear require cache
    this.clearRequireCache(oldModule.path);
    
    // Reload manifest and module
    const manifest = await this.manifestLoader.loadManifest(oldModule.path);
    const newModule = new DeviceModule(manifest);
    
    // Initialize and restore state
    await newModule.initialize();
    await newModule.restoreState(state);
    
    // Update registry
    this.modules.set(deviceId, newModule);
    
    // Notify UI
    this.emit('module-reloaded', deviceId);
  }
}
```

## Security Considerations

### Signature Verification Flow

```
1. Read manifest.json
2. Extract signature block
3. Remove signature from manifest
4. Calculate hash of remaining content
5. Verify hash against signature using public key
6. Check certificate chain (if applicable)
7. Mark as verified/unverified
```

### Sandboxing Community Modules

```javascript
// sandbox.js
class ModuleSandbox {
  constructor(manifest) {
    this.manifest = manifest;
    this.vm = new VM({
      timeout: 1000,
      sandbox: {
        // Limited API surface
        console: console,
        setTimeout: setTimeout,
        Buffer: Buffer
      }
    });
  }

  async execute(code) {
    if (!this.manifest.verified) {
      // Additional restrictions for unverified modules
      this.vm.setLimit('memory', 50 * 1024 * 1024); // 50MB
      this.vm.setLimit('cpu', 50); // 50% CPU
    }
    
    return this.vm.run(code);
  }
}
```

## Benefits of This System

1. **Modularity**: Each device is completely self-contained
2. **Discoverability**: Apps can automatically detect and load compatible devices
3. **Versioning**: Clear compatibility requirements and version management
4. **Security**: Signature verification for official modules
5. **Extensibility**: Community can create modules without modifying core app
6. **Consistency**: Standardized interface for all devices
7. **Flexibility**: Devices can declare their exact capabilities
8. **Localization**: Built-in support for multiple languages
9. **Updates**: Devices can be updated independently of the main app
10. **Documentation**: Self-documenting through manifest structure

## Example: Adding a New Device

To add support for a new device:

1. Create module folder structure
2. Write manifest.json with device specifications
3. Implement device communication in index.js
4. Create UI components for each capability
5. Add assets (icons, images)
6. Sign manifest (for official devices)
7. Place in modules/official/ or modules/community/
8. App automatically discovers and loads on next start

The manifest system makes your application truly extensible while maintaining security and consistency across all supported hardware.