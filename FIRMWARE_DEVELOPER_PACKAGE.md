# Firmware Developer Package

This document lists all files you should copy to your firmware workspace to understand and implement launchpad compatibility.

## 📦 Essential Files (Copy These)

### 1. Core Implementation Guide
- **`FIRMWARE_COMPATIBILITY_GUIDE.md`** ⭐ **START HERE**
  - Complete step-by-step implementation guide
  - All code examples ready to copy-paste
  - Testing procedures and troubleshooting

### 2. Quick Reference
- **`FIRMWARE_QUICK_REFERENCE.md`**
  - Quick lookup for essential information
  - Minimum implementation requirements
  - Common issues and solutions

### 3. Example Manifest
- **`modules/official/mp-01/manifest.json`**
  - Real-world manifest file example
  - Shows all required and optional fields
  - Reference for device capabilities structure

## 📚 Reference Documentation (Optional but Helpful)

### 4. Hardware Compatibility Guide
- **`docs/hardware/hardware-compatibility-guide.md`**
  - Explains the manifest system in detail
  - Device recognition methods
  - Communication protocol requirements

### 5. Serial Communication Plan
- **`docs/integration/serial-communication-plan.md`**
  - Detailed serial protocol specification
  - Command/response format details
  - Example protocol flows

### 6. Firmware Compatibility Plan
- **`docs/firmware/firmware-compatibility-plan.md`**
  - Long-term firmware architecture considerations
  - PlatformIO configuration recommendations
  - Update mechanisms

## 🎯 Recommended Reading Order

1. **Start with:** `FIRMWARE_COMPATIBILITY_GUIDE.md`
   - Read through completely
   - Implement each section as you go
   - Use the checklist to track progress

2. **Reference:** `FIRMWARE_QUICK_REFERENCE.md`
   - Use for quick lookups
   - Check when troubleshooting
   - Verify your implementation

3. **Study:** `modules/official/mp-01/manifest.json`
   - Understand manifest structure
   - See what capabilities are defined
   - Use as template for your device

4. **Deep Dive (Optional):**
   - `docs/hardware/hardware-compatibility-guide.md` - For manifest details
   - `docs/integration/serial-communication-plan.md` - For protocol details

## 📋 What You Need to Implement

### Minimum Requirements (Device Discovery)

1. **Device Identification**
   - Update `src/version.h` with device info
   - Update `data/config/info.json` with device ID
   - Implement `IDENTIFY` command handler

2. **Serial Command Handler**
   - Handle `IDENTIFY\n` command
   - Return JSON response with device info
   - Format: `OK:{"name":"...","model":"...",...}\n`

3. **Manifest File**
   - Create manifest in launchpad's `modules/` directory
   - Set `device.id` to match firmware `model` field
   - Define connection types

### Full Implementation (All Features)

1. **Configuration Management**
   - Implement `READ_CONFIG` command
   - Implement `WRITE_CONFIG` command
   - Support reading/writing JSON config files

2. **Device Control**
   - Implement `RESET` command
   - Implement `BOOT_MODE` command (if applicable)
   - Implement `PING` command

3. **Error Handling**
   - Handle unknown commands
   - Return proper error responses
   - Handle file system errors

## 🔍 Key Concepts

### Device Matching

The launchpad matches devices using:

1. **Serial IDENTIFY Response**
   - Reads `model` field from JSON response
   - Matches to manifest `device.id`
   - Case-insensitive matching

2. **USB VID/PID**
   - Reads USB device descriptors
   - Matches to manifest `device.vendorId` and `device.productId`
   - Fallback for devices without IDENTIFY

3. **Fallback Detection**
   - For ESP32-S3 USB CDC devices
   - Creates device entry automatically
   - Uses VID/PID to identify device type

### Device ID Format

- **Firmware `model` field**: Uppercase (e.g., "MP-01")
- **Firmware `id` field**: Lowercase (e.g., "mp-01")
- **Manifest `device.id`**: Lowercase (e.g., "mp-01")
- **All must match** (case-insensitive for model)

### Response Format

All serial responses follow this format:

```
STATUS:DATA\n
```

- `OK:` - Success, followed by data (usually JSON)
- `ERROR:` - Error, followed by error message
- Always ends with `\n` (newline)

## 🧪 Testing Checklist

Before considering your firmware complete:

- [ ] Device responds to `IDENTIFY` command
- [ ] Response contains all required fields
- [ ] `model` field matches manifest `device.id`
- [ ] Device appears in launchpad after refresh
- [ ] Device name displays correctly
- [ ] Configuration files can be read (if implemented)
- [ ] Configuration changes can be saved (if implemented)
- [ ] Reset command works (if implemented)
- [ ] PING command works

## 📞 Getting Help

If you encounter issues:

1. Check `FIRMWARE_COMPATIBILITY_GUIDE.md` troubleshooting section
2. Verify your implementation against `FIRMWARE_QUICK_REFERENCE.md`
3. Compare your manifest to `modules/official/mp-01/manifest.json`
4. Check launchpad console logs for `[SerialDiscovery]` messages
5. Test each command individually in serial monitor

## 📝 File Structure in Your Workspace

After copying files, your firmware workspace should have:

```
your-firmware/
├── src/
│   ├── version.h              # Update device info here
│   └── main.cpp               # Add serial command handler here
├── data/
│   └── config/
│       └── info.json          # Update device ID here
└── docs/                      # Copy launchpad docs here
    ├── FIRMWARE_COMPATIBILITY_GUIDE.md
    ├── FIRMWARE_QUICK_REFERENCE.md
    └── manifest-example.json  # Copy from modules/official/mp-01/
```

---

**Ready to start?** Open `FIRMWARE_COMPATIBILITY_GUIDE.md` and begin with Step 1!

