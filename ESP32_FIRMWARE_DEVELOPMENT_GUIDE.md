# ESP32 Firmware Development Guide for Spacebar Launchpad

This guide will help you develop ESP32 firmware that is fully compatible with the Spacebar Launchpad desktop application. The guide covers hardware setup, firmware development, serial command protocol implementation, and best practices.

## Table of Contents

1. [Hardware Setup](#hardware-setup)
2. [Development Environment](#development-environment)
3. [Serial Command Protocol](#serial-command-protocol)
4. [Firmware Implementation](#firmware-implementation)
5. [Best Practices](#best-practices)
6. [Testing](#testing)
7. [Troubleshooting](#troubleshooting)

---

## Hardware Setup

### Required Components

- **ESP32 Development Board** (ESP32-Pico, ESP32-S3, or similar)
- **USB to UART Bridge** (CH9102F, CP2102N, FT232RL, or similar)
- **USB Cable** (for power and data)
- **Optional**: Breadboard and jumper wires for prototyping

### USB to UART Bridge Options

| Bridge Chip | Pros | Cons | Recommended |
|------------|------|------|-------------|
| **CH9102F** | Low cost, widely available | Less common drivers | ✅ Good choice |
| **CP2102N** | Excellent driver support | Slightly more expensive | ✅ Best choice |
| **FT232RL** | Industry standard | More expensive | ✅ Reliable |
| **CH340** | Very low cost | Driver issues on some systems | ⚠️ Use with caution |

### Wiring Diagram

```
ESP32                    USB to UART Bridge
------                    -----------------
VCC  ────────────────────> 3.3V (or 5V if bridge supports)
GND  ────────────────────> GND
TX   ────────────────────> RX
RX   ────────────────────> TX
```

**Important Notes:**
- **Voltage Level**: Most ESP32 boards are 3.3V. Ensure your USB bridge supports 3.3V logic levels.
- **No Hardware Flow Control**: The launchpad doesn't use RTS/CTS, so you can leave those unconnected.
- **Baud Rate**: Use 115200 baud (8N1) - this is the standard for the launchpad.

### ESP32 Pin Selection

For serial communication, you can use any available UART pins:

**ESP32 (Classic):**
- UART0: GPIO1 (TX), GPIO3 (RX) - Usually used for programming
- UART1: GPIO9 (TX), GPIO10 (RX) - Usually used for flash
- UART2: Any available GPIO pins

**ESP32-S3:**
- UART0: GPIO43 (TX), GPIO44 (RX) - Usually used for programming
- UART1: Any available GPIO pins

**Recommendation**: Use UART2 (or UART1 on ESP32-S3) for device communication, leaving UART0 for programming/debugging.

---

## Development Environment

### PlatformIO Setup (Recommended)

1. **Install PlatformIO**:
   ```bash
   # Install PlatformIO IDE or CLI
   # Visit: https://platformio.org/install
   ```

2. **Create New Project**:
   ```bash
   pio project init --board esp32dev
   # or for ESP32-S3:
   pio project init --board esp32-s3-devkitc-1
   ```

3. **platformio.ini Configuration**:
   ```ini
   [env:esp32dev]
   platform = espressif32
   board = esp32dev
   framework = arduino
   monitor_speed = 115200
   monitor_filters = default
   upload_speed = 921600
   
   lib_deps = 
       bblanchon/ArduinoJson@^6.21.0
       me-no-dev/AsyncTCP@^1.1.1
       me-no-dev/ESPAsyncWebServer@^1.2.3
       me-no-dev/ESPAsyncTCP@^1.2.0
   ```

### Arduino IDE Setup (Alternative)

1. **Install ESP32 Board Support**:
   - Add to Additional Board Manager URLs: `https://raw.githubusercontent.com/espressif/arduino-esp32/gh-pages/package_esp32_index.json`
   - Install "esp32" by Espressif Systems

2. **Required Libraries**:
   - ArduinoJson (by Benoit Blanchon)
   - ESPAsyncWebServer (if using WiFi)
   - LittleFS (for file system)

---

## Serial Command Protocol

### Protocol Overview

The Spacebar Launchpad uses a simple text-based serial protocol:

- **Baud Rate**: 115200 (8N1)
- **Line Endings**: Commands end with `\n` (newline)
- **Encoding**: UTF-8
- **Timeout**: 30 seconds for multi-phase commands
- **Response Format**: `STATUS[:DATA]\n`

### Status Codes

- `OK` - Command succeeded
- `ERROR` - Command failed
- `READY` - Ready for next step (multi-phase commands)
- `PROGRESS` - Progress update (for long operations)

### Required Commands

#### 1. IDENTIFY

**Purpose**: Device identification and discovery

**Command**: `IDENTIFY\n`

**Response**: `OK:{json_device_info}\n`

**Example Response**:
```json
{
  "name": "My Macropad",
  "manufacturer": "Your Company",
  "model": "MM-01",
  "version": "1.0.0",
  "build": 123,
  "id": "mm-01"
}
```

**Implementation**:
```cpp
if (command == "IDENTIFY") {
    DynamicJsonDocument doc(512);
    doc["name"] = "My Macropad";
    doc["manufacturer"] = "Your Company";
    doc["model"] = "MM-01";
    doc["version"] = "1.0.0";
    doc["build"] = 123;
    doc["id"] = "mm-01";  // Should match your device ID
    
    String response;
    serializeJson(doc, response);
    Serial.print("OK:");
    Serial.println(response);
}
```

---

#### 2. PING

**Purpose**: Health check and connectivity test

**Command**: `PING\n`

**Response**: `OK:PONG\n`

**Implementation**:
```cpp
if (command == "PING") {
    Serial.println("OK:PONG");
}
```

---

#### 3. READ_CONFIG

**Purpose**: Read configuration files from LittleFS

**Command**: `READ_CONFIG:filename\n`

**Response**: 
- `OK:{json_content}\n` - File contents
- `ERROR:File not found: filename\n` - File doesn't exist

**Supported Files**:
- `info.json` - Device information
- `components.json` - Physical component layout
- `actions.json` - Key/encoder actions and layers
- `leds.json` - LED configuration
- `display.json` - Display configuration
- `reports.json` - HID report definitions

**Implementation**:
```cpp
if (command.startsWith("READ_CONFIG:")) {
    String filename = command.substring(11);  // Remove "READ_CONFIG:"
    filename.trim();
    
    // Sanitize path - only allow reading from /config/ directory
    String filepath = "/config/" + filename;
    
    // Security: Prevent directory traversal
    if (filepath.indexOf("..") >= 0) {
        Serial.println("ERROR:Invalid file path");
        return;
    }
    
    File configFile = LittleFS.open(filepath, "r");
    if (configFile) {
        String content = configFile.readString();
        configFile.close();
        
        // Validate JSON (optional but recommended)
        DynamicJsonDocument doc(8192);
        DeserializationError error = deserializeJson(doc, content);
        
        if (error) {
            Serial.print("ERROR:Invalid JSON in ");
            Serial.println(filename);
        } else {
            Serial.print("OK:");
            Serial.println(content);
        }
    } else {
        Serial.print("ERROR:File not found: ");
        Serial.println(filename);
    }
}
```

---

#### 4. WRITE_CONFIG (Two-Phase Protocol)

**Purpose**: Write configuration files with atomic write and validation

**Phase 1 - Initiate**:
```
> WRITE_CONFIG:actions.json
< READY:Send JSON data
```

**Phase 2 - Send JSON**:
```
> {"actions":{"layers":[...]}}
< OK:Config saved:abc123def456
```

**Features**:
- **Atomic Write**: Write to temp file, validate, then rename
- **JSON Validation**: Validate JSON syntax before writing
- **Auto-Reload**: Automatically reload `actions.json` and `leds.json` after write
- **Checksum**: Return CRC32 checksum for verification

**Implementation**:
```cpp
if (command.startsWith("WRITE_CONFIG:")) {
    String filename = command.substring(13);  // Remove "WRITE_CONFIG:"
    filename.trim();
    
    // Respond with READY
    Serial.println("READY:Send JSON data");
    
    // Wait for JSON content (with timeout)
    unsigned long startTime = millis();
    String jsonContent = "";
    bool dataReceived = false;
    
    while (millis() - startTime < 30000) {  // 30 second timeout
        if (Serial.available()) {
            while (Serial.available()) {
                char c = Serial.read();
                if (c != '\n' && c != '\r') {
                    jsonContent += c;
                } else if (c == '\n' && jsonContent.length() > 0) {
                    dataReceived = true;
                    break;
                }
            }
            if (dataReceived) break;
        }
        delay(10);
    }
    
    if (!dataReceived || jsonContent.length() == 0) {
        Serial.println("ERROR:Timeout waiting for JSON data");
        return;
    }
    
    // Check size limit (32KB)
    if (jsonContent.length() > 32768) {
        Serial.println("ERROR:JSON data too large (max 32768 bytes)");
        return;
    }
    
    // Validate JSON
    DynamicJsonDocument doc(32768);
    DeserializationError error = deserializeJson(doc, jsonContent);
    
    if (error) {
        Serial.print("ERROR:Invalid JSON: ");
        Serial.println(error.c_str());
        return;
    }
    
    // Atomic write: Write to temp file first
    String tempPath = "/config/." + filename + ".tmp";
    String finalPath = "/config/" + filename;
    
    File tempFile = LittleFS.open(tempPath, "w");
    if (!tempFile) {
        Serial.println("ERROR:Failed to create temp file");
        return;
    }
    
    tempFile.print(jsonContent);
    tempFile.close();
    
    // Validate the written file
    File validateFile = LittleFS.open(tempPath, "r");
    if (!validateFile) {
        Serial.println("ERROR:Failed to validate temp file");
        LittleFS.remove(tempPath);
        return;
    }
    
    // Re-parse to ensure it's valid
    String validateContent = validateFile.readString();
    validateFile.close();
    
    DynamicJsonDocument validateDoc(32768);
    DeserializationError validateError = deserializeJson(validateDoc, validateContent);
    
    if (validateError) {
        Serial.println("ERROR:Validation failed after write");
        LittleFS.remove(tempPath);
        return;
    }
    
    // Calculate checksum (CRC32)
    uint32_t checksum = calculateCRC32(validateContent);
    char checksumStr[9];
    sprintf(checksumStr, "%08x", checksum);
    
    // Remove old file if exists
    if (LittleFS.exists(finalPath)) {
        LittleFS.remove(finalPath);
    }
    
    // Rename temp file to final file (atomic operation)
    if (!LittleFS.rename(tempPath, finalPath)) {
        Serial.println("ERROR:Failed to rename temp file");
        LittleFS.remove(tempPath);
        return;
    }
    
    // Auto-reload if actions.json or leds.json
    if (filename == "actions.json" || filename == "leds.json") {
        reloadConfig(filename);
    }
    
    Serial.print("OK:Config saved:");
    Serial.println(checksumStr);
}

// CRC32 calculation function
uint32_t calculateCRC32(const String& data) {
    uint32_t crc = 0xFFFFFFFF;
    for (size_t i = 0; i < data.length(); i++) {
        crc ^= data[i];
        for (int j = 0; j < 8; j++) {
            if (crc & 1) {
                crc = (crc >> 1) ^ 0xEDB88320;
            } else {
                crc >>= 1;
            }
        }
    }
    return ~crc;
}
```

---

#### 5. RELOAD

**Purpose**: Reload configuration without full restart

**Command**: `RELOAD\n`

**Response**: `OK:Reloaded\n`

**Implementation**:
```cpp
if (command == "RELOAD") {
    // Reload actions.json if KeyHandler available
    if (filename == "actions.json") {
        // Reload your key handler configuration
        // Example: keyHandler.loadConfig();
    }
    
    // Reload leds.json if LEDHandler available
    if (filename == "leds.json") {
        // Reload your LED handler configuration
        // Example: ledHandler.loadConfig();
    }
    
    Serial.println("OK:Reloaded");
}
```

---

#### 6. CONFIG_STATUS

**Purpose**: Get metadata about a configuration file

**Command**: `CONFIG_STATUS:filename\n`

**Response**: `OK:{status_info}\n`

**Example Response**:
```json
{
  "exists": true,
  "size": 2048,
  "checksum": "a1b2c3d4"
}
```

**Implementation**:
```cpp
if (command.startsWith("CONFIG_STATUS:")) {
    String filename = command.substring(14);
    filename.trim();
    String filepath = "/config/" + filename;
    
    if (LittleFS.exists(filepath)) {
        File file = LittleFS.open(filepath, "r");
        if (file) {
            size_t fileSize = file.size();
            String content = file.readString();
            file.close();
            
            uint32_t checksum = calculateCRC32(content);
            char checksumStr[9];
            sprintf(checksumStr, "%08x", checksum);
            
            DynamicJsonDocument doc(256);
            doc["exists"] = true;
            doc["size"] = fileSize;
            doc["checksum"] = checksumStr;
            
            String response;
            serializeJson(doc, response);
            Serial.print("OK:");
            Serial.println(response);
        } else {
            Serial.println("OK:{\"exists\":false}");
        }
    } else {
        Serial.println("OK:{\"exists\":false}");
    }
}
```

---

#### 7. LIST_CONFIGS

**Purpose**: List all available configuration files

**Command**: `LIST_CONFIGS\n`

**Response**: `OK:{json_array_of_filenames}\n`

**Example Response**:
```json
["info.json", "components.json", "actions.json", "leds.json", "display.json"]
```

**Implementation**:
```cpp
if (command == "LIST_CONFIGS") {
    Dir dir = LittleFS.openDir("/config");
    DynamicJsonDocument doc(1024);
    JsonArray array = doc.to<JsonArray>();
    
    while (dir.next()) {
        if (dir.fileName().endsWith(".json")) {
            array.add(dir.fileName());
        }
    }
    
    String response;
    serializeJson(doc, response);
    Serial.print("OK:");
    Serial.println(response);
}
```

---

#### 8. VALIDATE_CONFIG (Optional but Recommended)

**Purpose**: Validate JSON configuration without writing

**Command**: `VALIDATE_CONFIG:filename\n` (multi-phase, same as WRITE_CONFIG)

**Implementation**: Similar to WRITE_CONFIG but don't write the file, just validate.

---

#### 9. RESET

**Purpose**: Restart the device

**Command**: `RESET\n`

**Response**: `OK:Reset\n` (then device restarts)

**Implementation**:
```cpp
if (command == "RESET") {
    Serial.println("OK:Reset");
    delay(100);  // Give time for response to be sent
    ESP.restart();
}
```

---

## Firmware Implementation

### Complete Serial Command Handler Example

```cpp
#include <Arduino.h>
#include <LittleFS.h>
#include <ArduinoJson.h>

// Serial command buffer
String commandBuffer = "";

void setup() {
    Serial.begin(115200);
    
    // Initialize LittleFS
    if (!LittleFS.begin()) {
        Serial.println("ERROR:Failed to initialize filesystem");
        return;
    }
    
    // Create /config directory if it doesn't exist
    // (LittleFS doesn't need explicit directory creation, but good practice)
    
    Serial.println("Device ready");
}

void loop() {
    handleSerialCommands();
    // Your other loop code here
}

void handleSerialCommands() {
    if (!Serial.available()) {
        return;
    }
    
    // Read available data
    while (Serial.available()) {
        char c = Serial.read();
        
        if (c == '\n' || c == '\r') {
            if (commandBuffer.length() > 0) {
                commandBuffer.trim();
                processCommand(commandBuffer);
                commandBuffer = "";
            }
        } else {
            commandBuffer += c;
            
            // Prevent buffer overflow
            if (commandBuffer.length() > 512) {
                commandBuffer = "";
                Serial.println("ERROR:Command too long");
            }
        }
    }
}

void processCommand(const String& command) {
    if (command.length() == 0) {
        return;
    }
    
    // IDENTIFY
    if (command == "IDENTIFY") {
        handleIdentify();
    }
    // PING
    else if (command == "PING") {
        Serial.println("OK:PONG");
    }
    // READ_CONFIG
    else if (command.startsWith("READ_CONFIG:")) {
        handleReadConfig(command);
    }
    // WRITE_CONFIG
    else if (command.startsWith("WRITE_CONFIG:")) {
        handleWriteConfig(command);
    }
    // RELOAD
    else if (command == "RELOAD") {
        handleReload();
    }
    // CONFIG_STATUS
    else if (command.startsWith("CONFIG_STATUS:")) {
        handleConfigStatus(command);
    }
    // LIST_CONFIGS
    else if (command == "LIST_CONFIGS") {
        handleListConfigs();
    }
    // VALIDATE_CONFIG
    else if (command.startsWith("VALIDATE_CONFIG:")) {
        handleValidateConfig(command);
    }
    // RESET
    else if (command == "RESET") {
        Serial.println("OK:Reset");
        delay(100);
        ESP.restart();
    }
    // Unknown command
    else {
        Serial.print("ERROR:Unknown command: ");
        Serial.println(command);
    }
}

// Implement all handler functions as shown in previous sections
```

---

## Best Practices

### 1. File System Management

- **Use LittleFS**: More reliable than SPIFFS for ESP32
- **Atomic Writes**: Always write to temp file first, then rename
- **Path Sanitization**: Prevent directory traversal attacks (`..`)
- **Size Limits**: Enforce maximum file sizes (32KB recommended)

### 2. JSON Handling

- **Use ArduinoJson**: Industry standard, well-tested
- **Dynamic Sizing**: Use `DynamicJsonDocument` with appropriate size
- **Validate Before Write**: Always validate JSON before writing to filesystem
- **Error Messages**: Provide clear, actionable error messages

### 3. Serial Communication

- **Buffer Management**: Prevent buffer overflow (512 char limit for commands)
- **Timeout Handling**: Implement timeouts for multi-phase commands (30 seconds)
- **Line Endings**: Always use `\n` (newline) for command termination
- **Response Format**: Always follow `STATUS[:DATA]\n` format

### 4. Error Handling

- **Clear Error Messages**: Use descriptive error messages
- **Error Recovery**: Handle errors gracefully, don't crash
- **Logging**: Log errors for debugging (but don't spam serial)

### 5. Configuration Files

- **Default Configs**: Provide default configuration files
- **Schema Validation**: Validate JSON structure matches expected schema
- **Backward Compatibility**: Handle missing fields gracefully

### 6. Performance

- **Non-Blocking**: Don't block the main loop for too long
- **Efficient Parsing**: Use streaming JSON parsing for large files
- **Memory Management**: Free memory after operations

---

## Testing

### Manual Testing

1. **Test IDENTIFY**:
   ```
   IDENTIFY
   ```
   Expected: `OK:{"name":"...","model":"...",...}`

2. **Test PING**:
   ```
   PING
   ```
   Expected: `OK:PONG`

3. **Test READ_CONFIG**:
   ```
   READ_CONFIG:info.json
   ```
   Expected: `OK:{...}` or `ERROR:File not found: info.json`

4. **Test WRITE_CONFIG**:
   ```
   WRITE_CONFIG:test.json
   READY:Send JSON data
   {"test": "data"}
   ```
   Expected: `OK:Config saved:checksum`

5. **Test CONFIG_STATUS**:
   ```
   CONFIG_STATUS:test.json
   ```
   Expected: `OK:{"exists":true,"size":15,"checksum":"..."}`

### Automated Testing

Create a test script that:
1. Sends each command
2. Validates responses
3. Tests error cases
4. Verifies checksums
5. Tests timeout scenarios

---

## Troubleshooting

### Device Not Responding

1. **Check Baud Rate**: Ensure 115200 baud
2. **Check Wiring**: Verify TX/RX are correctly connected (crossed)
3. **Check Power**: Ensure device has adequate power
4. **Check Drivers**: Install USB to UART bridge drivers

### JSON Parsing Errors

1. **Check JSON Syntax**: Validate JSON with online validator
2. **Check Document Size**: Ensure `DynamicJsonDocument` is large enough
3. **Check Encoding**: Ensure UTF-8 encoding

### File System Errors

1. **Format Filesystem**: May need to reformat LittleFS
2. **Check Space**: Ensure sufficient filesystem space
3. **Check Permissions**: Ensure files are readable/writable

### Timeout Issues

1. **Increase Timeout**: May need longer timeout for large files
2. **Check Serial Speed**: Ensure baud rate is correct
3. **Check Buffer**: Ensure serial buffer is large enough

---

## Example Project Structure

```
your-firmware/
├── platformio.ini
├── src/
│   ├── main.cpp
│   ├── SerialCommandHandler.h
│   ├── SerialCommandHandler.cpp
│   ├── ConfigManager.h
│   ├── ConfigManager.cpp
│   └── utils/
│       ├── CRC32.h
│       └── CRC32.cpp
├── data/
│   └── config/
│       ├── info.json
│       ├── components.json
│       ├── actions.json
│       └── leds.json
└── README.md
```

---

## Additional Resources

- **ArduinoJson Documentation**: https://arduinojson.org/
- **ESP32 Arduino Core**: https://github.com/espressif/arduino-esp32
- **LittleFS Documentation**: https://github.com/littlefs-project/littlefs
- **Serial Command Protocol Reference**: See `SERIAL_COMMANDS_PLAN.md` in this repository

---

## Quick Reference

### Minimum Required Commands

For basic compatibility with the launchpad, implement at least:

1. ✅ `IDENTIFY` - Device identification
2. ✅ `PING` - Health check
3. ✅ `READ_CONFIG` - Read config files
4. ✅ `WRITE_CONFIG` - Write config files (two-phase)
5. ✅ `RELOAD` - Reload configuration

### Recommended Additional Commands

6. ✅ `CONFIG_STATUS` - Check file status
7. ✅ `LIST_CONFIGS` - List available files
8. ✅ `VALIDATE_CONFIG` - Validate before writing
9. ✅ `RESET` - Restart device

### Command Response Times

- **Simple Commands** (PING, IDENTIFY): < 100ms
- **Read Operations**: < 500ms
- **Write Operations**: < 5 seconds (depends on file size)
- **Reload Operations**: < 2 seconds

---

**Last Updated**: 2024-11-07  
**Protocol Version**: 1.0.0  
**Compatible Launchpad Version**: 1.0.0+



