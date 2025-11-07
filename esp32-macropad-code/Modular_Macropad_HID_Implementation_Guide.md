# Macropad Firmware HID Implementation Guide

## Overview

This document provides a comprehensive overview of how the Modular Macropad firmware implements HID (Human Interface Device) functionality on the ESP32-S3 platform, and how this approach can be adapted for other projects to include USB-over-Ethernet capabilities when the boot button is not pressed.

## Current Architecture

### Platform Configuration

The firmware is built on the ESP32-S3 platform with the following key configurations:

**PlatformIO Configuration (`platformio.ini`):**
```ini
[env:esp32-s3-mini-n4r2]
platform = espressif32
board = adafruit_qtpy_esp32s3_n4r2
framework = arduino
board_build.psram = enable
board_build.mcu = esp32s3

# Critical USB configuration flags
build_flags = 
    -DARDUINO_USB_MODE=1              # Enable USB mode
    -DARDUINO_USB_CDC_ON_BOOT=1       # Enable CDC serial on boot
    -DARDUINO_USB_MSC_ON_BOOT=0       # Disable Mass Storage
    -DARDUINO_USB_DFU_ON_BOOT=0       # Disable DFU mode
    -DARDUINO_USB_HID_ON_BOOT=1       # Enable HID on boot
    -DBOARD_HAS_PSRAM                 # Enable PSRAM support
```

### HID Architecture Components

#### 1. USB Device Initialization (`main.cpp`)

The firmware initializes USB devices in a specific sequence:

```cpp
void setup() {
    // Initialize USB in Serial mode first
    USB.begin();
    USBSerial.begin();
    
    // Initialize HID components
    ConsumerControl.begin();  // Multimedia keys
    Mouse.begin();           // Mouse functionality  
    Keyboard.begin();        // Keyboard functionality
    
    // Initialize custom HID handler
    initializeHIDHandler();
}
```

**Key USB Devices:**
- `USBHIDKeyboard Keyboard` - Standard keyboard interface
- `USBHIDConsumerControl ConsumerControl` - Media/system keys
- `USBHIDMouse Mouse` - Mouse input functionality
- `USBCDC USBSerial` - Serial communication for debugging

#### 2. HID Handler Architecture (`HIDHandler.h` and `HIDHandler.cpp`)

The `HIDHandler` class provides a unified interface for all HID operations:

**Core Features:**
- Multi-key press support with state tracking
- Thread-safe report queuing system
- Multiple HID report types (Keyboard, Consumer, Mouse)
- Macro execution with timing control
- Binary report processing from hex strings

**Report Structure:**
```cpp
// HID Report Descriptors
#define HID_KEYBOARD_REPORT_SIZE 8   // Standard keyboard report
#define HID_CONSUMER_REPORT_SIZE 4   // Consumer control report
#define HID_MOUSE_REPORT_SIZE    5   // Mouse report

// Report IDs for composite device
#define REPORT_ID_KEYBOARD   1
#define REPORT_ID_MOUSE      2
#define REPORT_ID_CONSUMER   3
#define REPORT_ID_SYSTEM     4
```

**Key State Management:**
```cpp
class HIDHandler {
private:
    std::set<uint8_t> pressedKeys;      // Track currently pressed keys
    uint8_t activeModifiers = 0;        // Current modifier state
    std::mutex reportMutex;             // Thread safety
    std::queue<HIDReport> reportQueue;  // Report processing queue
    
    // Report state structures
    KeyboardReportDescriptor keyboardState;
    ConsumerReportDescriptor consumerState;
    MouseReportDescriptor mouseState;
};
```

#### 3. TinyUSB Integration

The firmware uses ESP32's built-in TinyUSB library for low-level USB communication:

**HID Report Descriptors:**
```cpp
// Keyboard descriptor with modifiers and 6-key rollover
#define TUD_HID_REPORT_DESC_KEYBOARD() { \
  0x05, 0x01,       /* Usage Page (Generic Desktop) */ \
  0x09, 0x06,       /* Usage (Keyboard) */ \
  0xA1, 0x01,       /* Collection (Application) */ \
  // ... full descriptor definition
}

// Consumer control for multimedia keys
#define TUD_HID_REPORT_DESC_CONSUMER() { \
  0x05, 0x0C,       /* Usage Page (Consumer) */ \
  0x09, 0x01,       /* Usage (Consumer Control) */ \
  // ... multimedia key definitions
}
```

## HID Implementation Details

### 1. Key Press Handling

The system supports sophisticated key handling with proper state management:

```cpp
bool HIDHandler::pressKey(uint8_t key) {
    std::lock_guard<std::mutex> lock(reportMutex);
    
    // Prevent duplicate key presses
    if (pressedKeys.find(key) != pressedKeys.end()) {
        return true;
    }
    
    // Add to pressed keys set
    pressedKeys.insert(key);
    
    // Handle modifier keys specially
    if (isModifier(key)) {
        activeModifiers |= keyToModifier(key);
    }
    
    return updateKeyboardReportFromState();
}
```

**Modifier Key Handling:**
```cpp
// Modifier key mappings
#define KEY_MOD_LCTRL  0x01
#define KEY_MOD_LSHIFT 0x02
#define KEY_MOD_LALT   0x04
#define KEY_MOD_LGUI   0x08
// ... and right-hand modifiers

uint8_t keyToModifier(uint8_t key) {
    switch (key) {
        case KEY_LEFT_CTRL:   return KEY_MOD_LCTRL;
        case KEY_LEFT_SHIFT:  return KEY_MOD_LSHIFT;
        // ... other modifier mappings
    }
}
```

### 2. Report Generation and Transmission

**Keyboard Report Structure:**
```
Byte 0: Modifier bits (Ctrl, Shift, Alt, GUI)
Byte 1: Reserved (always 0)
Bytes 2-7: Up to 6 simultaneous key codes
```

**Report Transmission:**
```cpp
bool HIDHandler::sendKeyboardReport(const uint8_t* report, size_t length) {
    if (!tud_mounted() || !tud_hid_ready()) {
        return false;
    }
    
    // Extract modifier and key codes
    uint8_t modifier = report[0];
    uint8_t keycodes[6];
    memcpy(keycodes, &report[2], 6);
    
    // Send via TinyUSB
    return tud_hid_keyboard_report(1, modifier, keycodes);
}
```

### 3. Integration with Configuration System

The HID system integrates with the firmware's JSON configuration system:

**Action Configuration Format:**
```json
{
    "actions": {
        "layer-config": {
            "button-0": {
                "type": "hid",
                "buttonPress": ["0x00", "0x00", "0x04", "0x00", "0x00", "0x00", "0x00", "0x00"]
            }
        }
    }
}
```

**Configuration Processing:**
```cpp
// Convert hex string arrays to binary reports
bool HIDHandler::hexReportToBinary(
    const std::vector<String>& hexReport, 
    uint8_t* binaryReport, 
    size_t maxLength
) {
    for (size_t i = 0; i < hexReport.size() && i < maxLength; i++) {
        const char* hexStr = hexReport[i].c_str();
        if (hexStr[0] == '0' && (hexStr[1] == 'x' || hexStr[1] == 'X')) {
            hexStr += 2;  // Skip "0x" prefix
        }
        binaryReport[i] = (uint8_t)strtol(hexStr, nullptr, 16);
    }
    return true;
}
```

## Boot Button Detection for USB Mode Switching

### Current Implementation Gap

The current firmware does not implement boot button detection for USB mode switching. Here's how to add this capability:

### Implementation Plan

#### 1. Boot Button Detection

**GPIO Configuration:**
```cpp
// Boot button is typically on GPIO 0 for ESP32-S3
#define BOOT_BUTTON_PIN 0

// USB mode enumeration
enum USBMode {
    USB_PRODUCTION = 0,   // Default: HID devices + Serial
    USB_DEVELOPMENT = 1   // Alternative: Ethernet + Serial
};

USBMode currentUSBMode = USB_PRODUCTION;

void detectUSBMode() {
    pinMode(BOOT_BUTTON_PIN, INPUT_PULLUP);
    delay(100);  // Debounce delay
    
    if (digitalRead(BOOT_BUTTON_PIN) == LOW) {
        currentUSBMode = USB_DEVELOPMENT;
        USBSerial.println("USB DEVELOPMENT MODE: Ethernet enabled");
    } else {
        currentUSBMode = USB_PRODUCTION;
        USBSerial.println("USB PRODUCTION MODE: HID enabled");
    }
}
```

#### 2. Conditional USB Initialization

**Modified Setup Function:**
```cpp
void setup() {
    // Detect USB mode early in boot process
    detectUSBMode();
    
    // Initialize USB based on detected mode
    USB.begin();
    USBSerial.begin();
    
    if (currentUSBMode == USB_PRODUCTION) {
        // Standard HID initialization
        initializeHIDDevices();
    } else {
        // Ethernet over USB initialization
        initializeEthernetUSB();
    }
    
    // Continue with common initialization...
}
```

#### 3. USB Descriptor Management

**Dynamic USB Descriptors:**
```cpp
// USB configuration based on mode
typedef struct {
    uint8_t interface_count;
    uint8_t endpoint_count;
    bool has_hid;
    bool has_cdc_serial;
    bool has_cdc_ecm;  // Ethernet Control Model
} usb_mode_config_t;

const usb_mode_config_t production_config = {
    .interface_count = 4,  // HID + CDC
    .endpoint_count = 3,
    .has_hid = true,
    .has_cdc_serial = true,
    .has_cdc_ecm = false
};

const usb_mode_config_t development_config = {
    .interface_count = 3,  // ECM + CDC
    .endpoint_count = 4,
    .has_hid = false,
    .has_cdc_serial = true,
    .has_cdc_ecm = true
};
```

## Ethernet over USB Implementation

### CDC-ECM Network Interface

**Network Handler Class:**
```cpp
class EthernetUSBHandler {
public:
    static bool begin();
    static void update();
    static bool isConnected();
    static IPAddress getLocalIP();
    
private:
    static struct netif ethernet_netif;
    static bool initialized;
};

bool EthernetUSBHandler::begin() {
    // Initialize CDC-ECM interface
    // Configure IP: 192.168.7.1 (device), 192.168.7.2 (host)
    
    initialized = true;
    return true;
}
```

### Network Service Integration

**Modified WiFi Manager:**
```cpp
class NetworkManager {
public:
    static void begin() {
        if (currentUSBMode == USB_DEVELOPMENT) {
            // Use Ethernet over USB
            ethernet_enabled = EthernetUSBHandler::begin();
            if (ethernet_enabled) {
                setupWebServerOnEthernet();
            }
        } else {
            // Use WiFi (current implementation)
            WiFiManager::begin();
        }
    }
    
private:
    static bool wifi_enabled;
    static bool ethernet_enabled;
};
```

## Adapting for Other Projects

### 1. Core Components to Extract

**Essential Files:**
- `HIDHandler.h` and `HIDHandler.cpp` - Core HID functionality
- USB descriptor definitions from `main.cpp`
- PlatformIO configuration flags
- TinyUSB integration patterns

### 2. Customization Points

**HID Report Customization:**
```cpp
// Modify report structures for your specific needs
#define CUSTOM_HID_REPORT_SIZE 16  // Extend for more complex reports

struct CustomHIDReport {
    uint8_t report_id;
    uint8_t custom_data[15];
};
```

**Configuration Integration:**
```cpp
// Adapt the JSON configuration system
class CustomConfigManager {
public:
    static void loadHIDConfig();
    static void processCustomActions();
};
```

### 3. Multi-Mode USB Implementation

**Architecture Pattern:**
```cpp
class USBModeManager {
public:
    enum Mode { HID_MODE, ETHERNET_MODE, CUSTOM_MODE };
    
    static void initialize();
    static Mode detectMode();
    static void switchMode(Mode mode);
    
private:
    static Mode currentMode;
    static void initializeHIDMode();
    static void initializeEthernetMode();
};
```

## Performance Considerations

### 1. Memory Management

**PSRAM Utilization:**
```cpp
#ifdef BOARD_HAS_PSRAM
// Use PSRAM for large buffers
uint8_t* reportBuffer = (uint8_t*)ps_malloc(BUFFER_SIZE);
#else
// Use regular heap for smaller systems
uint8_t* reportBuffer = (uint8_t*)malloc(BUFFER_SIZE);
#endif
```

### 2. Real-time Constraints

**Task Prioritization:**
```cpp
// High priority for HID processing
xTaskCreate(hidProcessingTask, "hid_task", 4096, NULL, 3, NULL);

// Lower priority for network operations
xTaskCreate(networkTask, "network_task", 8192, NULL, 1, NULL);
```

### 3. USB Endpoint Management

**Endpoint Allocation:**
```
ESP32-S3 USB Endpoints:
- Control Endpoint (0): Always reserved
- IN/OUT Endpoints: 5 pairs available
- IN-only Endpoints: 1 additional

Production Mode Usage:
- HID Keyboard: 1 IN endpoint
- HID Consumer: Shared endpoint
- HID Mouse: Shared endpoint  
- CDC Serial: 2 endpoints (IN + OUT)

Development Mode Usage:
- CDC-ECM: 3 endpoints (2 for data, 1 for control)
- CDC Serial: 2 endpoints
```

## Security Considerations

### 1. HID Attack Prevention

**Input Validation:**
```cpp
bool HIDHandler::validateKeyCode(uint8_t keyCode) {
    // Prevent injection of dangerous key combinations
    if (keyCode == KEY_LEFT_GUI && activeModifiers & KEY_MOD_LALT) {
        return false;  // Block Alt+Win combinations
    }
    return true;
}
```

### 2. Network Security (Ethernet Mode)

**Access Control:**
```cpp
class EthernetSecurityManager {
public:
    static bool validateConnection(IPAddress clientIP);
    static void enableFirewall();
    
private:
    static std::set<IPAddress> allowedHosts;
};
```

## Debugging and Diagnostics

### 1. HID Report Monitoring

**Debug Output:**
```cpp
void HIDHandler::debugReport(const uint8_t* report, size_t length, const char* type) {
    USBSerial.printf("%s Report: ", type);
    for (size_t i = 0; i < length; i++) {
        USBSerial.printf("%02X ", report[i]);
    }
    USBSerial.println();
}
```

### 2. USB State Monitoring

**Connection Status:**
```cpp
void monitorUSBStatus() {
    static bool lastMountState = false;
    bool currentMountState = tud_mounted();
    
    if (currentMountState != lastMountState) {
        USBSerial.printf("USB %s\n", currentMountState ? "CONNECTED" : "DISCONNECTED");
        lastMountState = currentMountState;
    }
}
```

## Conclusion

The Modular Macropad firmware implements a robust, scalable HID system that can be adapted for various projects. The key strengths include:

1. **Modular Architecture**: Clean separation between HID handling and application logic
2. **State Management**: Proper tracking of key states and modifiers
3. **Configuration Flexibility**: JSON-based configuration system
4. **Multi-device Support**: Keyboard, mouse, and consumer control in one device
5. **Extensibility**: Easy to add new HID report types or USB modes

For projects requiring both HID and network functionality, the boot button detection pattern provides a clean way to switch between USB modes without requiring separate firmware builds.

The implementation patterns shown here can be adapted to create custom USB devices with complex functionality while maintaining compatibility with standard HID drivers on all major operating systems.

## Example Implementation for New Projects

```cpp
// main.cpp for adapted project
#include "CustomHIDHandler.h"
#include "EthernetUSBHandler.h"

void setup() {
    // Detect boot button state
    USBModeManager::initialize();
    
    switch (USBModeManager::detectMode()) {
        case USBModeManager::HID_MODE:
            CustomHIDHandler::begin();
            break;
            
        case USBModeManager::ETHERNET_MODE:
            EthernetUSBHandler::begin();
            setupWebInterface();
            break;
    }
}

void loop() {
    USBModeManager::update();
    
    if (USBModeManager::getCurrentMode() == USBModeManager::HID_MODE) {
        CustomHIDHandler::processInputs();
    } else {
        EthernetUSBHandler::processNetwork();
    }
}
```

This guide provides a comprehensive foundation for implementing similar HID functionality in other projects while adding the requested USB-over-Ethernet capability based on boot button state. 