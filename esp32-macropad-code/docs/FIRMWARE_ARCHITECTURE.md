# Firmware Architecture Documentation

## Overview

The Modular Macropad firmware is built on the ESP32 platform and uses a modular architecture to handle different aspects of the macropad's functionality. The firmware is written in C++ and uses PlatformIO for building and deployment.

## Core Components

### 1. Configuration Management (`ConfigManager`)
- Handles loading and parsing of JSON configuration files
- Manages layer switching and active configurations
- Provides configuration validation and error handling
- Located in: `ConfigManager.cpp` and `ConfigManager.h`

### 2. Key Handling (`KeyHandler`)
- Processes button inputs and state changes
- Manages key debouncing and input detection
- Coordinates with HIDHandler for key actions
- Located in: `KeyHandler.cpp` and `KeyHandler.h`

### 3. HID Communication (`HIDHandler`)
- Manages USB HID protocol communication
- Handles key press and release events
- Supports multiple key combinations
- Located in: `HIDHandler.cpp` and `HIDHandler.h`

### 4. Encoder Management (`EncoderHandler`)
- Processes rotary encoder inputs
- Handles encoder button states
- Supports different encoder modes (volume, scrolling, etc.)
- Located in: `EncoderHandler.cpp` and `EncoderHandler.h`

### 5. LED Control (`LEDHandler`)
- Manages RGB LED states and animations
- Provides visual feedback for layer changes
- Handles LED patterns and effects
- Located in: `LEDHandler.cpp` and `LEDHandler.h`

### 6. Display Interface (`DisplayHandler`)
- Manages OLED display output
- Shows current layer and button states
- Provides visual configuration feedback
- Located in: `DisplayHandler.cpp` and `DisplayHandler.h`

### 7. WiFi Management (`WiFiManager`)
- Handles wireless connectivity
- Manages OTA updates
- Provides remote configuration capabilities
- Located in: `WiFiManager.cpp` and `WiFiManager.h`

### 8. Macro System (`MacroHandler`)
- Processes and executes macro sequences
- Supports complex key combinations
- Handles macro recording and playback
- Located in: `MacroHandler.cpp` and `MacroHandler.h`

## Data Flow

1. **Input Processing**
   ```
   Button Press → KeyHandler → ConfigManager → HIDHandler → USB Output
   ```

2. **Configuration Updates**
   ```
   JSON Config → ConfigManager → Layer Management → Component Updates
   ```

3. **Macro Execution**
   ```
   Macro Trigger → MacroHandler → KeyHandler → HIDHandler → USB Output
   ```

## Key Features

### Layer Management
- Dynamic layer switching
- Layer-specific configurations
- Visual layer indicators

### HID Implementation
- Full keyboard emulation
- Multimedia controls
- Custom HID reports

### Configuration System
- JSON-based configuration
- Runtime configuration updates
- Configuration validation

### LED Feedback
- RGB status indicators
- Layer change animations
- Button state feedback

## Development Guidelines

### Adding New Features
1. Create new handler class if needed
2. Update configuration system
3. Add necessary UI elements
4. Document changes

### Code Style
- Follow C++ best practices
- Use clear naming conventions
- Add comprehensive comments
- Include error handling

### Testing
- Unit test new components
- Integration testing
- Hardware testing
- Performance testing

## Build System

### PlatformIO Configuration
- ESP32 platform
- Custom partition scheme
- Required libraries
- Build flags

### Deployment
- OTA updates
- USB flashing
- Configuration backup

## Troubleshooting

### Common Issues
1. **Configuration Loading**
   - Check JSON syntax
   - Verify file permissions
   - Validate configuration format

2. **HID Communication**
   - Check USB connection
   - Verify HID report format
   - Test key mapping

3. **Layer Switching**
   - Verify layer configuration
   - Check layer cycling button
   - Test layer indicators

### Debug Tools
- Serial monitoring
- LED status codes
- Display diagnostics
- Configuration validation 