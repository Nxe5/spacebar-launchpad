# Modular Macropad

A customizable, modular macropad system with a web-based configuration interface and ESP32-based firmware.

## Project Overview

The Modular Macropad project consists of three main components:

1. **Hardware Firmware** (`Modular_Macropad_Firmware/`)
   - ESP32-based firmware for the macropad
   - Supports multiple key configurations and layers
   - Handles HID commands and key mapping
   - Configurable via JSON files

2. **Web Frontend** (`Modular_Macropad_Front_End_v2/`)
   - User interface for configuring the macropad
   - Real-time configuration updates
   - Macro creation and management
   - Component mapping interface

3. **Build System**
   - Automated firmware building and uploading
   - Configuration management
   - Development tools

## Getting Started

### Prerequisites

- ESP32 development board
- Arduino IDE or PlatformIO
- Node.js and npm (for frontend development)
- USB connection to your computer

### Installation

1. **Firmware Setup**
   ```bash
   cd Modular_Macropad_Firmware
   # Follow platform-specific setup instructions in the firmware directory
   ```

2. **Frontend Setup**
   ```bash
   cd Modular_Macropad_Front_End_v2
   npm install
   npm run dev
   ```

3. **Build and Upload**
   ```bash
   ./build_and_upload_firmware.sh
   ```

## Project Structure

### Firmware (`Modular_Macropad_Firmware/`)
- `data/config/` - Configuration files for key mappings and actions
- `src/` - Source code for the firmware
- `platformio.ini` - PlatformIO configuration

### Frontend (`Modular_Macropad_Front_End_v2/`)
- Web-based configuration interface
- Real-time updates
- Macro management system

## Configuration

The macropad is configured through JSON files in the `data/config/` directory:

- `actions.json` - Defines key mappings and actions
- Additional configuration files for different layers and modes

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

### Development Guidelines

- Follow the existing code style and formatting
- Add comments for complex logic
- Update documentation when adding new features
- Test changes thoroughly before submitting

## License

[Add License Information]

## Acknowledgments

- ESP32 Arduino Core
- PlatformIO
- [Other dependencies and credits] 