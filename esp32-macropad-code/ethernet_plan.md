# Ethernet over USB Implementation Plan

## Current System Analysis

### Existing USB Configuration
- **Current Setup**: ESP32-S3 with multi-device USB support
  - HID Keyboard (`USBHIDKeyboard`)
  - HID Consumer Control (`USBHIDConsumerControl`) 
  - HID Mouse (`USBHIDMouse`)
  - USB CDC Serial (`USBCDC`)

### USB Endpoint Limitations
- **Maximum**: 6 endpoints total
- **Available**: 5 IN/OUT endpoints + 1 IN endpoint
- **Current Usage**: HID + CDC already consuming multiple endpoints
- **Challenge**: Adding Ethernet requires additional endpoints

### Current Architecture Components
- **Main Controller**: `main.cpp` - USB initialization and core setup
- **Network Layer**: `WiFiManager.cpp` - HTTP server, WebSocket, WiFi management
- **USB Layer**: `HIDHandler.cpp` - HID report management
- **Configuration**: JSON-based config system via LittleFS

## Implementation Strategy

### 1. USB Mode Switching Architecture

#### Boot Detection System
```cpp
// Pin definitions for boot button detection
#define BOOT_BUTTON_PIN 0  // ESP32-S3 boot button (GPIO0)

// USB Mode enumeration
enum USBMode {
    USB_DEVELOPMENT = 0,  // CDC-ECM Ethernet + Serial debugging
    USB_PRODUCTION = 1    // HID devices + minimal CDC serial
};

// Global state
USBMode currentUSBMode = USB_PRODUCTION;
```

#### Mode Selection Logic
```cpp
void setup() {
    // Early boot button detection
    pinMode(BOOT_BUTTON_PIN, INPUT_PULLUP);
    delay(100); // Debounce delay
    
    if (digitalRead(BOOT_BUTTON_PIN) == LOW) {
        currentUSBMode = USB_DEVELOPMENT;
        USBSerial.println("DEVELOPMENT MODE: Ethernet over USB enabled");
    } else {
        currentUSBMode = USB_PRODUCTION;
        USBSerial.println("PRODUCTION MODE: HID devices enabled");
    }
    
    // Configure USB based on selected mode
    switchUSBMode(currentUSBMode);
}
```

### 2. USB Descriptor Management

#### Create Dynamic USB Descriptors
**File**: `include/usb_descriptors_dynamic.h`

```cpp
#ifndef _USB_DESCRIPTORS_DYNAMIC_H_
#define _USB_DESCRIPTORS_DYNAMIC_H_

#include "tusb.h"

// USB Mode dependent configurations
typedef struct {
    uint8_t interface_count;
    uint8_t endpoint_count;
    bool has_hid;
    bool has_cdc_serial;
    bool has_cdc_ecm;
} usb_mode_config_t;

// Mode configurations
extern const usb_mode_config_t production_config;
extern const usb_mode_config_t development_config;

// Dynamic descriptor functions
uint8_t const* tud_descriptor_device_cb(void);
uint8_t const* tud_descriptor_configuration_cb(uint8_t index);
uint16_t const* tud_descriptor_string_cb(uint8_t index, uint16_t langid);

#endif
```

#### Production Mode (Default)
- **Interfaces**: HID Composite (keyboard, mouse, consumer)
- **Endpoints**: 2-3 endpoints
- **Features**: Full macro functionality, LED control, display

#### Development Mode (Boot Button Pressed)
- **Interfaces**: CDC-ECM Network + CDC Serial
- **Endpoints**: 3-4 endpoints  
- **Features**: Ethernet networking, serial debugging, basic functionality

### 3. Ethernet over USB Implementation

#### CDC-ECM Network Interface
**File**: `src/EthernetUSBHandler.h`

```cpp
#ifndef ETHERNET_USB_HANDLER_H
#define ETHERNET_USB_HANDLER_H

#include <Arduino.h>
#include "lwip/netif.h"
#include "lwip/ip_addr.h"

class EthernetUSBHandler {
public:
    static bool begin();
    static void update();
    static bool isConnected();
    static IPAddress getLocalIP();
    static void handleEthernetFrame(uint8_t* data, size_t length);
    
private:
    static struct netif ethernet_netif;
    static bool initialized;
    static void initNetworkInterface();
};

#endif
```

#### Network Configuration
- **IP Address**: 192.168.7.1 (device side)
- **Host IP**: 192.168.7.2 (computer side)
- **Subnet**: 255.255.255.0
- **Protocol**: IPv4 with DHCP server capability

### 4. Conditional Compilation Strategy

#### Feature Flags
**File**: `include/usb_config.h`

```cpp
#ifndef USB_CONFIG_H
#define USB_CONFIG_H

// Compile-time configuration based on USB mode
extern bool usb_ethernet_enabled;
extern bool usb_hid_enabled;

// Runtime mode switching
void configure_usb_mode(USBMode mode);
bool is_development_mode(void);
bool is_production_mode(void);

#endif
```

#### Mode-Specific Component Initialization
```cpp
void initializeUSBComponents() {
    if (currentUSBMode == USB_DEVELOPMENT) {
        // Development mode: Ethernet + Serial
        initializeEthernetUSB();
        initializeCDCSerial();
        USBSerial.println("USB Development mode active");
    } else {
        // Production mode: Full HID functionality
        initializeHIDDevices();
        initializeCDCSerial();
        USBSerial.println("USB Production mode active");
    }
}
```

### 5. Network Service Migration

#### HTTP Server Dual Mode
**Modify**: `src/WiFiManager.cpp`

```cpp
class NetworkManager {
public:
    static void begin();
    static bool isNetworkAvailable();
    static IPAddress getActiveIP();
    
private:
    static bool wifi_enabled;
    static bool ethernet_usb_enabled;
    static AsyncWebServer* active_server;
};

void NetworkManager::begin() {
    if (currentUSBMode == USB_DEVELOPMENT) {
        // Use Ethernet over USB
        ethernet_usb_enabled = EthernetUSBHandler::begin();
        if (ethernet_usb_enabled) {
            setupWebServerOnEthernet();
        }
    } else {
        // Use WiFi (current implementation)
        wifi_enabled = true;
        WiFiManager::begin();
    }
}
```

### 6. Configuration and File System

#### USB Mode Persistence
**File**: `config/usb_mode.json`

```json
{
    "default_mode": "production",
    "force_development": false,
    "ethernet_config": {
        "device_ip": "192.168.7.1",
        "host_ip": "192.168.7.2",
        "netmask": "255.255.255.0",
        "enable_dhcp_server": true
    }
}
```

#### Configuration Loading
```cpp
void loadUSBModeConfig() {
    String config = FileSystemUtils::readFile("/config/usb_mode.json");
    if (!config.isEmpty()) {
        DynamicJsonDocument doc(1024);
        deserializeJson(doc, config);
        
        if (doc["force_development"].as<bool>()) {
            currentUSBMode = USB_DEVELOPMENT;
        }
    }
}
```

### 7. Development Workflow

#### Host Computer Setup
1. **Driver Installation**: CDC-ECM drivers (usually built into modern OS)
2. **Network Configuration**: Set host IP to 192.168.7.2
3. **Web Interface Access**: Navigate to http://192.168.7.1

#### Development Benefits
- **Direct Network Access**: No WiFi setup required
- **Reliable Connection**: USB-based, no wireless interference
- **Fast Transfer**: USB 2.0 speeds for firmware updates
- **Debugging**: Simultaneous network and serial access

### 8. Implementation Phases

#### Phase 1: Basic USB Mode Switching
- [ ] Implement boot button detection
- [ ] Create USBMode enum and switching logic
- [ ] Test basic mode selection

#### Phase 2: CDC-ECM Implementation
- [ ] Implement CDC-ECM USB descriptors
- [ ] Create EthernetUSBHandler class
- [ ] Basic network interface setup

#### Phase 3: Network Stack Integration
- [ ] Integrate with LwIP network stack
- [ ] Implement packet handling
- [ ] Test basic connectivity

#### Phase 4: Web Server Migration
- [ ] Modify WiFiManager for dual operation
- [ ] Test web interface over USB Ethernet
- [ ] Ensure all API endpoints work

#### Phase 5: Production Integration
- [ ] Add configuration persistence
- [ ] Implement proper error handling
- [ ] Performance optimization and testing

### 9. File Structure Changes

```
Modular_Macropad_Firmware/
├── src/
│   ├── main.cpp (modified)
│   ├── EthernetUSBHandler.cpp (new)
│   ├── EthernetUSBHandler.h (new)
│   ├── NetworkManager.cpp (new)
│   ├── NetworkManager.h (new)
│   └── WiFiManager.cpp (modified)
├── include/
│   ├── usb_descriptors_dynamic.h (new)
│   ├── usb_config.h (new)
│   └── usb_descriptors.h (modified)
└── config/
    └── usb_mode.json (new)
```

### 10. Testing Strategy

#### Development Mode Testing
1. **Connection Test**: Verify USB Ethernet enumeration
2. **Network Test**: Ping between host and device
3. **Web Interface Test**: Access configuration pages
4. **File Transfer Test**: Upload/download firmware

#### Production Mode Testing
1. **HID Functionality**: All keyboard/mouse/consumer functions
2. **Macro Execution**: Verify all macro types work
3. **LED Control**: Ensure LED synchronization
4. **Display Updates**: Check display refresh rates

## Benefits of This Approach

1. **Backward Compatibility**: Production mode identical to current functionality
2. **Development Efficiency**: Direct USB connection eliminates WiFi setup
3. **Reliable Debugging**: Stable connection for development
4. **Resource Optimization**: Mode-specific resource allocation
5. **User Choice**: Simple boot button selection

## Considerations

1. **Endpoint Limitations**: Careful endpoint management required
2. **Driver Compatibility**: Host OS driver requirements
3. **Performance**: USB 2.0 bandwidth vs WiFi speeds
4. **Power Consumption**: USB vs WiFi power usage
5. **Security**: Network access implications

This plan provides a comprehensive roadmap for implementing Ethernet over USB while maintaining full backward compatibility with the existing HID functionality. 