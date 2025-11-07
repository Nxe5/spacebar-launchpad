# Serial Communication Plan for Macropad Integration

## Overview

This document outlines the plan for implementing serial communication between the Electron launchpad and ESP32 macropad firmware, replacing the WiFi-based approach with direct USB serial communication.

## Current Firmware Analysis

### Device Identification

**Firmware uses hardcoded constants (not a manifest):**
- Location: `src/version.h`
- Constants:
  - `DEVICE_NAME`: "Modular Macropad"
  - `DEVICE_MANUFACTURER`: "Nxe5"
  - `DEVICE_MODEL`: "MM-1"
- Version info available via `VersionManager::getVersionInfoJson()`
- Serial output on startup prints device information

**Current Serial Setup:**
- Uses `USBCDC` (USB Serial CDC)
- Baud rate: 115200
- Serial port prints device info on boot

### Configuration Storage

**File System:**
- Uses LittleFS filesystem
- Config directory: `/config/`
- Config files:
  - `/config/info.json` - Module/device information
  - `/config/components.json` - Component layout (buttons, encoders, display)
  - `/config/actions.json` - Key bindings and actions
  - `/config/leds.json` - LED/RGB lighting configuration
  - `/config/reports.json` - HID report mappings

**Configuration Format:**
- All files are JSON format
- Files are read/written using `FileSystemUtils::writeFile()` and `FileSystemUtils::readFile()`
- Current WiFi API uses POST with JSON body to update configs

### Current WiFi API (Reference for Serial Protocol)

The firmware currently implements:
- `GET /api/config/info` - Returns device info
- `GET /api/config/components` - Returns components layout
- `GET /api/config/actions` - Returns actions/bindings
- `POST /api/config/actions` - Updates actions config
- `GET /api/config/leds` - Returns LED config
- `POST /api/config/leds` - Updates LED config
- `GET /api/macros` - Lists all macros
- `GET /api/macros/{id}` - Gets specific macro
- `POST /api/macros` - Saves macro

## Serial Communication Protocol Design

### Protocol Requirements

1. **Device Discovery**: Query serial ports to identify macropad devices
2. **Device Identification**: Match detected devices to manifests
3. **Configuration Read**: Read config files from device
4. **Configuration Write**: Write config files to device
5. **Error Handling**: Handle timeouts, connection failures, invalid responses

### Proposed Serial Protocol

#### Command Structure

```
COMMAND:ARGUMENTS\n
```

**Commands:**
- `IDENTIFY` - Request device identification
- `READ_CONFIG:<file>` - Read configuration file
- `WRITE_CONFIG:<file>` - Write configuration file (followed by JSON data)
- `LIST_MACROS` - List all macro files
- `READ_MACRO:<id>` - Read specific macro
- `WRITE_MACRO:<id>` - Write macro (followed by JSON data)
- `DELETE_MACRO:<id>` - Delete macro
- `RELOAD` - Reload configuration from filesystem
- `PING` - Test connection

#### Response Format

```
STATUS:RESPONSE_DATA\n
```

**Status Codes:**
- `OK` - Success
- `ERROR:<message>` - Error occurred
- `READY` - Ready for data (for write commands)
- `DONE` - Operation complete

#### Example Protocol Flow

**1. Device Identification:**
```
Client: IDENTIFY\n
Device: OK:{"name":"Modular Macropad","manufacturer":"Nxe5","model":"MM-1","version":"1.0.0"}\n
```

**2. Read Configuration:**
```
Client: READ_CONFIG:info.json\n
Device: OK:{"id":"","name":"Main_Module","version":"1.0.0",...}\n
```

**3. Write Configuration:**
```
Client: WRITE_CONFIG:actions.json\n
Device: READY\n
Client: {"actions":{"layer-config":{...}}}\n
Device: OK:{"bytes_written":1234}\n
```

## Implementation Plan

### Phase 1: Serial Device Detection

**1.1 Serial Port Scanner**
```typescript
// src/main/services/SerialDiscovery.ts
class SerialDiscovery {
  async scanPorts(): Promise<SerialPort[]>
  async identifyDevice(port: SerialPort): Promise<MacropadDevice | null>
  async testConnection(port: SerialPort): Promise<boolean>
}
```

**1.2 Device Identification**
- Scan all available serial ports
- Send `IDENTIFY` command to each port
- Wait for response (with timeout)
- Parse JSON response to get device info
- Match device info to manifest (by manufacturer, model, or name)

### Phase 2: Serial Communication Service

**2.1 Serial Communication Manager**
```typescript
// src/main/services/SerialCommunication.ts
class SerialCommunication {
  async connect(port: SerialPort): Promise<boolean>
  async disconnect(): Promise<void>
  async sendCommand(command: string, data?: string): Promise<SerialResponse>
  async readConfig(configType: string): Promise<any>
  async writeConfig(configType: string, data: any): Promise<boolean>
}
```

**2.2 Command Handler**
- Parse commands and arguments
- Handle responses and errors
- Implement retry logic for failed commands
- Handle timeouts (default: 5 seconds)

### Phase 3: Configuration Management

**3.1 Configuration Mapper**
```typescript
// src/main/services/ConfigMapper.ts
class ConfigMapper {
  mapFirmwareConfigToManifest(firmwareConfig: any): DeviceManifest
  mapManifestToFirmwareConfig(manifest: DeviceManifest): any
  getConfigFilePath(configType: string): string
}
```

**Config File Mapping:**
- `info.json` → Device info for manifest matching
- `components.json` → Component layout
- `actions.json` → Key bindings
- `leds.json` → Lighting configuration
- `reports.json` → HID mappings

**3.2 Configuration Push**
- Serialize configuration to JSON
- Send `WRITE_CONFIG` command
- Wait for `READY` response
- Send JSON data
- Wait for `OK` confirmation
- Optionally reload device configuration

### Phase 4: Macro Management

**4.1 Macro Serial Protocol**
- `LIST_MACROS` - Get list of macro IDs
- `READ_MACRO:<id>` - Read macro JSON
- `WRITE_MACRO:<id>` - Write macro JSON
- `DELETE_MACRO:<id>` - Delete macro file

**4.2 Macro Storage**
- Macros stored in `/macros/` directory on device
- Each macro is a separate JSON file
- Format matches existing macro structure

### Phase 5: Integration with Existing System

**5.1 Update IPC Handlers**
- Replace WiFi-based handlers with serial handlers
- Keep same IPC interface for renderer process
- Update device connection logic

**5.2 Update Device Module**
- Modify `modules/official/mp-01/index.js` to use serial communication
- Implement serial connection/disconnection
- Handle device state changes

## Firmware Modifications Needed

### Required Changes

**1. Serial Command Parser**
- Add command parser in `main.cpp` or new file
- Listen for incoming serial commands
- Parse command format: `COMMAND:ARG\n`
- Execute commands and send responses

**2. Serial Response Handler**
- Format responses consistently
- Handle errors gracefully
- Add timeout handling

**3. Configuration File Access**
- Expose read/write functions via serial
- Validate JSON before writing
- Verify file writes

**Example Firmware Addition:**
```cpp
// In main.cpp or new SerialCommandHandler.cpp
void handleSerialCommands() {
  if (USBSerial.available()) {
    String command = USBSerial.readStringUntil('\n');
    command.trim();
    
    if (command.startsWith("IDENTIFY")) {
      USBSerial.println("OK:" + VersionManager::getVersionInfoJson());
    } else if (command.startsWith("READ_CONFIG:")) {
      String file = command.substring(12);
      String content = FileSystemUtils::readFile(("/config/" + file).c_str());
      USBSerial.println("OK:" + content);
    } else if (command.startsWith("WRITE_CONFIG:")) {
      // ... handle write
    }
  }
}
```

## Device Detection Strategy

### Method 1: Serial Port Scanning

1. **List Available Ports**
   - Use `serialport` library to get all serial ports
   - Filter by USB serial ports (common patterns)

2. **Identify Each Port**
   - Open port with matching baud rate (115200)
   - Send `IDENTIFY` command
   - Wait for response (timeout: 2 seconds)
   - Parse response JSON
   - Match to manifest by:
     - Manufacturer + Model
     - Device Name
     - Vendor ID / Product ID (if available via USB)

3. **Device Matching Logic**
```typescript
function matchDeviceToManifest(firmwareInfo: DeviceInfo, manifests: Manifest[]): Manifest | null {
  return manifests.find(manifest => 
    manifest.device.manufacturer === firmwareInfo.manufacturer &&
    manifest.device.productId === firmwareInfo.model
  );
}
```

### Method 2: USB Device Filtering (More Reliable)

1. **USB Device Detection**
   - Use `usb` library to enumerate USB devices
   - Filter by Vendor ID (0x5342 for Spacebar Labs)
   - Filter by Product ID (0x4D50 for MP-01)
   - Match to serial port

2. **Port Mapping**
   - Map USB device to serial port path
   - Use OS-specific mapping (different on Windows/Mac/Linux)

## Configuration Push Process

### Step-by-Step Flow

1. **User Makes Changes in UI**
   - User configures macros, lighting, or key bindings
   - Changes stored in renderer state

2. **Serialize Configuration**
   - Convert React state to JSON matching firmware format
   - Validate JSON structure
   - Calculate file size

3. **Establish Serial Connection**
   - Ensure device is connected
   - Open serial port if not already open
   - Verify connection with `PING` command

4. **Write Configuration**
   - Send `WRITE_CONFIG:<filename>` command
   - Wait for `READY` response
   - Send JSON data (may need chunking for large files)
   - Wait for `OK` confirmation
   - Verify write by reading back file

5. **Reload Device Configuration**
   - Send `RELOAD` command to device
   - Device reloads config from filesystem
   - Device applies new configuration

### Error Handling

- **Connection Lost**: Reconnect and retry
- **Write Failure**: Retry up to 3 times
- **Invalid JSON**: Return error to user
- **Timeout**: Show error message, allow retry
- **File System Full**: Warn user, suggest cleanup

## Implementation Timeline

### Week 1: Foundation
- [ ] Implement SerialPort scanner
- [ ] Create SerialCommunication service
- [ ] Add basic command protocol (IDENTIFY, PING)
- [ ] Test device detection

### Week 2: Configuration Management
- [ ] Implement config read/write commands
- [ ] Create ConfigMapper for format conversion
- [ ] Test configuration push/pull
- [ ] Add error handling and retries

### Week 3: Macro Management
- [ ] Implement macro list/read/write/delete
- [ ] Integrate with existing macro system
- [ ] Test macro operations

### Week 4: Integration & Testing
- [ ] Update IPC handlers
- [ ] Update device module
- [ ] End-to-end testing
- [ ] Performance optimization

## Security Considerations

1. **Command Validation**: Validate all commands before execution
2. **JSON Validation**: Validate JSON before writing to filesystem
3. **File Path Validation**: Prevent directory traversal attacks
4. **Size Limits**: Enforce maximum file sizes
5. **Rate Limiting**: Prevent command flooding

## Future Enhancements

1. **Binary Protocol**: More efficient than text-based protocol
2. **Compression**: Compress large config files
3. **Incremental Updates**: Only send changed portions
4. **Real-time Sync**: Watch for config changes on device
5. **Multi-device Support**: Handle multiple connected devices

## Questions to Resolve

1. **Firmware Modifications**: Do we need to modify firmware, or can we use existing serial output?
2. **Command Protocol**: Should we implement a custom protocol or use existing patterns?
3. **Backward Compatibility**: How to handle devices without serial command support?
4. **Manifest Matching**: How to match firmware device info to launchpad manifests?
5. **Device Persistence**: How to remember which serial port belongs to which device?

