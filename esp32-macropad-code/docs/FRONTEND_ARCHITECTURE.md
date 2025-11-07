# Frontend Architecture Documentation

## Overview

The Modular Macropad frontend is built using SvelteKit and TypeScript, providing a modern, responsive interface for configuring the macropad. The frontend communicates with the firmware through a REST API and WebSocket connection for real-time updates.

## Technology Stack

- **Framework**: SvelteKit
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Build Tool**: Vite
- **Package Manager**: npm

## Project Structure

```
Modular_Macropad_Front_End_v2/
├── src/                    # Source code
│   ├── lib/               # Shared components and utilities
│   ├── routes/            # SvelteKit routes
│   └── app.html           # Base HTML template
├── static/                # Static assets
├── mock-data/            # Development mock data
└── docs/                 # Documentation
```

## Core Components

### 1. Configuration Interface
- Layer management
- Button mapping
- Encoder configuration
- Macro creation and editing

### 2. Real-time Updates
- WebSocket connection for live feedback
- Status monitoring
- Configuration synchronization

### 3. API Integration
- REST endpoints for configuration
- Firmware update management
- Device status monitoring

## Key Features

### Configuration Management
- JSON-based configuration editing
- Visual button mapping
- Layer management
- Macro creation and editing

### Real-time Feedback
- Live button state display
- Layer change indicators
- Status monitoring
- Error reporting

### Device Management
- Firmware updates
- Configuration backup/restore
- Device settings
- Network configuration

## Development Guidelines

### Code Organization
- Component-based architecture
- Type-safe development
- Modular design
- Clean code principles

### Styling
- Tailwind CSS utilities
- Responsive design
- Dark/light mode support
- Consistent theming

### Testing
- Component testing
- Integration testing
- End-to-end testing
- Performance testing

## Build and Deployment

### Development
```bash
npm install
npm run dev
```

### Production Build
```bash
npm run build
```

### Deployment
- Static file hosting
- API endpoint configuration
- WebSocket setup
- SSL/TLS configuration

## API Documentation

### REST Endpoints

1. **Configuration**
   ```
   GET /api/config          # Get current configuration
   POST /api/config         # Update configuration
   GET /api/config/backup   # Download configuration backup
   POST /api/config/restore # Restore configuration
   ```

2. **Device Management**
   ```
   GET /api/device/status   # Get device status
   POST /api/device/update  # Update firmware
   GET /api/device/info     # Get device information
   ```

3. **Network**
   ```
   GET /api/network/config  # Get network configuration
   POST /api/network/config # Update network settings
   ```

### WebSocket Events

1. **Device Events**
   ```typescript
   interface DeviceEvent {
     type: 'button' | 'encoder' | 'layer';
     data: {
       id: string;
       state: any;
     };
   }
   ```

2. **Status Updates**
   ```typescript
   interface StatusUpdate {
     type: 'status' | 'error' | 'warning';
     message: string;
     timestamp: number;
   }
   ```

## Best Practices

### Code Style
- Follow TypeScript best practices
- Use ESLint and Prettier
- Write meaningful comments
- Maintain type safety

### Performance
- Optimize bundle size
- Implement lazy loading
- Use efficient state management
- Cache API responses

### Security
- Validate all inputs
- Sanitize configuration data
- Implement proper authentication
- Use secure WebSocket connections

## Troubleshooting

### Common Issues
1. **Connection Problems**
   - Check network configuration
   - Verify WebSocket connection
   - Test API endpoints
   - Check device status

2. **Configuration Issues**
   - Validate JSON format
   - Check file permissions
   - Verify data structure
   - Test configuration upload

3. **UI Problems**
   - Clear browser cache
   - Check console errors
   - Verify component props
   - Test responsive design

### Debug Tools
- Browser developer tools
- Network monitoring
- WebSocket debugging
- Console logging 