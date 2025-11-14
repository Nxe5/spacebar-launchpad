# Configuration Write Architecture

## How Config Writes Work

The system uses a **single generic command** `WRITE_CONFIG:filename` that works for all configuration file types. The filename parameter determines which config file is being written.

## Current Implementation

### Single Generic Command Approach

**Command Format:**
```
WRITE_CONFIG:filename
```

**How it works:**
1. Application layer receives `configType` (e.g., "actions", "leds", "components")
2. Converts to filename: `configType + ".json"` → `"actions.json"`
3. Sends: `WRITE_CONFIG:actions.json`
4. Firmware writes to `/config/actions.json`

**Example Flow:**
```typescript
// Application layer (macropadHandlers.ts)
const configType = "actions";  // or "leds", "components", etc.
const filename = `${configType}.json`;  // → "actions.json"
await serialComm.writeConfig(filename, data);

// Serial command sent to device
WRITE_CONFIG:actions.json
```

### Supported Config Files

| Config Type | Filename | Command |
|------------|----------|---------|
| Actions | `actions.json` | `WRITE_CONFIG:actions.json` |
| LEDs | `leds.json` | `WRITE_CONFIG:leds.json` |
| Components | `components.json` | `WRITE_CONFIG:components.json` |
| Info | `info.json` | `WRITE_CONFIG:info.json` |
| Reports | `reports.json` | `WRITE_CONFIG:reports.json` |
| Display | `display.json` | `WRITE_CONFIG:display.json` |

## Why Single Generic Command?

### ✅ Advantages

1. **Flexibility**: One command handles all config types
2. **Extensibility**: New config types don't require firmware changes
3. **Simplicity**: Less code duplication in firmware
4. **Consistency**: Same protocol for all config writes
5. **Future-proof**: Can write any file in `/config/` directory

### ❌ Alternative: Separate Commands Per Type

**If we used separate commands:**
```
WRITE_ACTIONS:{json}
WRITE_LEDS:{json}
WRITE_COMPONENTS:{json}
WRITE_INFO:{json}
```

**Problems:**
- More firmware code to maintain
- Need firmware update for new config types
- Code duplication (same logic, different command names)
- Less flexible

## How It Works in Practice

### 1. Application Layer (TypeScript)

```typescript
// src/main/ipc/macropadHandlers.ts
ipcMain.handle('macropad:updateConfig', async (_, deviceId: string, configType: string, data: any) => {
  // configType = "actions", "leds", "components", etc.
  const filename = `${configType}.json`;  // → "actions.json"
  
  const serialComm = getSerialComm(portPath);
  await serialComm.writeConfig(filename, data);
});
```

### 2. Serial Communication Layer

```typescript
// src/main/services/SerialCommunication.ts
async writeConfig(filename: string, data: any) {
  // filename = "actions.json"
  const jsonData = JSON.stringify(data);
  
  // Phase 1: Send command with filename
  await sendCommand(`WRITE_CONFIG:${filename}`);
  // → "WRITE_CONFIG:actions.json"
  
  // Phase 2: Wait for READY
  // ← "READY:Send JSON data"
  
  // Phase 3: Send JSON data
  await sendData(jsonData);
  
  // Phase 4: Get confirmation
  // ← "OK:Config saved:checksum"
}
```

### 3. Firmware Layer (C++)

```cpp
// Firmware receives: WRITE_CONFIG:actions.json
void handleWriteConfig(const String& command) {
    // Parse filename from command
    String filename = command.substring(13);  // Remove "WRITE_CONFIG:"
    // filename = "actions.json"
    
    // Respond with READY
    Serial.println("READY:Send JSON data");
    
    // Wait for JSON data...
    // Write to /config/actions.json
    String filepath = "/config/" + filename;
    // → "/config/actions.json"
}
```

## Special Behaviors Per Config Type

While the command is generic, the firmware can have **special handling** based on the filename:

### Auto-Reload Behavior

```cpp
// After writing, firmware checks filename
if (filename == "actions.json" || filename == "leds.json") {
    // Automatically reload these configs
    reloadConfig(filename);
}
```

### Validation Per Type

```cpp
// Firmware can validate based on filename
if (filename == "actions.json") {
    // Validate actions structure
    validateActionsStructure(jsonData);
} else if (filename == "leds.json") {
    // Validate LED structure
    validateLedsStructure(jsonData);
}
```

## Current Implementation Status

✅ **Already Implemented:**
- Generic `WRITE_CONFIG:filename` command
- Filename parameter determines config type
- Two-phase protocol (WRITE_CONFIG → READY → JSON → OK)
- Auto-reload for `actions.json` and `leds.json`
- Atomic writes with checksum verification

✅ **Working Correctly:**
- Application converts `configType` to `filename`
- Serial communication sends correct command
- Firmware writes to correct file path
- All config types use same protocol

## Summary

**The system uses a single generic `WRITE_CONFIG:filename` command because:**

1. **It's more flexible** - can write any config file without firmware changes
2. **It's simpler** - one command, one implementation
3. **It's extensible** - new config types just need new filenames
4. **It follows best practices** - parameterized commands are better than command proliferation

**The filename parameter is the key** - it tells the firmware:
- Which file to write (`/config/actions.json`)
- What type of config it is (for validation/reload logic)
- Where to store it (always in `/config/` directory)

This design is **better than separate commands** because it's more maintainable and flexible.


