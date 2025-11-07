# Serial Communication Implementation Summary

## Answers to Key Questions

### 1. How will we detect devices using serial?

**Answer: Serial Port Scanning + Device Identification**

**Method:**
1. **Scan Serial Ports**: Use `serialport` library to list all available serial ports
2. **Query Each Port**: Send identification command to each port
3. **Parse Response**: Device responds with JSON containing device info
4. **Match to Manifest**: Match device info to our manifest system

**Implementation:**
```typescript
// Scan all ports
const ports = await SerialPort.list();
for (const port of ports) {
  // Try to connect
  const device = await identifyDevice(port);
  if (device) {
    // Match to manifest
    const manifest = matchDeviceToManifest(device);
    if (manifest) {
      // Found a known device!
    }
  }
}
```

**Device Identification Command:**
- Send: `IDENTIFY\n` to serial port
- Receive: `OK:{"name":"Modular Macropad","manufacturer":"Nxe5","model":"MM-1","version":"1.0.0"}\n`
- Match by: Manufacturer + Model to manifest

### 2. Will we use a manifest in the firmware?

**Answer: No - Firmware uses hardcoded constants, but we can match to our manifests**

**Current Firmware:**
- Uses `version.h` with hardcoded constants:
  - `DEVICE_NAME`: "Modular Macropad"
  - `DEVICE_MANUFACTURER`: "Nxe5"  
  - `DEVICE_MODEL`: "MM-1"
- No JSON manifest file in firmware
- Device info available via `VersionManager::getVersionInfoJson()`

**Our Approach:**
- **Firmware**: Identifies itself via serial (hardcoded constants)
- **Launchpad**: Uses manifest system to match devices
- **Matching**: Match firmware device info to manifest by:
  - Manufacturer name
  - Device model
  - Product/Vendor IDs (if available)

**Manifest Mapping:**
```typescript
// Firmware identifies as: {manufacturer: "Nxe5", model: "MM-1"}
// Our manifest has: {device: {manufacturer: "Spacebar Labs", productId: "0x4D50"}}
// We need to create a mapping table:
const deviceMapping = {
  "Nxe5:MM-1": "mp-01",  // Maps firmware device to manifest ID
  "Spacebar Labs:MP-01": "mp-01"
};
```

### 3. How will we push new configurations?

**Answer: Serial Command Protocol + File Writing**

**Configuration Files on Device:**
- `/config/info.json` - Device/module info
- `/config/components.json` - Component layout
- `/config/actions.json` - Key bindings
- `/config/leds.json` - LED configuration  
- `/config/reports.json` - HID mappings
- `/macros/*.json` - Individual macro files

**Push Process:**

**Step 1: Serialize Configuration**
```typescript
// Convert React state to firmware JSON format
const actionsJson = JSON.stringify({
  actions: {
    "layer-config": {
      "button-1": {
        type: "hid",
        buttonPress: ["0x00", "0x00", "0x1A", "0x00", "0x00", "0x00", "0x00", "0x00"]
      }
    }
  }
});
```

**Step 2: Send Write Command**
```
Client → Device: WRITE_CONFIG:actions.json\n
Device → Client: READY\n
Client → Device: {JSON_DATA}\n
Device → Client: OK:{"bytes_written":1234}\n
```

**Step 3: Reload Configuration**
```
Client → Device: RELOAD\n
Device → Client: OK:Configuration reloaded\n
```

**Implementation:**
```typescript
async function writeConfig(configType: string, data: any) {
  const fileName = getConfigFileName(configType); // "actions.json"
  const jsonData = JSON.stringify(data);
  
  // Send write command
  await sendCommand(`WRITE_CONFIG:${fileName}`);
  
  // Wait for READY
  const ready = await waitForResponse("READY");
  
  // Send JSON data
  await sendData(jsonData);
  
  // Wait for confirmation
  const response = await waitForResponse("OK");
  
  // Reload config on device
  await sendCommand("RELOAD");
}
```

## Required Firmware Modifications

### Minimal Changes Needed

**Option 1: Add Serial Command Handler (Recommended)**

Add to firmware `main.cpp` or create `SerialCommandHandler.cpp`:

```cpp
void handleSerialCommands() {
  if (USBSerial.available()) {
    String command = USBSerial.readStringUntil('\n');
    command.trim();
    
    if (command == "IDENTIFY") {
      USBSerial.println("OK:" + VersionManager::getVersionInfoJson());
    } 
    else if (command.startsWith("READ_CONFIG:")) {
      String file = command.substring(12);
      String path = "/config/" + file;
      String content = FileSystemUtils::readFile(path.c_str());
      USBSerial.println("OK:" + content);
    }
    else if (command.startsWith("WRITE_CONFIG:")) {
      String file = command.substring(13);
      USBSerial.println("READY");
      
      // Wait for JSON data
      String jsonData = USBSerial.readStringUntil('\n');
      jsonData.trim();
      
      // Validate JSON
      DynamicJsonDocument doc(16384);
      if (deserializeJson(doc, jsonData) == DeserializationError::Ok) {
        String path = "/config/" + file;
        if (FileSystemUtils::writeFile(path.c_str(), jsonData)) {
          USBSerial.println("OK:{\"bytes_written\":" + String(jsonData.length()) + "}");
        } else {
          USBSerial.println("ERROR:Failed to write file");
        }
      } else {
        USBSerial.println("ERROR:Invalid JSON");
      }
    }
    else if (command == "RELOAD") {
      // Reload configuration from filesystem
      initializeModuleInfo();
      reloadActionsConfig();
      reloadLEDConfig();
      USBSerial.println("OK:Configuration reloaded");
    }
    else if (command == "PING") {
      USBSerial.println("OK:PONG");
    }
  }
}

// Call in loop()
void loop() {
  handleSerialCommands();
  // ... existing loop code
}
```

**Option 2: Use Existing Serial Output (If firmware already prints device info)**

If firmware already prints device info on startup, we can:
1. Parse startup messages
2. Extract device information
3. Use existing serial communication patterns

## Configuration Format Mapping

### Firmware → Launchpad Mapping

**Firmware Config Structure:**
```json
{
  "actions": {
    "layer-config": {
      "button-1": {
        "type": "hid",
        "buttonPress": ["0x00", "0x00", "0x1A", "0x00", "0x00", "0x00", "0x00", "0x00"]
      }
    }
  }
}
```

**Launchpad State Structure:**
```typescript
interface ActionsConfig {
  actions: Record<string, LayerActions>;
}
```

**Mapping Function:**
```typescript
function mapFirmwareToLaunchpad(firmwareConfig: any): ActionsConfig {
  // Firmware format matches our type structure!
  return firmwareConfig as ActionsConfig;
}
```

**Key Insight:** The firmware's JSON structure already matches our TypeScript types, so minimal conversion needed!

## Implementation Priority

### Phase 1: Basic Serial Communication (Week 1)
1. ✅ Serial port scanning
2. ✅ Device identification command
3. ✅ Basic read/write commands
4. ✅ Test with mock firmware

### Phase 2: Configuration Management (Week 2)
1. ✅ Read all config types
2. ✅ Write all config types
3. ✅ Macro management
4. ✅ Error handling

### Phase 3: Integration (Week 3)
1. ✅ Replace WiFi API with serial
2. ✅ Update device connection logic
3. ✅ Update all pages to use serial
4. ✅ End-to-end testing

## Next Steps

1. **Create Serial Communication Service** - Implement basic serial port communication
2. **Add Firmware Command Handler** - Add serial command parsing to firmware (or verify existing)
3. **Test Device Detection** - Verify we can identify devices via serial
4. **Implement Config Push** - Test writing configurations to device
5. **Update UI** - Replace WiFi-based API calls with serial communication

## Questions to Resolve with Firmware

1. **Does firmware already have serial command handler?** If yes, what commands does it support?
2. **Can we add command handler without breaking existing functionality?**
3. **What is the exact serial response format?** (line endings, JSON structure, etc.)
4. **Should we use binary protocol or text-based?** (Text-based is easier to debug)
5. **How to handle large config files?** (Chunking, streaming, etc.)

