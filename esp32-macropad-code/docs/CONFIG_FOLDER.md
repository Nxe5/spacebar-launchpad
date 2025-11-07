# Configuration Folder Documentation

## Overview

The `data/config/` directory contains all configuration files for the Modular Macropad. These files define the behavior, appearance, and functionality of the macropad. The configuration system is JSON-based and can be modified through the web interface or directly by editing the files.

## Configuration Files

### 1. `actions.json`
The main configuration file that defines button and encoder actions.

```json
{
  "actions": {
    "layer-name": "default-actions-layer",
    "active": true,
    "layer-config": {
      "button-1": {
        "type": "cycle-layer"
      },
      "button-2": {
        "type": "hid",
        "buttonPress": ["0x00", "0x00", "0x04", "0x00", "0x00", "0x00", "0x00", "0x00"]
      }
    }
  },
  "layers": {
    "custom-layer": {
      "active": true,
      "layer-config": {
        // Layer-specific configurations
      }
    }
  }
}
```

### 2. `components.json`
Defines the physical layout and properties of buttons and encoders.

```json
{
  "buttons": {
    "button-1": {
      "pin": 32,
      "type": "momentary",
      "debounce": 5
    }
  },
  "encoders": {
    "encoder-1": {
      "pin-a": 33,
      "pin-b": 34,
      "pin-button": 35,
      "resolution": 4
    }
  }
}
```

### 3. `display.json`
Configures the OLED display settings and layouts.

```json
{
  "settings": {
    "brightness": 128,
    "contrast": 128,
    "orientation": "normal"
  },
  "layouts": {
    "default": {
      "elements": [
        {
          "type": "layer-indicator",
          "position": {"x": 0, "y": 0}
        },
        {
          "type": "button-status",
          "position": {"x": 0, "y": 16}
        }
      ]
    }
  }
}
```

### 4. `leds.json`
Defines LED behavior and animations.

```json
{
  "settings": {
    "brightness": 128,
    "animation-speed": 1000
  },
  "patterns": {
    "layer-change": {
      "type": "fade",
      "colors": ["#FF0000", "#00FF00", "#0000FF"],
      "duration": 500
    }
  }
}
```

### 5. `reports.json`
Defines HID report descriptors and mappings.

```json
{
  "keyboard": {
    "descriptor": [...],
    "report-size": 8
  },
  "consumer": {
    "descriptor": [...],
    "report-size": 4
  }
}
```

### 6. `info.json`
Contains device information and metadata.

```json
{
  "device": {
    "name": "Modular Macropad",
    "version": "1.0.0",
    "serial": "MMP-001"
  },
  "firmware": {
    "version": "1.0.0",
    "build-date": "2024-03-31"
  }
}
```

### Default Configurations

The `defaults/` directory contains default configuration files that serve as templates and fallback configurations. These files are used when:
1. Creating a new configuration
2. Resetting to default settings
3. Recovering from corrupted configurations

#### Default Files
- `actions.json` - Default button and layer configurations
- `components.json` - Default hardware pin assignments
- `display.json` - Default display settings
- `leds.json` - Default LED patterns and settings
- `reports.json` - Default HID report configurations
- `info.json` - Default device information

To reset to default configurations:
1. Backup your current configurations
2. Copy the desired default file from `defaults/` to the main config directory
3. Restart the device or reload configurations

Example:
```bash
# Reset to default actions configuration
cp data/config/defaults/actions.json data/config/actions.json
```

## Making Changes

### 1. Button Configuration
To change a button's action:
1. Open `actions.json`
2. Locate the button in the layer configuration
3. Modify the `type` and `buttonPress` values
4. Save the file

Example:
```json
"button-2": {
  "type": "hid",
  "buttonPress": ["0x00", "0x00", "0x04", "0x00", "0x00", "0x00", "0x00", "0x00"]
}
```

### 2. Layer Management
To add a new layer:
1. Open `actions.json`
2. Add a new entry to the `layers` object
3. Define the layer configuration
4. Set up a button to cycle to this layer

Example:
```json
"layers": {
  "gaming-layer": {
    "active": true,
    "layer-config": {
      "button-1": {
        "type": "cycle-layer"
      },
      "button-2": {
        "type": "hid",
        "buttonPress": ["0x00", "0x00", "0x1A", "0x00", "0x00", "0x00", "0x00", "0x00"]
      }
    }
  }
}
```

### 3. LED Configuration
To modify LED behavior:
1. Open `leds.json`
2. Adjust brightness or animation settings
3. Modify or add new patterns
4. Save the file

Example:
```json
"patterns": {
  "button-press": {
    "type": "pulse",
    "color": "#FF0000",
    "duration": 200
  }
}
```

### 4. Display Layout
To change the display layout:
1. Open `display.json`
2. Modify the layout elements
3. Adjust positions and content
4. Save the file

Example:
```json
"layouts": {
  "custom": {
    "elements": [
      {
        "type": "text",
        "content": "Custom Text",
        "position": {"x": 0, "y": 0}
      }
    ]
  }
}
```

## Best Practices

### 1. Configuration Management
- Always backup configurations before making changes
- Use version control for configuration files
- Test changes in a development environment first
- Keep configurations organized and well-documented

### 2. File Organization
- Keep related settings in the same file
- Use consistent naming conventions
- Comment complex configurations
- Maintain a clear structure

### 3. Performance Considerations
- Minimize the number of active layers
- Optimize LED animations
- Keep display updates simple
- Use efficient HID reports

## Troubleshooting

### 1. Configuration Issues
- Validate JSON syntax before saving
- Check file permissions
- Verify file locations
- Test configurations incrementally

### 2. Common Problems
- Button not responding: Check pin assignments
- LED not working: Verify pattern configuration
- Display issues: Check layout settings
- Layer problems: Verify layer cycling setup

### 3. Recovery
- Keep backup configurations
- Use default settings as fallback
- Document all custom changes
- Test configurations regularly

## Advanced Configuration

### 1. Custom HID Reports
- Modify `reports.json` for custom HID behavior
- Add new report descriptors
- Update report sizes
- Test new configurations

### 2. Complex Animations
- Create multi-step LED patterns
- Combine different animation types
- Use conditional animations
- Optimize for performance

### 3. Display Customization
- Create custom layouts
- Add dynamic content
- Implement status indicators
- Optimize for readability 