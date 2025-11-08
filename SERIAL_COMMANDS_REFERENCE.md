# Serial Commands Reference for Macropad Firmware

This document details all serial commands that the launchpad application sends to the macropad firmware and the expected responses.

## Command Format

All commands are sent as text strings terminated with a newline (`\n`). Responses should also be terminated with a newline.

**Command Format**: `COMMAND_NAME[:parameter]\n`

**Response Format**: 
- Success: `OK:{JSON_DATA}\n` or `OK:READY\n` (for multi-step commands)
- Error: `ERROR:{error_message}\n`

---

## Required Commands

### 1. IDENTIFY

**Purpose**: Device identification and discovery

**Command**: `IDENTIFY\n`

**Response**: `OK:{JSON}\n`

**Example Response**:
```json
{
  "name": "MP-01 Macropad",
  "manufacturer": "Spacebar Labs",
  "model": "MP-01",
  "version": "1.0.0",
  "build": 1,
  "id": "mp-01"
}
```

**Firmware Implementation**:
```cpp
if (command == "IDENTIFY") {
    DynamicJsonDocument doc(512);
    doc["name"] = "MP-01 Macropad";
    doc["manufacturer"] = "Spacebar Labs";
    doc["model"] = "MP-01";
    doc["version"] = VersionManager::getVersion();
    doc["build"] = VersionManager::getBuildNumber();
    
    // Try to read custom ID from /config/info.json
    File infoFile = LittleFS.open("/config/info.json", "r");
    if (infoFile) {
        DynamicJsonDocument infoDoc(512);
        DeserializationError error = deserializeJson(infoDoc, infoFile);
        if (!error && infoDoc.containsKey("id")) {
            doc["id"] = infoDoc["id"].as<String>();
        }
        infoFile.close();
    }
    
    String response;
    serializeJson(doc, response);
    USBSerial.print("OK:");
    USBSerial.println(response);
}
```

---

### 2. READ_CONFIG

**Purpose**: Read configuration files from LittleFS

**Command**: `READ_CONFIG:{filename}\n`

**Examples**:
- `READ_CONFIG:components.json\n`
- `READ_CONFIG:actions.json\n`
- `READ_CONFIG:leds.json\n`
- `READ_CONFIG:info.json\n`
- `READ_CONFIG:reports.json\n`

**Response**: `OK:{JSON_CONTENT}\n` or `ERROR:{error_message}\n`

**Firmware Implementation**:
```cpp
if (command.startsWith("READ_CONFIG:")) {
    String filename = command.substring(12); // Remove "READ_CONFIG:"
    filename.trim();
    
    // Ensure filename is in /config/ directory
    String filepath = "/config/" + filename;
    
    File configFile = LittleFS.open(filepath, "r");
    if (configFile) {
        String content = configFile.readString();
        configFile.close();
        
        // Validate JSON (optional but recommended)
        DynamicJsonDocument doc(8192);
        DeserializationError error = deserializeJson(doc, content);
        
        if (error) {
            USBSerial.print("ERROR: Invalid JSON in ");
            USBSerial.println(filename);
        } else {
            USBSerial.print("OK:");
            USBSerial.println(content);
        }
    } else {
        USBSerial.print("ERROR: File not found: ");
        USBSerial.println(filename);
    }
}
```

**Required Configuration Files**:

#### `/config/components.json`
Contains the physical layout of components (buttons, encoders, display).

```json
{
  "components": [
    {
      "id": "display-1",
      "type": "display",
      "size": { "rows": 2, "columns": 3 },
      "startLocation": { "row": 0, "column": 0 }
    },
    {
      "id": "button-1",
      "type": "button",
      "size": { "rows": 1, "columns": 1 },
      "startLocation": { "row": 0, "column": 3 }
    },
    {
      "id": "encoder-1",
      "type": "encoder",
      "size": { "rows": 1, "columns": 1 },
      "startLocation": { "row": 0, "column": 4 },
      "withButton": true
    }
    // ... more components
  ]
}
```

#### `/config/actions.json`
Contains key mappings and actions for each component.

```json
{
  "actions": {
    "layer-config": {},
    "layer-1": {
      "button-1": {
        "press": {
          "type": "hid",
          "buttonPress": ["0x00", "0x00", "0x04", "0x00", "0x00", "0x00", "0x00", "0x00"]
        }
      },
      "encoder-1": {
        "clockwise": {
          "type": "hid",
          "buttonPress": ["0x00", "0x00", "0xE7", "0x00", "0x00", "0x00", "0x00", "0x00"]
        },
        "counterclockwise": {
          "type": "hid",
          "buttonPress": ["0x00", "0x00", "0xEA", "0x00", "0x00", "0x00", "0x00", "0x00"]
        }
      }
    }
  }
}
```

#### `/config/leds.json`
Contains LED color and intensity configurations.

```json
{
  "leds": {
    "config": [
      {
        "id": "button-1",
        "layers": {
          "default": {
            "normal": { "r": 51, "g": 51, "b": 51 },
            "pressed": { "r": 200, "g": 200, "b": 200 },
            "normalIntensity": 10,
            "pressedIntensity": 10
          },
          "layer-1": {
            "normal": { "r": 255, "g": 0, "b": 0 },
            "pressed": { "r": 0, "g": 255, "b": 0 },
            "normalIntensity": 8,
            "pressedIntensity": 10
          }
        }
      }
      // ... more LED configs
    ]
  }
}
```

#### `/config/info.json`
Contains device metadata.

```json
{
  "id": "mp-01",
  "name": "MP-01 Macropad",
  "version": "1.0.0",
  "author": "Spacebar Labs",
  "description": "Modular macropad with display and encoder"
}
```

#### `/config/reports.json`
Contains HID report definitions (optional).

```json
{
  "reports": {
    "keyboard": {
      "usagePage": 0x07,
      "usage": 0x06,
      "reportSize": 8
    }
  }
}
```

---

### 3. WRITE_CONFIG

**Purpose**: Update configuration files

**Command**: `WRITE_CONFIG:{filename}\n{JSON_CONTENT}\n`

**Example**:
```
WRITE_CONFIG:actions.json
{"actions":{"layer-1":{"button-1":{"press":{"type":"hid","buttonPress":["0x00","0x00","0x04","0x00","0x00","0x00","0x00","0x00"]}}}}}
```

**Response Flow**:
1. Application sends: `WRITE_CONFIG:{filename}\n`
2. Firmware responds: `OK:READY\n`
3. Application sends: `{JSON_CONTENT}\n`
4. Firmware responds: `OK:{success_message}\n` or `ERROR:{error_message}\n`

**Firmware Implementation**:
```cpp
if (command.startsWith("WRITE_CONFIG:")) {
    String filename = command.substring(13); // Remove "WRITE_CONFIG:"
    filename.trim();
    
    // Respond with READY to indicate we're ready for JSON data
    USBSerial.println("OK:READY");
    
    // Wait for JSON content (with timeout)
    unsigned long startTime = millis();
    String jsonContent = "";
    bool dataReceived = false;
    
    while (millis() - startTime < 5000) { // 5 second timeout
        if (USBSerial.available()) {
            jsonContent += USBSerial.readString();
            
            // Check if we have complete JSON (ends with newline or closing brace)
            if (jsonContent.length() > 0 && 
                (jsonContent.endsWith("\n") || jsonContent.endsWith("}"))) {
                dataReceived = true;
                break;
            }
        }
        delay(10);
    }
    
    if (!dataReceived) {
        USBSerial.println("ERROR: Timeout waiting for JSON data");
        return;
    }
    
    // Validate JSON
    DynamicJsonDocument doc(8192);
    DeserializationError error = deserializeJson(doc, jsonContent);
    
    if (error) {
        USBSerial.print("ERROR: Invalid JSON: ");
        USBSerial.println(error.c_str());
        return;
    }
    
    // Write to file
    String filepath = "/config/" + filename;
    File configFile = LittleFS.open(filepath, "w");
    
    if (configFile) {
        configFile.print(jsonContent);
        configFile.close();
        USBSerial.println("OK:Config saved");
        
        // Optionally reload the config in firmware
        // reloadConfig(filename);
    } else {
        USBSerial.print("ERROR: Failed to write file: ");
        USBSerial.println(filename);
    }
}
```

---

### 4. PING

**Purpose**: Test device responsiveness

**Command**: `PING\n`

**Response**: `OK:PONG\n`

**Firmware Implementation**:
```cpp
if (command == "PING") {
    USBSerial.println("OK:PONG");
}
```

---

### 5. REBOOT

**Purpose**: Reboot the device

**Command**: `REBOOT\n`

**Response**: `OK:{message}\n` (sent before reboot)

**Firmware Implementation**:
```cpp
if (command == "REBOOT") {
    USBSerial.println("OK:Rebooting...");
    delay(100); // Give time for response to be sent
    ESP.restart();
}
```

---

## Command Handler Template

Here's a complete command handler template you can use in your firmware:

```cpp
void handleSerialCommand() {
    if (!USBSerial.available()) {
        return;
    }
    
    String command = USBSerial.readStringUntil('\n');
    command.trim();
    
    if (command.length() == 0) {
        return;
    }
    
    // IDENTIFY command
    if (command == "IDENTIFY") {
        // ... IDENTIFY implementation (see above)
    }
    // READ_CONFIG command
    else if (command.startsWith("READ_CONFIG:")) {
        // ... READ_CONFIG implementation (see above)
    }
    // WRITE_CONFIG command
    else if (command.startsWith("WRITE_CONFIG:")) {
        // ... WRITE_CONFIG implementation (see above)
    }
    // PING command
    else if (command == "PING") {
        USBSerial.println("OK:PONG");
    }
    // REBOOT command
    else if (command == "REBOOT") {
        USBSerial.println("OK:Rebooting...");
        delay(100);
        ESP.restart();
    }
    // Unknown command
    else {
        USBSerial.print("ERROR: Unknown command: ");
        USBSerial.println(command);
    }
}

void loop() {
    // ... your existing loop code ...
    
    // Handle serial commands
    handleSerialCommand();
}
```

---

## Testing Commands

You can test these commands using the Logs tab in the launchpad application, or using a serial terminal:

1. **Test IDENTIFY**:
   ```
   IDENTIFY
   ```
   Expected: `OK:{"name":"...","model":"...",...}`

2. **Test READ_CONFIG**:
   ```
   READ_CONFIG:components.json
   ```
   Expected: `OK:{...}` or `ERROR: File not found: components.json`

3. **Test PING**:
   ```
   PING
   ```
   Expected: `OK:PONG`

---

## Error Handling

Always respond with an error message if something goes wrong:

- **File not found**: `ERROR: File not found: {filename}`
- **Invalid JSON**: `ERROR: Invalid JSON: {details}`
- **Unknown command**: `ERROR: Unknown command: {command}`
- **Timeout**: `ERROR: Timeout waiting for data`
- **Permission denied**: `ERROR: Permission denied`

---

## Notes

1. **Baud Rate**: The launchpad uses 115200 baud by default
2. **Line Endings**: Always use `\n` (newline) to terminate commands and responses
3. **JSON Size**: Ensure your JSON documents are large enough (use `DynamicJsonDocument` with appropriate size)
4. **File Paths**: All config files should be in `/config/` directory
5. **Timeout**: Implement timeouts for multi-step commands (like WRITE_CONFIG)
6. **Validation**: Always validate JSON before writing to files

---

## Integration Checklist

- [ ] Implement `IDENTIFY` command handler
- [ ] Implement `READ_CONFIG` command handler
- [ ] Implement `WRITE_CONFIG` command handler
- [ ] Implement `PING` command handler
- [ ] Implement `REBOOT` command handler
- [ ] Create `/config/components.json` file
- [ ] Create `/config/actions.json` file
- [ ] Create `/config/leds.json` file
- [ ] Create `/config/info.json` file
- [ ] Create `/config/reports.json` file (optional)
- [ ] Test all commands via serial terminal
- [ ] Test via launchpad application

---

## Quick Reference

| Command | Purpose | Response |
|---------|---------|----------|
| `IDENTIFY` | Device identification | `OK:{JSON}` |
| `READ_CONFIG:{file}` | Read config file | `OK:{JSON}` or `ERROR:...` |
| `WRITE_CONFIG:{file}` | Write config file | `OK:READY` then `OK:...` |
| `PING` | Test connection | `OK:PONG` |
| `REBOOT` | Reboot device | `OK:Rebooting...` |

