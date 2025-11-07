# Configuration System Documentation

## Overview

The Modular Macropad uses a JSON-based configuration system that defines how buttons and encoders behave. The configuration is stored in the `data/config/` directory and can be modified through the web interface or directly.

## Configuration Structure

### Main Configuration File (`actions.json`)

The main configuration file contains two primary sections:
1. `actions` - Default layer configuration
2. `layers` - Additional layer configurations

### Layer Configuration

Each layer has the following structure:
```json
{
  "layer-name": "string",
  "active": boolean,
  "layer-config": {
    "button-X": {
      // Button configuration
    },
    "encoder-X": {
      // Encoder configuration
    }
  }
}
```

### Button Types

1. **HID Commands**
   ```json
   {
     "type": "hid",
     "buttonPress": ["0x00", "0x00", "0x04", "0x00", "0x00", "0x00", "0x00", "0x00"]
   }
   ```
   - Used for keyboard keys and combinations
   - 8-byte array format
   - Byte 3 contains the key code
   - Other bytes used for modifiers

2. **Layer Cycling**
   ```json
   {
     "type": "cycle-layer"
   }
   ```
   - Switches between available layers
   - Typically assigned to button-1

3. **Multimedia Controls**
   ```json
   {
     "type": "multimedia",
     "clockwise": ["0x00", "0x00", "0xE9", "0x00"],
     "counterclockwise": ["0x00", "0x00", "0xEA", "0x00"],
     "buttonPress": ["0x00", "0x00", "0xEA", "0x00"]
   }
   ```
   - Used for encoders
   - Supports rotation and button press
   - Common multimedia controls (volume, playback)

## HID Command Reference

### Common Key Codes
- 0x04: 'a'
- 0x05: 'b'
- 0x06: 'c'
- 0x07: 'd'
- 0x08: 'e'
- 0x09: 'f'
- 0x0A: 'g'
- 0x0D: 'j'
- 0x0E: 'k'
- 0x0F: 'l'
- 0x10: 'm'
- 0x11: 'n'
- 0x12: 'o'
- 0x13: 'p'
- 0x14: 'q'
- 0x15: 'r'
- 0x16: 's'
- 0x17: 't'
- 0x18: 'u'
- 0x19: 'v'
- 0x1A: 'w'
- 0x1B: 'x'
- 0x1C: 'y'
- 0x1D: 'z'

### Multimedia Controls
- 0xE9: Volume Up
- 0xEA: Volume Down
- 0xCD: Play/Pause
- 0xB5: Next Track
- 0xB6: Previous Track

## Best Practices

1. **Layer Organization**
   - Keep related functions in the same layer
   - Use consistent button mappings across layers
   - Limit the number of layers to prevent confusion

2. **Button Mapping**
   - Place frequently used functions on easily accessible buttons
   - Use consistent patterns for similar functions
   - Consider ergonomics when mapping buttons

3. **Configuration Management**
   - Back up your configurations regularly
   - Use descriptive names for layers
   - Document complex key combinations

## Troubleshooting

1. **Button Not Working**
   - Check if the layer is active
   - Verify the HID command format
   - Ensure the button is properly configured

2. **Layer Switching Issues**
   - Verify the cycle-layer button is properly configured
   - Check if all layers are properly defined
   - Ensure layer names are unique

3. **Configuration Loading**
   - Validate JSON syntax
   - Check file permissions
   - Verify file location in the correct directory 