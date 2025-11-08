# Firmware Compatibility Guide for Spacebar Launchpad

This comprehensive guide explains everything you need to implement in your ESP32-S3 firmware to make it fully compatible with the Spacebar Launchpad application.

## Table of Contents

1. [Device Identification](#device-identification)
2. [Serial Command Protocol](#serial-command-protocol)
3. [Configuration File Structure](#configuration-file-structure)
4. [Serial Communication Requirements](#serial-communication-requirements)
5. [Boot Mode and Reset Commands](#boot-mode-and-reset-commands)
6. [Testing and Verification](#testing-and-verification)

---

## Device Identification

The launchpad needs to identify your device through two methods:

### Method 1: Serial IDENTIFY Command (Primary)

The launchpad sends an `IDENTIFY\n` command over serial. Your firmware must respond with device information.

### Method 2: USB VID/PID Detection (Fallback)

If IDENTIFY isn't supported, the launchpad will detect ESP32-S3 devices by USB Vendor ID (VID) and Product ID (PID).

---

## Implementation Steps

### Step 1: Update Device Information in `src/version.h`

**File**: `src/version.h`

Update these defines to match your device:

```cpp
// Device information
#define DEVICE_NAME "MP-01 Macropad"        // Your device's display name
#define DEVICE_MANUFACTURER "Spacebar Labs" // Your company name
#define DEVICE_MODEL "MP-01"                 // Device code (used for matching)
```

**Important Notes:**

- `DEVICE_MODEL` should be your device code (e.g., "MP-01", "NANO-01")
- This is used by the launchpad to match devices to manifests
- Use uppercase for consistency (launchpad will handle case-insensitive matching)

### Step 2: Update Device ID in `data/config/info.json`

**File**: `data/config/info.json`

Set the `id` field to match your device code (lowercase with hyphens):

```json
{
  "id": "mp-01",              // Must match DEVICE_MODEL (lowercase)
  "name": "MP-01 Macropad",   // Should match DEVICE_NAME
  "version": "1.0.0",
  "author": "Spacebar Labs",  // Should match DEVICE_MANUFACTURER
  ...
}
```

**Important Notes:**

- The `id` field is read at runtime, so you can change it without recompiling
- Use lowercase with hyphens: `mp-01`, `nano-01`, etc.
- This `id` should match the device `id` in the launchpad's manifest file

### Step 3: Implement Serial Command Handler

**File**: `src/main.cpp`

Add this code to your `loop()` function to handle serial commands:

```cpp
void loop() {
    // Handle serial commands (for launchpad discovery)
    if (USBSerial.available()) {
        String command = USBSerial.readStringUntil('\n');
        command.trim();

        if (command == "IDENTIFY") {
            // Create JSON response with device info for launchpad discovery
            DynamicJsonDocument doc(512);
            doc["name"] = VersionManager::getDeviceName();
            doc["manufacturer"] = VersionManager::getDeviceManufacturer();
            doc["model"] = VersionManager::getDeviceModel();
            doc["version"] = VersionManager::getVersionString();
            doc["build"] = VersionManager::getBuildNumber();

            // Try to get device ID from info.json if available
            // This allows runtime configuration without recompiling
            File infoFile = LittleFS.open("/config/info.json", "r");
            if (infoFile) {
                DynamicJsonDocument infoDoc(1024);
                DeserializationError error = deserializeJson(infoDoc, infoFile);
                if (!error && infoDoc.containsKey("id") && infoDoc["id"].as<String>().length() > 0) {
                    doc["id"] = infoDoc["id"].as<String>();
                }
                infoFile.close();
            }

            String response;
            serializeJson(doc, response);
            USBSerial.print("OK:");
            USBSerial.println(response);
        } else if (command == "PING") {
            USBSerial.println("OK:PONG");
        } else if (command.length() > 0) {
            // Echo unknown commands for debugging
            USBSerial.print("ERROR: Unknown command: ");
            USBSerial.println(command);
        }
    }

    // ... rest of your loop() code ...
}
```

**Required Includes:**

Make sure you have these includes at the top of `main.cpp`:

```cpp
#include "ArduinoJson.h"
#include "VersionManager.h"
#include <LittleFS.h>
```

**Response Format:**

The IDENTIFY command must respond with:

```
OK:{"name":"MP-01 Macropad","manufacturer":"Spacebar Labs","model":"MP-01","version":"1.0.0","build":1,"id":"mp-01"}
```

**Field Descriptions:**

- `name`: Device display name
- `manufacturer`: Company/manufacturer name
- `model`: Device model/code (used for matching)
- `version`: Firmware version string (e.g., "1.0.0")
- `build`: Build number (optional but recommended)
- `id`: Device ID from info.json (optional but recommended)

---

## Serial Command Protocol

### Supported Commands

#### IDENTIFY

**Command**: `IDENTIFY\n`

**Response**: `OK:{JSON}\n`

Returns device identification information in JSON format.

**Example Response**:

```
OK:{"name":"MP-01 Macropad","manufacturer":"Spacebar Labs","model":"MP-01","version":"1.0.0","build":1,"id":"mp-01"}
```

#### PING

**Command**: `PING\n`

**Response**: `OK:PONG\n`

Used to test if the device is responsive.

**Example Response**:

```
OK:PONG
```

#### Error Responses

If a command is not recognized, respond with:

```
ERROR: Unknown command: <command>
```

---

## Configuration File Structure

The launchpad expects configuration files in LittleFS at these paths:

### Required Files

1. **`/config/info.json`** - Device information

   ```json
   {
     "id": "mp-01",
     "name": "MP-01 Macropad",
     "version": "1.0.0",
     "author": "Spacebar Labs",
     ...
   }
   ```

2. **`/config/components.json`** - Component definitions

   ```json
   {
     "components": [
       {
         "id": "button-1",
         "type": "button",
         ...
       }
     ]
   }
   ```

3. **`/config/actions.json`** - Action mappings

   ```json
   {
     "actions": {
       "button-1": {
         "layer-1": {
           "press": { ... }
         }
       }
     }
   }
   ```

4. **`/config/leds.json`** - LED configurations
   ```json
   {
     "leds": {
       "button-1": {
         "layer-1": {
           "normal": { "r": 255, "g": 0, "b": 0, "intensity": 10 },
           "pressed": { "r": 0, "g": 255, "b": 0, "intensity": 10 }
         }
       }
     }
   }
   ```

### Reading Configuration Files

The launchpad will send commands to read these files. You should implement handlers that:

1. Read the file from LittleFS
2. Return the JSON content
3. Handle file not found errors gracefully

**Example Implementation**:

```cpp
// In your serial command handler
if (command.startsWith("READ_CONFIG:")) {
    String filename = command.substring(12); // Remove "READ_CONFIG:"
    filename.trim();

    File configFile = LittleFS.open("/config/" + filename, "r");
    if (configFile) {
        String content = configFile.readString();
        configFile.close();
        USBSerial.print("OK:");
        USBSerial.println(content);
    } else {
        USBSerial.println("ERROR: File not found");
    }
}
```

### Writing Configuration Files

The launchpad will send commands to update configuration files:

```cpp
// In your serial command handler
if (command.startsWith("WRITE_CONFIG:")) {
    // Parse: WRITE_CONFIG:filename.json\n{json content}
    int colonPos = command.indexOf(':');
    int newlinePos = command.indexOf('\n');

    if (colonPos > 0 && newlinePos > colonPos) {
        String filename = command.substring(colonPos + 1, newlinePos);
        String jsonContent = command.substring(newlinePos + 1);

        File configFile = LittleFS.open("/config/" + filename, "w");
        if (configFile) {
            configFile.print(jsonContent);
            configFile.close();
            USBSerial.println("OK:Config saved");
        } else {
            USBSerial.println("ERROR: Failed to write file");
        }
    }
}
```

---

## Serial Communication Requirements

### Baud Rate

- **Default**: 115200 baud
- The launchpad can change baud rate dynamically
- Your firmware should support common baud rates: 9600, 19200, 38400, 57600, 115200, 230400, 460800, 921600

### Data Format

- **Line endings**: Commands end with `\n` (newline)
- **Encoding**: UTF-8
- **Response format**: `OK:{data}\n` or `ERROR:{message}\n`

### Timeout Handling

- Commands should respond within 5 seconds
- If processing takes longer, send a progress update or acknowledge receipt

### Buffer Management

- Handle partial commands (commands split across multiple reads)
- Clear buffers on timeout or error
- Use a reasonable buffer size (512-1024 bytes for JSON)

---

## Boot Mode and Reset Commands

### Reset Command

**Command**: `RESET\n`

**Response**: `OK:Reset\n` (then device resets)

The launchpad may send a reset command. Your firmware should:

1. Acknowledge the command
2. Perform a software reset
3. Use `ESP.restart()` for ESP32

**Example Implementation**:

```cpp
if (command == "RESET") {
    USBSerial.println("OK:Reset");
    delay(100); // Give time for response to be sent
    ESP.restart();
}
```

### Boot Mode Command

**Command**: `BOOT_MODE\n`

**Response**: `OK:Boot mode\n` (then enter bootloader)

For ESP32-S3 with native USB CDC, entering boot mode typically requires:

1. Holding the BOOT button (GPIO0) while resetting
2. Or using esptool's reset sequence

**Note**: For USB CDC devices, the launchpad will attempt this command but may require manual button press.

**Example Implementation**:

```cpp
if (command == "BOOT_MODE") {
    USBSerial.println("OK:Boot mode");
    delay(100);
    // For ESP32-S3, you may need to set GPIO0 low and reset
    // This is board-specific and may require hardware support
    // For now, just acknowledge and let user manually enter boot mode
}
```

---

## Testing and Verification

### Step 1: Test Serial Communication

1. Upload firmware with IDENTIFY command handler
2. Open serial monitor at 115200 baud
3. Type `IDENTIFY` and press Enter
4. Verify response: `OK:{"name":"...","manufacturer":"...","model":"...","version":"...","id":"..."}`

### Step 2: Test PING Command

1. Type `PING` and press Enter
2. Verify response: `OK:PONG`

### Step 3: Test Device Detection in Launchpad

1. Connect device via USB
2. Open Spacebar Launchpad application
3. Click refresh button next to device dropdown
4. Your device should appear in the list
5. Select your device - it should show as "Connected"

### Step 4: Test Configuration Reading

1. In launchpad, navigate to "Raw Config" tab
2. Try to read each configuration file (info, components, actions, leds)
3. Verify files are displayed correctly

### Step 5: Test Configuration Writing

1. In launchpad, make a change to a configuration
2. Click "Save Config"
3. Verify the change is saved to LittleFS
4. Reboot device and verify changes persist

---

## Complete Example Implementation

Here's a complete serial command handler you can add to your `loop()`:

```cpp
void loop() {
    // Handle serial commands (for launchpad discovery and control)
    if (USBSerial.available()) {
        String command = USBSerial.readStringUntil('\n');
        command.trim();

        if (command == "IDENTIFY") {
            handleIdentifyCommand();
        } else if (command == "PING") {
            USBSerial.println("OK:PONG");
        } else if (command == "RESET") {
            USBSerial.println("OK:Reset");
            delay(100);
            ESP.restart();
        } else if (command == "BOOT_MODE") {
            USBSerial.println("OK:Boot mode");
            delay(100);
            // Enter boot mode (implementation depends on hardware)
        } else if (command.startsWith("READ_CONFIG:")) {
            handleReadConfig(command);
        } else if (command.startsWith("WRITE_CONFIG:")) {
            handleWriteConfig(command);
        } else if (command.length() > 0) {
            USBSerial.print("ERROR: Unknown command: ");
            USBSerial.println(command);
        }
    }

    // ... rest of your loop code ...
}

void handleIdentifyCommand() {
    DynamicJsonDocument doc(512);
    doc["name"] = VersionManager::getDeviceName();
    doc["manufacturer"] = VersionManager::getDeviceManufacturer();
    doc["model"] = VersionManager::getDeviceModel();
    doc["version"] = VersionManager::getVersionString();
    doc["build"] = VersionManager::getBuildNumber();

    // Try to get device ID from info.json
    File infoFile = LittleFS.open("/config/info.json", "r");
    if (infoFile) {
        DynamicJsonDocument infoDoc(1024);
        DeserializationError error = deserializeJson(infoDoc, infoFile);
        if (!error && infoDoc.containsKey("id") && infoDoc["id"].as<String>().length() > 0) {
            doc["id"] = infoDoc["id"].as<String>();
        }
        infoFile.close();
    }

    String response;
    serializeJson(doc, response);
    USBSerial.print("OK:");
    USBSerial.println(response);
}

void handleReadConfig(String command) {
    String filename = command.substring(12); // Remove "READ_CONFIG:"
    filename.trim();

    // Security: Only allow reading from /config/ directory
    if (filename.indexOf("..") >= 0 || !filename.startsWith("/config/")) {
        filename = "/config/" + filename;
    }

    File configFile = LittleFS.open(filename, "r");
    if (configFile) {
        String content = configFile.readString();
        configFile.close();
        USBSerial.print("OK:");
        USBSerial.println(content);
    } else {
        USBSerial.println("ERROR: File not found");
    }
}

void handleWriteConfig(String command) {
    // Parse: WRITE_CONFIG:filename\n{json content}
    int colonPos = command.indexOf(':');
    int newlinePos = command.indexOf('\n');

    if (colonPos > 0 && newlinePos > colonPos) {
        String filename = command.substring(colonPos + 1, newlinePos);
        String jsonContent = command.substring(newlinePos + 1);

        // Security: Only allow writing to /config/ directory
        if (filename.indexOf("..") >= 0 || !filename.startsWith("/config/")) {
            filename = "/config/" + filename;
        }

        File configFile = LittleFS.open(filename, "w");
        if (configFile) {
            configFile.print(jsonContent);
            configFile.close();
            USBSerial.println("OK:Config saved");
        } else {
            USBSerial.println("ERROR: Failed to write file");
        }
    } else {
        USBSerial.println("ERROR: Invalid command format");
    }
}
```

---

## Checklist

Use this checklist to ensure your firmware is fully compatible:

- [ ] Updated `DEVICE_NAME`, `DEVICE_MANUFACTURER`, and `DEVICE_MODEL` in `src/version.h`
- [ ] Set `id` field in `data/config/info.json` to match device code (lowercase)
- [ ] Implemented `IDENTIFY` command handler in `loop()`
- [ ] Implemented `PING` command handler
- [ ] Implemented `RESET` command handler
- [ ] Implemented `BOOT_MODE` command handler (if applicable)
- [ ] Implemented configuration file reading (READ_CONFIG)
- [ ] Implemented configuration file writing (WRITE_CONFIG)
- [ ] Tested IDENTIFY command in serial monitor
- [ ] Tested PING command in serial monitor
- [ ] Verified device appears in launchpad after refresh
- [ ] Verified configuration files can be read in launchpad
- [ ] Verified configuration changes can be saved
- [ ] Tested device reset from launchpad
- [ ] Tested boot mode entry (if applicable)

---

## Troubleshooting

### Device Not Appearing in Launchpad

1. **Check serial port**: Verify device is connected and visible in system
2. **Test IDENTIFY command**: Open serial monitor and type `IDENTIFY`
3. **Check response format**: Must start with `OK:` and contain valid JSON
4. **Verify device ID**: Should match manifest file in launchpad
5. **Check logs**: Look for `[SerialDiscovery]` logs in launchpad console

### IDENTIFY Command Not Responding

1. **Check baud rate**: Ensure serial monitor is set to 115200
2. **Check line endings**: Command must end with `\n` (newline)
3. **Verify command handler**: Make sure code is in `loop()` and runs frequently
4. **Check buffer**: Ensure `USBSerial.available()` is being checked

### Configuration Files Not Loading

1. **Check file paths**: Must be in `/config/` directory
2. **Verify file format**: Must be valid JSON
3. **Check file permissions**: Ensure files are readable
4. **Test file reading**: Try reading files manually in serial monitor

### Changes Not Persisting

1. **Verify write handler**: Ensure WRITE_CONFIG command is implemented
2. **Check file system**: Ensure LittleFS is mounted and writable
3. **Test file writing**: Try writing a test file manually
4. **Check for errors**: Look for error responses in serial monitor

---

## Additional Resources

- **Quick Reference**: See [FIRMWARE_QUICK_REFERENCE.md](./FIRMWARE_QUICK_REFERENCE.md) for essential information at a glance
- **Developer Package**: See [FIRMWARE_DEVELOPER_PACKAGE.md](./FIRMWARE_DEVELOPER_PACKAGE.md) for a complete list of files to copy
- **Example Manifest**: See `modules/official/mp-01/manifest.json` for a real-world manifest example
- **Hardware Compatibility Guide**: `docs/hardware/hardware-compatibility-guide.md` - Detailed manifest system documentation
- **Firmware Compatibility Plan**: `docs/firmware/firmware-compatibility-plan.md` - Long-term architecture considerations
- **Serial Communication Plan**: `docs/integration/serial-communication-plan.md` - Detailed protocol specification

---

## Support

If you encounter issues implementing these requirements:

1. Check the troubleshooting section above
2. Review the example implementations
3. Test each command individually in serial monitor
4. Check launchpad console logs for detailed error messages

---

**Last Updated**: 2024-11-07
**Version**: 1.0.0
