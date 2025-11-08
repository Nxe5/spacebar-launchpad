# Firmware Quick Reference - Device Discovery

This is a quick reference guide for firmware developers. For complete details, see [FIRMWARE_COMPATIBILITY_GUIDE.md](./FIRMWARE_COMPATIBILITY_GUIDE.md).

## Essential Files to Copy

Copy these files to your firmware workspace for reference:

1. **`FIRMWARE_COMPATIBILITY_GUIDE.md`** ⭐ (Most Important)
   - Complete implementation guide
   - All code examples
   - Step-by-step instructions

2. **`modules/official/mp-01/manifest.json`**
   - Example manifest file structure
   - Shows required fields for device identification
   - Reference for device capabilities

3. **`docs/hardware/hardware-compatibility-guide.md`**
   - Manifest system explanation
   - Device recognition methods
   - Communication protocols

4. **`docs/integration/serial-communication-plan.md`**
   - Serial protocol specification
   - Command/response formats
   - Example protocol flows

## Device Discovery - The Essentials

### 1. Device Identification Response

When the launchpad sends `IDENTIFY\n`, your firmware must respond with:

```
OK:{"name":"Device Name","manufacturer":"Company","model":"DEVICE-CODE","version":"1.0.0","id":"device-code"}
```

**Required Fields:**
- `name`: Display name (e.g., "MP-01 Macropad")
- `manufacturer`: Company name (e.g., "Spacebar Labs")
- `model`: Device code (e.g., "MP-01") - **Must match manifest device.id**
- `version`: Firmware version (e.g., "1.0.0")
- `id`: Device ID from info.json (e.g., "mp-01") - **Must be lowercase**

### 2. Device Code Matching

The launchpad matches devices using:

1. **Serial IDENTIFY Response** → Matches `model` field to manifest `device.id`
2. **USB VID/PID** → Matches to manifest `device.vendorId` and `device.productId`
3. **Fallback Detection** → Creates device entry for ESP32-S3 USB CDC devices

**Important:** The `model` field in IDENTIFY response should match the `device.id` in the manifest file (case-insensitive).

### 3. Minimum Implementation

**Absolute minimum to be discovered:**

```cpp
// In loop()
if (USBSerial.available()) {
    String cmd = USBSerial.readStringUntil('\n');
    cmd.trim();
    if (cmd == "IDENTIFY") {
        USBSerial.println("OK:{\"name\":\"MP-01 Macropad\",\"manufacturer\":\"Spacebar Labs\",\"model\":\"MP-01\",\"version\":\"1.0.0\",\"id\":\"mp-01\"}");
    }
}
```

### 4. Manifest File Structure (Reference)

Your device needs a manifest file in the launchpad's `modules/` directory:

```json
{
  "device": {
    "id": "mp-01",              // Must match IDENTIFY response "model" field
    "name": "MP-01 Macropad",
    "manufacturer": "Spacebar Labs",
    "type": "macropad"
  },
  "connection": {
    "types": ["serial"],        // Required: at least one connection type
    "serial": {
      "baudRate": 115200,
      "autoDetect": true
    }
  }
}
```

## Quick Checklist

- [ ] Device responds to `IDENTIFY\n` with JSON
- [ ] `model` field matches manifest `device.id`
- [ ] `id` field is lowercase (e.g., "mp-01")
- [ ] Response format: `OK:{json}\n`
- [ ] Manifest file exists in launchpad's `modules/` directory
- [ ] Manifest `device.id` matches firmware `model` field

## Testing

1. **Serial Monitor Test:**
   ```
   Type: IDENTIFY
   Expected: OK:{"name":"...","model":"MP-01",...}
   ```

2. **Launchpad Test:**
   - Connect device
   - Click refresh button
   - Device should appear in dropdown
   - Device name should match `name` field

## Common Issues

**Device not appearing:**
- Check `model` field matches manifest `device.id`
- Verify response starts with `OK:`
- Check serial port is accessible
- Look for `[SerialDiscovery]` logs in launchpad console

**Wrong device name:**
- Update `name` field in IDENTIFY response
- Update `DEVICE_NAME` in `version.h`
- Update `name` in `info.json`

**Device ID mismatch:**
- `model` field (uppercase) should match manifest `device.id` (lowercase)
- `id` field (lowercase) should also match manifest `device.id`

---

**For complete implementation details, see [FIRMWARE_COMPATIBILITY_GUIDE.md](./FIRMWARE_COMPATIBILITY_GUIDE.md)**

