# Serial Communication Protocol

## Overview

The Modular Macropad firmware uses a JSON-based serial communication protocol over USB CDC (USBCDC). All requests and responses are formatted as JSON objects. **Plain text commands are also supported** for convenience.

## Protocol Format

### Request Format

**JSON Format (Recommended):**

```json
{
  "id": 123,
  "command": "config:get",
  "key": "system.name"
}
```

**Plain Text Format (Also Supported):**

```
ping
identify
actions:get
components:defaults
```

Plain text commands are automatically converted to JSON format. Commands are case-insensitive and will be converted to lowercase. The `id` field is auto-generated if not provided.

### Response Format

### Response Format (Success)

```json
{
  "id": 123,
  "status": "ok",
  "key": "system.name",
  "value": "ESP32 Device"
}
```

### Response Format (Error)

```json
{
  "id": 123,
  "status": "error",
  "error": {
    "code": "INVALID_KEY",
    "message": "Key path not found",
    "details": "system.invalid"
  }
}
```

## Request Fields

- **id** (optional): Request identifier. If not provided, device will generate one automatically.
- **command** (required): The command to execute (see Commands section below).
- **key** (optional): For get/set operations, specifies the path to the value (e.g., "leds.brightness", "actions.layers.0.layer-name").
- **value** (optional): For set operations, the value to set (can be string, number, boolean, object, or array).
- **data** (optional): For load operations, the complete JSON object to load.
- **path** (optional): For filesystem operations, the file path.
- **content** (optional): For filesystem write operations, the file content.
- **layer_name** (optional): For layer operations, the name of the layer.

## Commands

### Device Commands

#### ping

Test connectivity.

**JSON Format:**

```json
{ "id": 1, "command": "ping" }
```

**Plain Text Format:**

```
PING
```

**Response:**

```json
{ "id": 1, "status": "ok", "message": "pong", "timestamp": 12345 }
```

#### identify

Get device information.

**JSON Format:**

```json
{ "id": 2, "command": "identify" }
```

**Plain Text Format:**

```
IDENTIFY
```

Response:

```json
{
  "id": 2,
  "status": "ok",
  "name": "Modular Macropad",
  "manufacturer": "Nxe5",
  "model": "ESP32-S3",
  "version": "1.0.0",
  "device_id": "mp-01"
}
```

#### status

Get system status.

```json
{ "id": 3, "command": "status" }
```

Response:

```json
{
  "id": 3,
  "status": "ok",
  "uptime": 12345,
  "free_heap": 150000,
  "total_heap": 320000,
  "filesystem_total": 1048576,
  "filesystem_used": 512000,
  "filesystem_free": 536576
}
```

#### reset

Restart the device.

```json
{ "id": 4, "command": "reset" }
```

### Configuration Commands

#### config:get

Get a configuration value by key.

```json
{ "id": 5, "command": "config:get", "key": "system.name" }
```

#### config:set

Set a configuration value by key.

```json
{ "id": 6, "command": "config:set", "key": "system.name", "value": "My Device" }
```

#### config:list

List all configuration keys.

```json
{ "id": 7, "command": "config:list" }
```

#### config:replace

Replace an entire configuration section.

```json
{"id": 8, "command": "config:replace", "key": "display", "data": {...}}
```

#### config:load

Load entire configuration.

```json
{"id": 9, "command": "config:load", "data": {...}}
```

### Components Commands

#### components:get

Get components configuration (full or by key).

```json
{"id": 10, "command": "components:get"}
{"id": 11, "command": "components:get", "key": "components.0.id"}
```

#### components:set

Set a component value by key.

```json
{
  "id": 12,
  "command": "components:set",
  "key": "components.0.size.rows",
  "value": 2
}
```

#### components:load

Load entire components configuration.

```json
{
  "id": 13,
  "command": "components:load",
  "data": {
    "components": [
      {
        "id": "button-1",
        "type": "button",
        "size": { "rows": 1, "columns": 1 },
        "start_location": { "row": 0, "column": 3 }
      }
    ]
  }
}
```

#### components:defaults

Load components from defaults folder.

```json
{ "id": 14, "command": "components:defaults" }
```

### Actions Commands

#### actions:get

Get actions configuration (full or by key).

```json
{"id": 15, "command": "actions:get"}
{"id": 16, "command": "actions:get", "key": "actions.layers.0.layer-name"}
```

#### actions:set

Set an action value by key. **Can set complete button/encoder objects in one command.**

**Set individual field:**

```json
{
  "id": 17,
  "command": "actions:set",
  "key": "actions.layers.0.layer-config.button-1.type",
  "value": "hid"
}
```

**Set complete button action (type + report in one command):**

```json
{
  "id": 18,
  "command": "actions:set",
  "key": "actions.layers.0.layer-config.button-1",
  "value": {
    "type": "hid",
    "report": [0, 0, 4, 0, 0, 0, 0, 0]
  }
}
```

_Note: Report arrays can use integers (auto-converted to hex) or hex strings. The complete object format allows setting both type and report in a single command._

#### actions:load

Load entire actions configuration.

```json
{
  "id": 18,
  "command": "actions:load",
  "data": {
    "actions": {
      "layers": [...]
    }
  }
}
```

#### actions:defaults

Load actions from defaults folder.

```json
{ "id": 19, "command": "actions:defaults" }
```

#### actions:layer:add

Add a new layer.

```json
{
  "id": 20,
  "command": "actions:layer:add",
  "data": {
    "layer-name": "new-layer",
    "active": false,
    "layer-config": {...}
  }
}
```

#### actions:layer:remove

Remove a layer.

```json
{ "id": 21, "command": "actions:layer:remove", "layer_name": "new-layer" }
```

#### actions:layer:switch

Switch to a different active layer.

```json
{ "id": 22, "command": "actions:layer:switch", "layer_name": "new-layer" }
```

#### actions:layer:list

List all available layers.

```json
{ "id": 23, "command": "actions:layer:list" }
```

Response:

```json
{
  "id": 23,
  "status": "ok",
  "layers": ["default-actions-layer", "layer-two"]
}
```

### LEDs Commands

#### leds:get

Get LEDs configuration (full or by key).

```json
{"id": 24, "command": "leds:get"}
{"id": 25, "command": "leds:get", "key": "leds.brightness"}
```

#### leds:set

Set an LED value by key. **Can set complete LED config objects in one command.**

**Set individual value:**

```json
{
  "id": 26,
  "command": "leds:set",
  "key": "leds.brightness",
  "value": 5
}
```

**Set complete LED config item:**

```json
{
  "id": 27,
  "command": "leds:set",
  "key": "leds.config.0",
  "value": {
    "id": "led-1",
    "color": { "r": 255, "g": 0, "b": 0 },
    "pressed_color": { "r": 255, "g": 255, "b": 255 },
    "brightness": 255
  }
}
```

**Set complete color object:**

```json
{
  "id": 28,
  "command": "leds:set",
  "key": "leds.config.0.color",
  "value": { "r": 255, "g": 0, "b": 0 }
}
```

#### leds:load

Load entire LEDs configuration.

```json
{
  "id": 27,
  "command": "leds:load",
  "data": {
    "leds": {
      "layer-name": "default-led-layer",
      "brightness": 3,
      "config": [...]
    }
  }
}
```

#### leds:defaults

Load LEDs from defaults folder.

```json
{ "id": 28, "command": "leds:defaults" }
```

### Info Commands

#### info:get

Get device info (full or by key).

```json
{"id": 29, "command": "info:get"}
{"id": 30, "command": "info:get", "key": "name"}
```

#### info:set

Set an info value by key.

```json
{ "id": 31, "command": "info:set", "key": "name", "value": "My Custom Device" }
```

#### info:load

Load entire info configuration.

```json
{
  "id": 32,
  "command": "info:load",
  "data": {
    "name": "Custom Device",
    "version": "2.0.0",
    ...
  }
}
```

#### info:defaults

Load info from defaults folder.

```json
{ "id": 33, "command": "info:defaults" }
```

### Reports Commands

#### reports:get

Get HID reports configuration (full or by key).

```json
{"id": 34, "command": "reports:get"}
{"id": 35, "command": "reports:get", "key": "hid.0.code"}
```

#### reports:set

Set a report value by key.

```json
{
  "id": 36,
  "command": "reports:set",
  "key": "hid.0.name",
  "value": "A"
}
```

#### reports:load

Load entire reports configuration.

```json
{
  "id": 37,
  "command": "reports:load",
  "data": {
    "hid": [
      {"code": "0x04", "name": "A"},
      ...
    ]
  }
}
```

#### reports:defaults

Load reports from defaults folder.

```json
{ "id": 38, "command": "reports:defaults" }
```

### Display Commands

#### display:get

Get display configuration (full or by key).

```json
{ "id": 39, "command": "display:get" }
```

#### display:set

Set a display value by key.

```json
{ "id": 40, "command": "display:set", "key": "mode", "value": "test" }
```

#### display:load

Load entire display configuration.

```json
{"id": 41, "command": "display:load", "data": {...}}
```

#### display:defaults

Load display from defaults folder.

```json
{ "id": 42, "command": "display:defaults" }
```

### Filesystem Commands

#### filesystem:list

List files in a directory.

```json
{ "id": 43, "command": "filesystem:list", "path": "/config" }
```

Response:

```json
{
  "id": 43,
  "status": "ok",
  "path": "/config",
  "files": [
    { "name": "components.json", "size": 1024, "is_directory": false },
    { "name": "actions.json", "size": 2048, "is_directory": false }
  ]
}
```

#### filesystem:read

Read a file.

```json
{ "id": 44, "command": "filesystem:read", "path": "/config/components.json" }
```

Response:

```json
{
  "id": 44,
  "status": "ok",
  "path": "/config/components.json",
  "content": "{...}"
}
```

#### filesystem:write

Write a file.

```json
{
  "id": 45,
  "command": "filesystem:write",
  "path": "/config/test.txt",
  "content": "Hello World"
}
```

## Key Path Format

Keys use dot notation to navigate nested JSON structures:

- `system.name` - Access "name" in "system" object
- `leds.config.0.color.r` - Access "r" in first config item's color
- `actions.layers.0.layer-config.button-1.type` - Access button-1 type in first layer

Array indices use numeric strings (e.g., "0", "1", "2").

## Examples

### Get a single value

```json
{ "id": 100, "command": "leds:get", "key": "leds.brightness" }
```

Response:

```json
{ "id": 100, "status": "ok", "key": "leds.brightness", "value": 3 }
```

### Set a single value

```json
{ "id": 101, "command": "leds:set", "key": "leds.brightness", "value": 5 }
```

Response:

```json
{ "id": 101, "status": "ok", "key": "leds.brightness", "message": "LED value set" }
```

### Load full configuration

```json
{
  "id": 102,
  "command": "components:load",
  "data": {
    "components": [{ "id": "button-1", "type": "button", "size": { "rows": 1, "columns": 1 } }]
  }
}
```

### Set nested value

```json
{
  "id": 103,
  "command": "actions:set",
  "key": "actions.layers.0.layer-config.button-1.type",
  "value": "hid"
}
```

## Error Codes

- `INVALID_JSON` - Failed to parse JSON request
- `MISSING_COMMAND` - Request missing 'command' field
- `UNKNOWN_COMMAND` - Command not recognized
- `MISSING_PARAMETERS` - Required parameters missing
- `MISSING_KEY` - Key field required but missing
- `MISSING_DATA` - Data field required but missing
- `INVALID_KEY` - Key path not found
- `PARSE_ERROR` - Failed to parse JSON data
- `SAVE_ERROR` - Failed to save configuration
- `LOAD_ERROR` - Failed to load configuration
- `FILE_NOT_FOUND` - File not found
- `WRITE_ERROR` - Failed to write file
- `INVALID_PATH` - Invalid file/directory path
- `BUFFER_OVERFLOW` - Command buffer too large

## Implementation Notes

- All communication uses USB CDC (USBCDC) serial port
- Messages are newline-delimited (LF or CRLF)
- Maximum request size: 8192 bytes
- Request IDs are optional but recommended for tracking
- Device auto-generates IDs if not provided
- All JSON must be valid and properly formatted
- Responses always include the request ID

## Plain Text Command Support

For convenience, plain text commands are supported in addition to JSON format:

**Supported formats:**

- `PING` or `{"command":"ping"}` - Both work
- `IDENTIFY` or `{"command":"identify"}` - Both work
- `actions:get` or `{"command":"actions:get"}` - Both work

**Features:**

- Commands are case-insensitive (automatically converted to lowercase)
- Plain text is automatically wrapped in JSON format
- Command aliases supported (e.g., `actions:default` → `actions:defaults`)
- All responses are still in JSON format

## Enhanced Set Commands

All `:set` commands now support setting complete objects in a single command:

**Actions:** Set complete button/encoder action (type + report)
**LEDs:** Set complete LED config item or color object
**Components:** Set complete component configuration
**Info/Reports/Display:** Set complete nested objects

This eliminates the need for multiple commands to configure one thing.
