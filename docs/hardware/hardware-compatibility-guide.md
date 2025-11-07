# Hardware Compatibility Guide

## Overview

This guide explains how to make your hardware device compatible with the Spacebar Launchpad. The launchpad uses a **manifest-based system** to recognize and configure devices. This document covers all requirements, protocols, and best practices for hardware integration.

## Table of Contents

1. [Quick Start](#quick-start)
2. [Device Recognition Methods](#device-recognition-methods)
3. [Manifest Requirements](#manifest-requirements)
4. [Communication Protocols](#communication-protocols)
5. [Firmware Requirements](#firmware-requirements)
6. [Module Development](#module-development)
7. [Testing & Validation](#testing--validation)
8. [Best Practices](#best-practices)

---

## Quick Start

To make your device compatible with Spacebar Launchpad, you need:

1. **Device Manifest** - JSON file describing your device
2. **Module Entry Point** - JavaScript module for device-specific logic
3. **Communication Protocol** - Serial, USB HID, or WiFi support
4. **Device Identification** - Firmware must identify itself

**Minimum Requirements:**
- Device must be able to communicate via at least one method (Serial/USB HID/WiFi)
- Firmware must respond to identification queries
- Device must have a unique identifier (Vendor ID + Product ID, or serial number pattern)

---

## Device Recognition Methods

The launchpad uses multiple methods to detect and identify devices:

### 1. USB Device Detection (Primary)

**How it works:**
- Launchpad scans USB devices using `usb` library
- Matches devices by Vendor ID (VID) and Product ID (PID)
- Maps USB device to serial port or HID interface

**Requirements:**
```json
{
  "device": {
    "vendorId": "0x5342",    // Your USB Vendor ID (hex)
    "productId": "0x4D50",    // Your USB Product ID (hex)
    "serialPattern": "MP01-[A-Z0-9]{8}"  // Optional: Serial number pattern
  }
}
```

**Firmware Implementation:**
```cpp
// In your firmware (Arduino/ESP32)
#define USB_VID 0x5342
#define USB_PID 0x4D50
#define USB_SERIAL "MP01-12345678"
```

### 2. Serial Port Identification (Secondary)

**How it works:**
- Launchpad scans all serial ports
- Sends identification command to each port
- Parses device response to match manifest

**Protocol:**
```
Client → Device: IDENTIFY\n
Device → Client: OK:{"name":"Device Name","manufacturer":"Your Company","model":"MODEL-1","version":"1.0.0"}\n
```

**Firmware Implementation:**
```cpp
void handleSerialCommands() {
  if (Serial.available()) {
    String command = Serial.readStringUntil('\n');
    command.trim();
    
    if (command == "IDENTIFY") {
      // Return device identification JSON
      Serial.println("OK:{\"name\":\"My Device\",\"manufacturer\":\"My Company\",\"model\":\"MODEL-1\",\"version\":\"1.0.0\"}");
    }
  }
}
```

### 3. WiFi Discovery (Optional)

**How it works:**
- Device broadcasts mDNS service
- Launchpad discovers devices on network
- Matches by service name or device info

**Requirements:**
```json
{
  "connection": {
    "types": ["wifi"],
    "wifi": {
      "defaultIP": "192.168.4.1",
      "discoveryPort": 80,
      "protocol": "http",
      "apiBase": "/api",
      "autoDiscover": true
    }
  }
}
```

**Firmware Implementation:**
```cpp
// ESP32 mDNS example
#include <ESPmDNS.h>

void setup() {
  MDNS.begin("my-device");
  MDNS.addService("http", "tcp", 80);
  // Device info available at /api/info
}
```

---

## Manifest Requirements

### Required Fields

Every device manifest **must** include:

```json
{
  "$schema": "https://spacebarlabs.com/schemas/device-manifest-v1.json",
  "manifestVersion": "1.0.0",
  
  "device": {
    "id": "unique-device-id",           // REQUIRED: Unique identifier (lowercase, hyphens)
    "name": "Device Display Name",       // REQUIRED: Human-readable name
    "manufacturer": "Your Company",      // REQUIRED: Manufacturer name
    "type": "macropad",                  // REQUIRED: Device type
    "vendorId": "0x5342",                // RECOMMENDED: USB Vendor ID
    "productId": "0x4D50",               // RECOMMENDED: USB Product ID
    "serialPattern": "DEV-[A-Z0-9]{8}"  // OPTIONAL: Serial number regex pattern
  },
  
  "module": {
    "version": "1.0.0",                  // REQUIRED: Module version
    "author": "Your Name",                // REQUIRED: Author name
    "entryPoint": "./index.js"            // REQUIRED: Module entry point
  },
  
  "connection": {
    "types": ["serial"],                 // REQUIRED: At least one connection type
    "serial": {                          // REQUIRED if using serial
      "baudRate": 115200,
      "dataBits": 8,
      "stopBits": 1,
      "parity": "none",
      "handshake": "custom",
      "autoDetect": true
    }
  }
}
```

### Device ID Format

- **Format**: Lowercase alphanumeric with hyphens
- **Examples**: `mp-01`, `nano-01`, `custom-device-v2`
- **Rules**:
  - Must be unique across all devices
  - No spaces or special characters (except hyphens)
  - Should be descriptive and versioned

### Device Type Values

Common device types:
- `macropad` - Programmable keyboard/macropad
- `pentest-player` - Pentesting device with audio
- `input-device` - Generic input device
- `audio-device` - Audio playback device
- `custom` - Custom device type

---

## Communication Protocols

### Serial Communication

**Protocol Format:**
```
COMMAND:ARGUMENTS\n
```

**Required Commands:**

1. **IDENTIFY** - Device identification
   ```
   Client → Device: IDENTIFY\n
   Device → Client: OK:{"name":"...","manufacturer":"...","model":"...","version":"..."}\n
   ```

2. **PING** - Connection test
   ```
   Client → Device: PING\n
   Device → Client: OK:PONG\n
   ```

3. **READ_CONFIG:<file>** - Read configuration
   ```
   Client → Device: READ_CONFIG:info.json\n
   Device → Client: OK:{...JSON data...}\n
   ```

4. **WRITE_CONFIG:<file>** - Write configuration
   ```
   Client → Device: WRITE_CONFIG:actions.json\n
   Device → Client: READY\n
   Client → Device: {...JSON data...}\n
   Device → Client: OK:{"bytes_written":1234}\n
   ```

**Error Responses:**
```
Device → Client: ERROR:Error message here\n
```

**Firmware Example:**
```cpp
void handleSerialCommands() {
  if (Serial.available()) {
    String command = Serial.readStringUntil('\n');
    command.trim();
    
    if (command == "IDENTIFY") {
      Serial.println("OK:{\"name\":\"My Device\",\"manufacturer\":\"My Company\",\"model\":\"MODEL-1\",\"version\":\"1.0.0\"}");
    }
    else if (command == "PING") {
      Serial.println("OK:PONG");
    }
    else if (command.startsWith("READ_CONFIG:")) {
      String file = command.substring(12);
      // Read file and send JSON
      String content = readConfigFile(file);
      Serial.println("OK:" + content);
    }
    else if (command.startsWith("WRITE_CONFIG:")) {
      String file = command.substring(13);
      Serial.println("READY");
      // Wait for JSON data
      String jsonData = Serial.readStringUntil('\n');
      // Write to file
      bool success = writeConfigFile(file, jsonData);
      if (success) {
        Serial.println("OK:{\"bytes_written\":" + String(jsonData.length()) + "}");
      } else {
        Serial.println("ERROR:Failed to write file");
      }
    }
    else {
      Serial.println("ERROR:Unknown command");
    }
  }
}
```

### USB HID Communication

**Requirements:**
```json
{
  "connection": {
    "types": ["usb-hid"],
    "usbHid": {
      "usagePage": 0xFF60,
      "usage": 0x61,
      "reportSize": 64
    }
  }
}
```

**Protocol:**
- Use HID feature reports for configuration
- Report ID 0x01 for configuration read/write
- Report ID 0x02 for device identification

### WiFi/HTTP Communication

**Requirements:**
```json
{
  "connection": {
    "types": ["wifi"],
    "wifi": {
      "defaultIP": "192.168.4.1",
      "discoveryPort": 80,
      "protocol": "http",
      "apiBase": "/api",
      "autoDiscover": true
    }
  }
}
```

**Required Endpoints:**
- `GET /api/info` - Device information
- `GET /api/config/<type>` - Read configuration
- `POST /api/config/<type>` - Write configuration

---

## Firmware Requirements

### Device Identification

Your firmware **must** be able to identify itself when queried. This can be done via:

1. **Serial Command Response**
   ```cpp
   if (command == "IDENTIFY") {
     Serial.println("OK:{\"name\":\"Device Name\",\"manufacturer\":\"Company\",\"model\":\"MODEL\",\"version\":\"1.0.0\"}");
   }
   ```

2. **HTTP Endpoint** (if using WiFi)
   ```cpp
   server.on("/api/info", HTTP_GET, [](AsyncWebServerRequest *request) {
     String json = "{\"name\":\"Device Name\",\"manufacturer\":\"Company\",\"model\":\"MODEL\",\"version\":\"1.0.0\"}";
     request->send(200, "application/json", json);
   });
   ```

3. **USB Descriptor** (for USB HID)
   - Vendor ID and Product ID in USB descriptor
   - Serial number in USB descriptor

### Minimum Firmware Features

1. **Configuration Storage**
   - Must be able to read/write configuration files
   - Use filesystem (LittleFS, SPIFFS, etc.)
   - Store configs in JSON format

2. **Command Parser**
   - Parse serial commands
   - Handle errors gracefully
   - Return consistent response format

3. **State Management**
   - Track connection state
   - Handle reconnection
   - Maintain configuration state

### Firmware Example Structure

```cpp
// version.h
#define DEVICE_NAME "My Device"
#define DEVICE_MANUFACTURER "My Company"
#define DEVICE_MODEL "MODEL-1"
#define FIRMWARE_VERSION "1.0.0"

// main.cpp
void setup() {
  Serial.begin(115200);
  // Initialize filesystem
  // Initialize device
}

void loop() {
  handleSerialCommands();
  // Device logic
}

void handleSerialCommands() {
  if (Serial.available()) {
    String command = Serial.readStringUntil('\n');
    command.trim();
    
    if (command == "IDENTIFY") {
      String json = "{\"name\":\"" + String(DEVICE_NAME) + 
                   "\",\"manufacturer\":\"" + String(DEVICE_MANUFACTURER) + 
                   "\",\"model\":\"" + String(DEVICE_MODEL) + 
                   "\",\"version\":\"" + String(FIRMWARE_VERSION) + "\"}";
      Serial.println("OK:" + json);
    }
    // ... other commands
  }
}
```

---

## Module Development

### Module Structure

Your device module should be placed in:
- **Official devices**: `modules/official/{device-id}/`
- **Community devices**: `modules/community/{device-id}/`

**Required Files:**
```
modules/official/my-device/
├── manifest.json          # Device manifest
├── index.js              # Module entry point
└── components/           # Optional: UI components
    └── DeviceConfig.jsx
```

### Module Entry Point (`index.js`)

```javascript
// modules/official/my-device/index.js
module.exports = {
  // Initialize device connection
  async connect(deviceInfo) {
    // Open serial port, connect via WiFi, etc.
    return { success: true, device: deviceInfo };
  },
  
  // Disconnect device
  async disconnect() {
    // Close connections
    return { success: true };
  },
  
  // Get device status
  async getStatus() {
    return {
      connected: true,
      battery: 85,
      // ... other status
    };
  },
  
  // Read configuration
  async readConfig(configType) {
    // Read from device
    return { success: true, data: configData };
  },
  
  // Write configuration
  async writeConfig(configType, data) {
    // Write to device
    return { success: true };
  }
};
```

### UI Components (Optional)

If you want custom UI components:

```jsx
// modules/official/my-device/components/DeviceConfig.jsx
import React from 'react';

export default function DeviceConfig({ device, config, onUpdate }) {
  return (
    <div>
      <h2>{device.name} Configuration</h2>
      {/* Custom UI */}
    </div>
  );
}
```

---

## Testing & Validation

### Testing Checklist

- [ ] Device is detected via USB/Serial/WiFi
- [ ] Device responds to IDENTIFY command
- [ ] Device info matches manifest
- [ ] Configuration read/write works
- [ ] Error handling works correctly
- [ ] Module loads without errors
- [ ] UI displays correctly

### Manual Testing

1. **Device Detection Test**
   ```bash
   # Connect device
   # Check launchpad detects it
   # Verify device appears in dropdown
   ```

2. **Identification Test**
   ```bash
   # Send IDENTIFY command
   # Verify response matches manifest
   ```

3. **Configuration Test**
   ```bash
   # Read configuration
   # Modify configuration
   # Write configuration
   # Verify changes persist
   ```

### Validation Tools

The launchpad includes validation:
- Manifest schema validation
- Device ID uniqueness check
- Connection protocol validation
- Module loading validation

---

## Best Practices

### Device Identification

1. **Use Unique IDs**
   - Never reuse device IDs
   - Use version suffixes for variants (`device-v2`)
   - Register your device ID if possible

2. **Consistent Naming**
   - Use consistent manufacturer name
   - Use consistent model naming
   - Match firmware and manifest exactly

3. **Version Management**
   - Include version in device info
   - Support version checking
   - Handle backward compatibility

### Communication

1. **Error Handling**
   - Always return error responses
   - Use consistent error format
   - Include error messages

2. **Timeouts**
   - Implement command timeouts
   - Handle connection timeouts
   - Provide user feedback

3. **State Management**
   - Track connection state
   - Handle reconnection
   - Maintain configuration state

### Manifest Design

1. **Complete Information**
   - Include all required fields
   - Add optional fields for better UX
   - Provide descriptions

2. **Capabilities**
   - Accurately describe capabilities
   - Don't claim unsupported features
   - Update as features are added

3. **Documentation**
   - Document custom commands
   - Explain device-specific features
   - Provide examples

### Security

1. **Validation**
   - Validate all inputs
   - Sanitize file paths
   - Check file sizes

2. **Authentication** (if needed)
   - Implement authentication for WiFi
   - Use secure protocols
   - Protect sensitive data

---

## Common Issues & Solutions

### Device Not Detected

**Problem**: Device doesn't appear in launchpad

**Solutions**:
1. Check USB Vendor/Product IDs match manifest
2. Verify serial port is accessible
3. Test IDENTIFY command manually
4. Check device permissions (macOS/Linux)

### Identification Mismatch

**Problem**: Device detected but not recognized

**Solutions**:
1. Verify manufacturer/model names match exactly
2. Check device ID is correct
3. Ensure manifest is in correct location
4. Check manifest schema is valid

### Connection Failures

**Problem**: Can't connect to device

**Solutions**:
1. Verify baud rate matches
2. Check serial port permissions
3. Test with serial monitor first
4. Verify device is in correct mode

### Configuration Errors

**Problem**: Can't read/write configuration

**Solutions**:
1. Verify filesystem is initialized
2. Check file paths are correct
3. Validate JSON format
4. Check file permissions

---

## Resources

- **Manifest Schema**: `docs/modules/manifest-system.md`
- **Module Development**: `docs/modules/development.md`
- **API Reference**: `docs/api/`
- **Examples**: `modules/official/` directory

---

## Support

For questions or issues:
- GitHub Issues: [Your Repository]
- Documentation: `docs/`
- Community: [Your Community Link]

---

## Version History

- **v1.0.0** (2024-01-XX) - Initial guide

