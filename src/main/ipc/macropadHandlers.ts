/**
 * IPC Handlers for Macropad Device Communication
 * Exposes macropad functionality to the renderer process
 * Supports both WiFi (legacy) and Serial (new) communication
 */

import { ipcMain } from 'electron';
import { WiFiDiscovery } from '../services/WiFiDiscovery';
import { SerialDiscovery } from '../services/SerialDiscovery';
import { SerialCommunication } from '../services/SerialCommunication';
import { MacropadAPI } from '../api/MacropadAPI';
import type { MacropadDevice, Macro, SystemStatus } from '../../shared/types/macropad';

// Store active connections
const activeWiFiConnections = new Map<string, MacropadAPI>();
const activeSerialConnections = new Map<string, SerialCommunication>();
const deviceInfoCache = new Map<string, { isUsbCdc: boolean; assignedDeviceId?: string }>();
// Store port assignments: deviceId -> portPath
const portAssignments = new Map<string, string>();

/**
 * Get or create WiFi API client for a device
 */
function getWiFiAPI(deviceIP: string): MacropadAPI {
  if (!activeWiFiConnections.has(deviceIP)) {
    activeWiFiConnections.set(deviceIP, new MacropadAPI(deviceIP));
  }
  return activeWiFiConnections.get(deviceIP)!;
}

/**
 * Get or create Serial communication client for a device
 */
function getSerialComm(serialPort: string): SerialCommunication {
  // Check if we have cached info about this device
  const deviceInfo = deviceInfoCache.get(serialPort);
  const isUsbCdc = deviceInfo?.isUsbCdc || false;
  
  if (!activeSerialConnections.has(serialPort)) {
    activeSerialConnections.set(serialPort, new SerialCommunication(serialPort, 115200, isUsbCdc));
  } else {
    // Update existing connection if USB CDC status changed
    const existing = activeSerialConnections.get(serialPort)!;
    if ((existing as any).isUsbCdc !== isUsbCdc) {
      // Recreate connection with correct USB CDC flag
      existing.disconnect();
      activeSerialConnections.set(serialPort, new SerialCommunication(serialPort, 115200, isUsbCdc));
    }
  }
  return activeSerialConnections.get(serialPort)!;
}

/**
 * Get device identifier (IP for WiFi, serialPort for Serial)
 */
function getDeviceId(device: MacropadDevice | string): string {
  if (typeof device === 'string') {
    return device;
  }
  return device.serialPort || device.ip || device.id;
}

/**
 * Check if device uses serial communication
 */
function isSerialDevice(device: MacropadDevice | string): boolean {
  if (typeof device === 'string') {
    return false; // Can't determine from string alone
  }
  return !!device.serialPort || device.capabilities?.serial === true;
}

/**
 * Setup all macropad IPC handlers
 */
export function setupMacropadHandlers() {
  // Device Discovery
  ipcMain.handle('macropad:discover', async () => {
    try {
      // Scan both WiFi and Serial devices
      const [wifiDevices, serialDevices] = await Promise.all([
        WiFiDiscovery.scanForMacropads().catch(() => []),
        SerialDiscovery.scanForDevices().catch(() => []),
      ]);
      
      // Cache device info for USB CDC detection
      serialDevices.forEach((device) => {
        if (device.serialPort) {
          deviceInfoCache.set(device.serialPort, {
            isUsbCdc: device.capabilities?.usbCdc || false,
          });
        }
      });
      
      const devices = [...wifiDevices, ...serialDevices];
      return { success: true, devices };
    } catch (error) {
      console.error('Device discovery error:', error);
      return { success: false, devices: [], error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // List all available serial ports (for manual assignment)
  ipcMain.handle('macropad:listSerialPorts', async () => {
    try {
      console.log('[MacropadHandlers] Listing serial ports...');
      const { SerialPort } = await import('serialport');
      const ports = await SerialPort.list();
      console.log(`[MacropadHandlers] Found ${ports.length} serial ports:`, ports.map(p => p.path));
      
      const portList = ports.map(port => ({
        path: port.path,
        manufacturer: port.manufacturer || 'Unknown',
        vendorId: port.vendorId,
        productId: port.productId,
        pnpId: port.pnpId,
      }));
      
      console.log(`[MacropadHandlers] Returning ${portList.length} ports to renderer`);
      return { 
        success: true, 
        ports: portList
      };
    } catch (error) {
      console.error('[MacropadHandlers] Error listing serial ports:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      console.error('[MacropadHandlers] Error details:', errorMessage);
      return { success: false, ports: [], error: errorMessage };
    }
  });

  // Manually assign a serial port to a device type
  ipcMain.handle('macropad:assignSerialPort', async (_, deviceId: string, portPath: string) => {
    try {
      console.log(`[MacropadHandlers] Assigning port ${portPath} to device ${deviceId}`);
      
      // Try to identify the device on this port
      const device = await SerialDiscovery.identifyDevice(portPath, 'unknown');
      
      if (device) {
        // Update device ID to match the requested device type (case-insensitive)
        // The device might have "MP-01" but we want "mp-01" for consistency
        const normalizedDeviceId = deviceId.toLowerCase();
        device.id = normalizedDeviceId;
        // Cache the port assignment
        deviceInfoCache.set(portPath, {
          isUsbCdc: device.capabilities?.usbCdc || false,
          assignedDeviceId: normalizedDeviceId,
        });
        portAssignments.set(normalizedDeviceId, portPath);
        return { success: true, device };
      } else {
        // Even if IDENTIFY fails, create a fallback device
        const { SerialPort } = await import('serialport');
        const ports = await SerialPort.list();
        const portInfo = ports.find(p => p.path === portPath);
        
        if (portInfo) {
          const fallbackDevice = SerialDiscovery.createFallbackDevice(portPath, 'unknown', portInfo);
          if (fallbackDevice) {
            // Use normalized device ID
            const normalizedDeviceId = deviceId.toLowerCase();
            fallbackDevice.id = normalizedDeviceId;
            // Cache the port assignment
            portAssignments.set(normalizedDeviceId, portPath);
            deviceInfoCache.set(portPath, {
              isUsbCdc: fallbackDevice.capabilities?.usbCdc || false,
              assignedDeviceId: normalizedDeviceId,
            });
            return { success: true, device: fallbackDevice };
          }
        }
        
        return { success: false, error: 'Failed to identify device on port' };
      }
    } catch (error) {
      console.error('Error assigning serial port:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:testDevice', async (_, ip: string) => {
    try {
      const device = await WiFiDiscovery.testDevice(ip);
      return { success: true, device };
    } catch (error) {
      return { success: false, device: null, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:getStatus', async (_, ip: string) => {
    try {
      const status = await WiFiDiscovery.getDeviceStatus(ip);
      return { success: true, ...status };
    } catch (error) {
      return { success: false, online: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Configuration Management
  ipcMain.handle('macropad:getConfig', async (_, deviceId: string, configType: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        // Use serial communication
        const serialComm = getSerialComm(portPath);
        await serialComm.connect();
        const filename = `${configType}.json`;
        const data = await serialComm.readConfig(filename);
        return { success: true, data };
      } else {
        // Assume WiFi
        const api = getWiFiAPI(deviceId);
        
        switch (configType) {
          case 'info':
            return { success: true, data: await api.getInfo() };
          case 'components':
            return { success: true, data: await api.getComponents() };
          case 'actions':
            return { success: true, data: await api.getActions() };
          case 'leds':
            return { success: true, data: await api.getLeds() };
          case 'reports':
            return { success: true, data: await api.getReports() };
          default:
            return { success: false, error: `Unknown config type: ${configType}` };
        }
      }
    } catch (error) {
      console.error(`Error getting config ${configType}:`, error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:updateConfig', async (_, deviceId: string, configType: string, data: any) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        // Use serial communication
        const serialComm = getSerialComm(portPath);
        await serialComm.connect();
        const filename = `${configType}.json`;
        const success = await serialComm.writeConfig(filename, data);
        return { success, error: success ? undefined : 'Update failed' };
      } else {
        // Assume WiFi
        const api = getWiFiAPI(deviceId);
        
        let success = false;
        switch (configType) {
          case 'actions':
            success = await api.updateActions(data);
            break;
          case 'leds':
            success = await api.updateLeds(data);
            break;
          default:
            return { success: false, error: `Update not supported for config type: ${configType}` };
        }

        return { success, error: success ? undefined : 'Update failed' };
      }
    } catch (error) {
      console.error(`Error updating config ${configType}:`, error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Macro Management
  ipcMain.handle('macropad:getMacros', async (_, deviceId: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        // Use serial communication - macros are stored in /macros/ directory
        // For now, return empty array as macro file listing via serial is not yet implemented
        // TODO: Implement macro listing via serial (may require LIST_MACROS command or directory listing)
        console.log('[MacropadHandlers] Macro listing via serial not yet implemented');
        return { success: true, macros: [] };
      } else {
        // Assume WiFi
        const api = getWiFiAPI(deviceId);
        const macros = await api.getAllMacros();
        return { success: true, macros };
      }
    } catch (error) {
      console.error('Error getting macros:', error);
      return { success: false, macros: [], error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:getMacro', async (_, deviceId: string, macroId: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        // Use serial communication - read macro file from /macros/ directory
        // Note: The firmware's READ_CONFIG only allows /config/ directory
        // Macros are in /macros/ directory, so we need firmware support for this
        // For now, return error indicating firmware needs LIST_MACROS or GET_MACRO command
        console.log('[MacropadHandlers] Macro reading via serial requires firmware support');
        return { success: false, macro: null, error: 'Macro reading via serial requires firmware support. Macros are in /macros/ directory, but READ_CONFIG only allows /config/ directory.' };
      } else {
        // Assume WiFi
        const api = getWiFiAPI(deviceId);
        const macro = await api.getMacro(macroId);
        return { success: true, macro };
      }
    } catch (error) {
      console.error('Error getting macro:', error);
      return { success: false, macro: null, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:saveMacro', async (_, deviceId: string, macro: Macro) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        // Use serial communication - write macro file to /macros/ directory
        // Note: The firmware's WRITE_CONFIG only allows /config/ directory
        // Macros are in /macros/ directory, so we need firmware support for this
        console.log('[MacropadHandlers] Macro saving via serial requires firmware support');
        return { success: false, error: 'Macro saving via serial requires firmware support. Macros are in /macros/ directory, but WRITE_CONFIG only allows /config/ directory.' };
      } else {
        // Assume WiFi
        const api = getWiFiAPI(deviceId);
        const success = await api.saveMacro(macro);
        return { success, error: success ? undefined : 'Failed to save macro' };
      }
    } catch (error) {
      console.error('Error saving macro:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:deleteMacro', async (_, deviceId: string, macroId: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        // Serial communication - delete macro file
        // TODO: Implement macro deletion via serial (may require DELETE_FILE command)
        console.log('[MacropadHandlers] Macro deletion via serial not yet implemented');
        return { success: false, error: 'Macro deletion via serial not yet implemented' };
      } else {
        // Assume WiFi
        const api = getWiFiAPI(deviceId);
        const success = await api.deleteMacro(macroId);
        return { success, error: success ? undefined : 'Failed to delete macro' };
      }
    } catch (error) {
      console.error('Error deleting macro:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // System Operations
  ipcMain.handle('macropad:getSystemStatus', async (_, deviceId: string) => {
    try {
      const api = getWiFiAPI(deviceId);
      const status = await api.getStatus();
      return { success: true, status };
    } catch (error) {
      console.error('Error getting system status:', error);
      return { success: false, status: null, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:restoreConfig', async (_, deviceId: string, configType: string) => {
    try {
      const api = getWiFiAPI(deviceId);
      const success = await api.restoreConfig(configType as any);
      return { success, error: success ? undefined : 'Failed to restore config' };
    } catch (error) {
      console.error('Error restoring config:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:reboot', async (_, deviceId: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        const serialComm = getSerialComm(portPath);
        await serialComm.connect();
        const success = await serialComm.reboot();
        return { success, error: success ? undefined : 'Failed to reboot device' };
      } else {
        // Assume WiFi
        const api = getWiFiAPI(deviceId);
        const success = await api.reboot();
        return { success, error: success ? undefined : 'Failed to reboot device' };
      }
    } catch (error) {
      console.error('Error rebooting device:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Serial-specific commands
  ipcMain.handle('macropad:reset', async (_, deviceId: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        const serialComm = getSerialComm(portPath);
        await serialComm.connect();
        const success = await serialComm.reset();
        return { success, error: success ? undefined : 'Failed to reset device' };
      } else {
        return { success: false, error: 'Reset only available for serial devices' };
      }
    } catch (error) {
      console.error('Error resetting device:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:enterBootMode', async (_, deviceId: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        const serialComm = getSerialComm(portPath);
        await serialComm.connect();
        const success = await serialComm.enterBootMode();
        return { success, error: success ? undefined : 'Failed to enter boot mode' };
      } else {
        return { success: false, error: 'Boot mode only available for serial devices' };
      }
    } catch (error) {
      console.error('Error entering boot mode:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Connection Management
  ipcMain.handle('macropad:testConnection', async (_, deviceId: string) => {
    try {
      // Check if it's a serial port path
      if (deviceId.includes('/') || deviceId.includes('\\')) {
        const connected = await SerialDiscovery.pingDevice(deviceId);
        return { success: true, connected };
      } else {
        // Assume WiFi
        const api = getWiFiAPI(deviceId);
        const connected = await api.testConnection();
        return { success: true, connected };
      }
    } catch (error) {
      return { success: false, connected: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Serial command sending
  ipcMain.handle('macropad:sendSerialCommand', async (_, deviceId: string, command: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        const serialComm = getSerialComm(portPath);
        await serialComm.connect();
        const response = await serialComm.sendRawCommand(command);
        return { success: true, response };
      } else {
        return { success: false, error: 'Commands only available for serial devices' };
      }
    } catch (error) {
      console.error('Error sending serial command:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Set baud rate
  ipcMain.handle('macropad:setBaudRate', async (_, deviceId: string, baudRate: number) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        // Get existing connection or create new one
        let serialComm = activeSerialConnections.get(portPath);
        if (!serialComm) {
          const deviceInfo = deviceInfoCache.get(portPath);
          const isUsbCdc = deviceInfo?.isUsbCdc || false;
          serialComm = new SerialCommunication(portPath, baudRate, isUsbCdc);
          activeSerialConnections.set(portPath, serialComm);
        } else {
          const success = await serialComm.setBaudRate(baudRate);
          if (!success) {
            return { success: false, error: 'Failed to change baud rate' };
          }
        }
        return { success: true };
      } else {
        return { success: false, error: 'Baud rate change only available for serial devices' };
      }
    } catch (error) {
      console.error('Error setting baud rate:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Logs (Serial only)
  ipcMain.handle('macropad:startLogs', async (event, deviceId: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        const serialComm = getSerialComm(portPath);
        await serialComm.connect();
        
        // Set up log streaming
        serialComm.startLogStreaming();
        
        // Listen for log events and forward to renderer
        serialComm.on('log', (logLine: string) => {
          event.sender.send('macropad:log', logLine);
        });
        
        return { success: true };
      } else {
        return { success: false, error: 'Logs only available for serial devices' };
      }
    } catch (error) {
      console.error('Error starting logs:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:stopLogs', async (_, deviceId: string) => {
    try {
      // Check if there's a port assignment for this device
      const assignedPort = portAssignments.get(deviceId);
      const portPath = assignedPort || (deviceId.includes('/') || deviceId.includes('\\') ? deviceId : null);
      
      if (portPath) {
        const serialComm = activeSerialConnections.get(portPath);
        if (serialComm) {
          serialComm.stopLogStreaming();
          serialComm.removeAllListeners('log');
          return { success: true };
        }
      }
      return { success: false, error: 'Logs not active' };
    } catch (error) {
      console.error('Error stopping logs:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Cleanup on app quit
  ipcMain.on('macropad:disconnect', (_, deviceId: string) => {
    if (deviceId.includes('/') || deviceId.includes('\\')) {
      const serialComm = activeSerialConnections.get(deviceId);
      if (serialComm) {
        serialComm.disconnect();
        activeSerialConnections.delete(deviceId);
      }
    } else {
      activeWiFiConnections.delete(deviceId);
    }
  });
}
