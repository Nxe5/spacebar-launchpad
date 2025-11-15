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
import type { MacropadDevice, Macro } from '../../shared/types/macropad';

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
    console.log(`[MacropadHandlers] Creating new SerialCommunication for ${serialPort}`);
    activeSerialConnections.set(serialPort, new SerialCommunication(serialPort, 115200, isUsbCdc));
  } else {
    // Reuse existing connection
    const existing = activeSerialConnections.get(serialPort)!;
    console.log(`[MacropadHandlers] Reusing existing SerialCommunication for ${serialPort}`);
    
    // Update existing connection if USB CDC status changed
    if ((existing as any).isUsbCdc !== isUsbCdc) {
      console.log(`[MacropadHandlers] USB CDC status changed, recreating connection`);
      // Recreate connection with correct USB CDC flag
      existing.disconnect();
      activeSerialConnections.set(serialPort, new SerialCommunication(serialPort, 115200, isUsbCdc));
    }
  }
  return activeSerialConnections.get(serialPort)!;
}

/**
 * Get device identifier (IP for WiFi, serialPort for Serial)
 * @ts-ignore - Reserved for future use
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function _getDeviceId(device: MacropadDevice | string): string {
  if (typeof device === 'string') {
    return device;
  }
  return device.serialPort || device.ip || device.id;
}

/**
 * Check if device uses serial communication
 * @ts-ignore - Reserved for future use
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function _isSerialDevice(device: MacropadDevice | string): boolean {
  if (typeof device === 'string') {
    return false; // Can't determine from string alone
  }
  return !!device.serialPort || device.capabilities?.serial === true;
}

/**
 * Get serial port path for a device ID
 * Checks portAssignments first, then falls back to checking if deviceId is a path
 */
function getSerialPortPath(deviceId: string): string | null {
  // Check port assignments first
  const assignedPort = portAssignments.get(deviceId.toLowerCase());
  if (assignedPort) {
    return assignedPort;
  }
  
  // Check if deviceId is already a port path
  if (deviceId.includes('/') || deviceId.includes('\\')) {
    return deviceId;
  }
  
  return null;
}

/**
 * Normalize report arrays: convert hex strings to integers for more reliable transmission
 * The firmware accepts both formats, but integers are more reliable
 */
function normalizeReportArray(report: any[]): number[] {
  if (!Array.isArray(report)) return report;
  return report.map(item => {
    if (typeof item === 'string' && item.startsWith('0x')) {
      return parseInt(item, 16);
    } else if (typeof item === 'string') {
      // Try to parse as hex without 0x prefix
      const parsed = parseInt(item, 16);
      return isNaN(parsed) ? item : parsed;
    }
    return item;
  });
}

/**
 * Normalize action data: convert hex string reports to integer arrays
 */
function normalizeActionData(data: any): any {
  if (!data || typeof data !== 'object') return data;
  
  if (Array.isArray(data)) {
    return data.map(item => normalizeActionData(item));
  }
  
  const normalized: any = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === 'report' && Array.isArray(value)) {
      normalized[key] = normalizeReportArray(value);
    } else if (key === 'clockwise' || key === 'counterclockwise' || key === 'buttonPress') {
      // Recursively normalize nested encoder actions
      normalized[key] = normalizeActionData(value);
    } else {
      normalized[key] = value;
    }
  }
  return normalized;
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
      
      // Auto-assign ports for discovered serial devices
      // This allows discovered devices to work immediately without manual assignment
      serialDevices.forEach((device) => {
        if (device.serialPort && device.id) {
          const normalizedDeviceId = device.id.toLowerCase();
          
          // Cache device info for USB CDC detection
          deviceInfoCache.set(device.serialPort, {
            isUsbCdc: device.capabilities?.usbCdc || false,
            assignedDeviceId: normalizedDeviceId,
          });
          
          // Auto-assign port to device ID
          portAssignments.set(normalizedDeviceId, device.serialPort);
          console.log(`[MacropadHandlers] Auto-assigned port ${device.serialPort} to device ${normalizedDeviceId}`);
        }
      });
      
      const devices = [...wifiDevices, ...serialDevices];
      return { success: true, devices };
    } catch (error) {
      console.error('Device discovery error:', error);
      return { success: false, devices: [], error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Cancel Device Discovery
  ipcMain.handle('macropad:cancelDiscovery', async () => {
    try {
      SerialDiscovery.cancelDiscovery();
      return { success: true };
    } catch (error) {
      console.error('Error cancelling discovery:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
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
      if (!deviceId) {
        console.error('[MacropadHandlers] getConfig called without deviceId');
        return { success: false, error: 'Not connected' };
      }
      
      // Try to get port path from assignments first
      let portPath = getSerialPortPath(deviceId);
      
      // If no port found in assignments, check if deviceId might be a device object ID
      // and we need to look it up from the device store or use the deviceId directly if it's a path
      if (!portPath) {
        // Check if deviceId looks like a port path (contains / or \)
        if (deviceId.includes('/') || deviceId.includes('\\')) {
          portPath = deviceId;
          console.log(`[MacropadHandlers] Using deviceId as port path: ${portPath}`);
        } else {
          // Try to find the device in recent discoveries or check if we can use deviceId as-is
          // For now, if it's not in portAssignments and not a path, assume WiFi
          console.log(`[MacropadHandlers] No port assignment found for ${deviceId}, will try WiFi or return error`);
        }
      }
      
      console.log(`[MacropadHandlers] getConfig for ${configType}, deviceId: ${deviceId}, portPath: ${portPath || 'none (WiFi)'}`);
      
      // Prefer serial communication when available (new protocol is more reliable)
      if (portPath) {
        // Use serial communication with proper JSON protocol commands
        try {
          const serialComm = getSerialComm(portPath);
          await serialComm.connect();
          
          // Map configType to the correct JSON protocol command
          const commandMap: Record<string, string> = {
            'actions': 'actions:get',
            'components': 'components:get',
            'info': 'info:get',
            'leds': 'leds:get',
            'reports': 'reports:get',
            'display': 'display:get',
          };
          
          const command = commandMap[configType];
          if (!command) {
            throw new Error(`Unknown config type: ${configType}`);
          }
          
          console.log(`[MacropadHandlers] 📤 Sending ${command} command (JSON protocol)`);
          const response = await (serialComm as any).sendJsonCommand({ command });
          
          console.log(`[MacropadHandlers] 📥 Received ${command} response:`);
          console.log(`[MacropadHandlers]    Status: ${response.status}`);
          
          if (response.status === 'ok') {
            // Response format: { "id": X, "status": "ok", "data": { "actions": {...} } }
            // The data field contains the config object with the configType as key
            let configData;
            if (response.data) {
              // Check if data has the configType as a key (e.g., data.actions, data.components)
              configData = response.data[configType] || response.data;
            } else {
              // Some commands might return data directly in response
              configData = response[configType] || response;
            }
            
            console.log(`[MacropadHandlers] ✅ Successfully retrieved ${configType} config`);
            return { success: true, data: configData };
          } else if (response.status === 'error') {
            const errorMsg = response.error?.message || response.error?.code || 'Failed to get config';
            throw new Error(errorMsg);
          } else {
            throw new Error('Unexpected response format');
          }
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          console.error(`[MacropadHandlers] Error reading config via serial:`, errorMsg);
          // Fall back to WiFi if serial fails
          console.log(`[MacropadHandlers] Falling back to WiFi for ${configType}`);
        }
      }
      
      // Fallback to WiFi if no serial port or serial failed
      try {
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
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        console.error(`[MacropadHandlers] Error reading config via WiFi:`, errorMsg);
        return { success: false, error: errorMsg };
      }
    } catch (error) {
      console.error(`[MacropadHandlers] Error getting config ${configType}:`, error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:updateConfig', async (_, deviceId: string, configType: string, data: any) => {
    const updateStartTime = Date.now();
    console.log(`[MacropadHandlers] ========================================`);
    console.log(`[MacropadHandlers] 🚀 UPDATE_CONFIG REQUEST`);
    console.log(`[MacropadHandlers] ========================================`);
    console.log(`[MacropadHandlers]    Device ID: ${deviceId}`);
    console.log(`[MacropadHandlers]    Config Type: ${configType}`);
    console.log(`[MacropadHandlers]    Data type: ${typeof data}`);
    console.log(`[MacropadHandlers]    Data keys: ${data && typeof data === 'object' ? Object.keys(data).join(', ') : 'N/A'}`);
    
    try {
      // Validate JSON before sending
      let jsonString: string;
      try {
        jsonString = JSON.stringify(data);
        console.log(`[MacropadHandlers] ✅ JSON validation passed (${jsonString.length} bytes)`);
      } catch (jsonError) {
        const errorMsg = `Invalid JSON data: ${jsonError instanceof Error ? jsonError.message : 'Unknown JSON error'}`;
        console.error(`[MacropadHandlers] ❌ JSON validation failed: ${errorMsg}`);
        return { success: false, error: errorMsg };
      }

      const portPath = getSerialPortPath(deviceId);
      console.log(`[MacropadHandlers]    Serial port path: ${portPath || '(none - will use WiFi)'}`);
      
      // Prefer serial communication when available (new protocol is more reliable)
      if (portPath) {
        console.log(`[MacropadHandlers] ─────────────────────────────────────`);
        console.log(`[MacropadHandlers] 📡 Using SERIAL communication`);
        console.log(`[MacropadHandlers] ─────────────────────────────────────`);
        // Use serial communication with JSON protocol commands
        try {
          console.log(`[MacropadHandlers]    Step 1: Getting SerialCommunication instance for ${portPath}`);
          const serialComm = getSerialComm(portPath);
          
          console.log(`[MacropadHandlers]    Step 2: Connecting to serial port...`);
          const connected = await serialComm.connect();
          if (!connected) {
            throw new Error('Failed to connect to serial port');
          }
          console.log(`[MacropadHandlers]    ✅ Connected to serial port`);
          
          // Map configType to the correct JSON protocol command
          const commandMap: Record<string, string> = {
            'actions': 'actions:load',
            'components': 'components:load',
            'info': 'info:load',
            'leds': 'leds:load',
            'reports': 'reports:load',
            'display': 'display:load',
          };
          
          const command = commandMap[configType];
          if (!command) {
            throw new Error(`Update not supported for config type: ${configType}`);
          }
          
          console.log(`[MacropadHandlers]    Step 3: Sending ${command} command with data`);
          console.log(`[MacropadHandlers]    Data size: ${jsonString.length} bytes`);
          
          // Normalize action data: convert hex string reports to integers
          // This is more reliable than hex strings and matches the protocol's auto-conversion
          let normalizedData = data;
          if (configType === 'actions') {
            normalizedData = normalizeActionData(data);
            console.log(`[MacropadHandlers] 🔄 Normalized actions data (converted hex strings to integers)`);
          }
          
          // Wrap data in the format expected by the protocol
          // For actions:load, the format is: { "command": "actions:load", "data": { "actions": {...} } }
          const wrappedData: any = {};
          wrappedData[configType] = normalizedData;
          
          // Use actions:load, components:load, etc. commands which accept data directly
          const response = await (serialComm as any).sendJsonCommand({
            command: command,
            data: wrappedData,
          });
          
          console.log(`[MacropadHandlers]    Step 4: Received response`);
          console.log(`[MacropadHandlers]    Status: ${response.status}`);
          
          if (response.status === 'ok') {
            const elapsed = Date.now() - updateStartTime;
            console.log(`[MacropadHandlers] ========================================`);
            console.log(`[MacropadHandlers] ✅ UPDATE_CONFIG SUCCESS`);
            console.log(`[MacropadHandlers]    Elapsed time: ${elapsed}ms`);
            console.log(`[MacropadHandlers]    Config type: ${configType}`);
            console.log(`[MacropadHandlers]    Command: ${command}`);
            console.log(`[MacropadHandlers] ========================================`);
            return { success: true };
          } else {
            const elapsed = Date.now() - updateStartTime;
            const errorMsg = response.error?.message || response.error?.code || 'Failed to update configuration';
            console.error(`[MacropadHandlers] ========================================`);
            console.error(`[MacropadHandlers] ❌ UPDATE_CONFIG FAILED (serial)`);
            console.error(`[MacropadHandlers]    Elapsed time: ${elapsed}ms`);
            console.error(`[MacropadHandlers]    Error: ${errorMsg}`);
            console.error(`[MacropadHandlers] ========================================`);
            return { 
              success: false, 
              error: errorMsg
            };
          }
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          const errorStack = error instanceof Error ? error.stack : '(no stack)';
          console.error(`[MacropadHandlers] ❌ Error writing config via serial:`, errorMsg);
          console.error(`[MacropadHandlers]    Stack: ${errorStack}`);
          // Fall back to WiFi if serial fails
          console.log(`[MacropadHandlers] 🔄 Falling back to WiFi for ${configType}`);
        }
      }
      
      // Fallback to WiFi if no serial port or serial failed
      console.log(`[MacropadHandlers] ─────────────────────────────────────`);
      console.log(`[MacropadHandlers] 📡 Using WIFI communication`);
      console.log(`[MacropadHandlers] ─────────────────────────────────────`);
      try {
        const api = getWiFiAPI(deviceId);
        
        let success = false;
        switch (configType) {
          case 'actions':
            console.log(`[MacropadHandlers]    Updating actions via WiFi...`);
            success = await api.updateActions(data);
            break;
          case 'leds':
            console.log(`[MacropadHandlers]    Updating LEDs via WiFi...`);
            success = await api.updateLeds(data);
            break;
          default:
            const elapsed = Date.now() - updateStartTime;
            console.error(`[MacropadHandlers] ❌ UPDATE_CONFIG FAILED: Unsupported config type`);
            console.error(`[MacropadHandlers]    Elapsed time: ${elapsed}ms`);
            return { success: false, error: `Update not supported for config type: ${configType}` };
        }

        const elapsed = Date.now() - updateStartTime;
        if (success) {
          console.log(`[MacropadHandlers] ========================================`);
          console.log(`[MacropadHandlers] ✅ UPDATE_CONFIG SUCCESS (WiFi)`);
          console.log(`[MacropadHandlers]    Elapsed time: ${elapsed}ms`);
          console.log(`[MacropadHandlers] ========================================`);
        } else {
          console.error(`[MacropadHandlers] ========================================`);
          console.error(`[MacropadHandlers] ❌ UPDATE_CONFIG FAILED (WiFi)`);
          console.error(`[MacropadHandlers]    Elapsed time: ${elapsed}ms`);
          console.error(`[MacropadHandlers] ========================================`);
        }
        return { success, error: success ? undefined : 'Update failed' };
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        const elapsed = Date.now() - updateStartTime;
        console.error(`[MacropadHandlers] ❌ Error updating config via WiFi:`, errorMsg);
        console.error(`[MacropadHandlers]    Elapsed time: ${elapsed}ms`);
        return { success: false, error: errorMsg };
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      const errorStack = error instanceof Error ? error.stack : '(no stack)';
      const elapsed = Date.now() - updateStartTime;
      console.error(`[MacropadHandlers] ========================================`);
      console.error(`[MacropadHandlers] ❌ UPDATE_CONFIG EXCEPTION`);
      console.error(`[MacropadHandlers]    Elapsed time: ${elapsed}ms`);
      console.error(`[MacropadHandlers]    Error: ${errorMsg}`);
      console.error(`[MacropadHandlers]    Stack: ${errorStack}`);
      console.error(`[MacropadHandlers] ========================================`);
      return { success: false, error: errorMsg };
    }
  });

  // Macro Management
  ipcMain.handle('macropad:getMacros', async (_, deviceId: string) => {
    try {
      const portPath = getSerialPortPath(deviceId);
      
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
      const portPath = getSerialPortPath(deviceId);
      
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
      const portPath = getSerialPortPath(deviceId);
      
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
      const portPath = getSerialPortPath(deviceId);
      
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
      const portPath = getSerialPortPath(deviceId);
      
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
      const portPath = getSerialPortPath(deviceId);
      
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
      const portPath = getSerialPortPath(deviceId);
      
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

  // Serial command sending (JSON protocol)
  ipcMain.handle('macropad:sendSerialCommand', async (_, deviceId: string, command: string, params?: any) => {
    try {
      const portPath = getSerialPortPath(deviceId);
      
      if (portPath) {
        const serialComm = getSerialComm(portPath);
        await serialComm.connect();
        
        // Parse command string to determine if it's a JSON command or legacy text command
        // Commands with colons can be:
        // 1. JSON protocol commands (e.g., "actions:defaults", "filesystem:read")
        // 2. Legacy format (e.g., "READ_CONFIG:filename")
        let jsonRequest: any;
        
        // Normalize command (trim whitespace, ensure consistent format)
        const normalizedCommand = command.trim();
        
        // Check if it's a known JSON protocol command (contains colon but is a valid command)
        // These commands should NOT be split on the colon
        const jsonProtocolCommands = [
          'actions:defaults', 'actions:get', 'actions:set', 'actions:load',
          'actions:layer:add', 'actions:layer:remove', 'actions:layer:switch', 'actions:layer:list',
          'components:get', 'components:set', 'components:load', 'components:defaults',
          'leds:get', 'leds:set', 'leds:load', 'leds:defaults',
          'info:get', 'info:set', 'info:load', 'info:defaults',
          'reports:get', 'reports:set', 'reports:load', 'reports:defaults',
          'display:get', 'display:set', 'display:load', 'display:defaults',
          'filesystem:list', 'filesystem:read', 'filesystem:write',
          'config:get', 'config:set', 'config:list', 'config:replace', 'config:load',
          'commands:list', 'hid:send', 'reset', 'ping', 'identify',
        ];
        
        // Check if normalized command matches any JSON protocol command (case-insensitive for the command part)
        const isJsonProtocolCommand = jsonProtocolCommands.some(cmd => 
          normalizedCommand.toLowerCase() === cmd.toLowerCase()
        );
        
        if (isJsonProtocolCommand) {
          // It's a valid JSON protocol command - send as-is (use original command to preserve case)
          // Merge params into the request - params should contain key, value, path, etc.
          jsonRequest = { 
            command: normalizedCommand,
            ...(params && typeof params === 'object' ? params : {})
          };
          console.log(`[MacropadHandlers] ✅ Recognized as JSON protocol command: ${normalizedCommand}`);
          console.log(`[MacropadHandlers]    Params received:`, params);
          console.log(`[MacropadHandlers]    Params type:`, typeof params);
        } else if (normalizedCommand.includes(':')) {
          // Legacy format - convert to JSON
          const [cmd, ...args] = command.split(':');
          const arg = args.join(':'); // Rejoin in case filename contains colons
          
          // Map legacy commands to JSON protocol
          if (cmd === 'READ_CONFIG') {
            jsonRequest = { command: 'filesystem:read', path: `/config/${arg}` };
          } else if (cmd === 'CONFIG_STATUS') {
            // Use filesystem:list to check file status
            jsonRequest = { command: 'filesystem:list', path: '/config' };
          } else if (cmd === 'LIST_CONFIGS') {
            jsonRequest = { command: 'filesystem:list', path: '/config' };
          } else {
            // Unknown legacy command - try to send as-is
            jsonRequest = { command: cmd.toLowerCase(), ...(arg ? { path: arg } : {}) };
          }
        } else {
          // Simple command without colon (e.g., "ping", "identify")
          jsonRequest = { command: command.toLowerCase(), ...(params || {}) };
        }
        
        console.log(`[MacropadHandlers] 📤 Sending serial command (JSON protocol):`);
        console.log(`[MacropadHandlers]    Device: ${deviceId}`);
        console.log(`[MacropadHandlers]    Command: ${command}`);
        console.log(`[MacropadHandlers]    JSON Request:`, JSON.stringify(jsonRequest, null, 2));
        
        // Use sendJsonCommand for JSON protocol
        const response = await (serialComm as any).sendJsonCommand(jsonRequest);
        
        console.log(`[MacropadHandlers] 📥 Received serial command response:`);
        console.log(`[MacropadHandlers]    Status: ${response.status}`);
        console.log(`[MacropadHandlers]    Response:`, JSON.stringify(response, null, 2));
        
        if (response.status === 'ok') {
          return { success: true, response: response };
        } else if (response.status === 'error') {
          const errorMsg = response.error?.message || response.error?.code || 'Command failed';
          return { success: false, error: errorMsg };
        } else {
          return { success: true, response: response };
        }
      } else {
        return { success: false, error: 'Commands only available for serial devices' };
      }
    } catch (error) {
      console.error('[MacropadHandlers] ❌ Error sending serial command:', error);
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      // Check if it's a timeout
      if (errorMsg.includes('timeout')) {
        return { success: false, error: `Command timeout: ${errorMsg}` };
      }
      return { success: false, error: errorMsg };
    }
  });

  // Set baud rate
  ipcMain.handle('macropad:setBaudRate', async (_, deviceId: string, baudRate: number) => {
    try {
      const portPath = getSerialPortPath(deviceId);
      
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
      const portPath = getSerialPortPath(deviceId);
      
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
      const portPath = getSerialPortPath(deviceId);
      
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

  // Device connection management
  ipcMain.handle('macropad:connect', async (_, deviceId: string, portPath: string) => {
    try {
      // Use existing getSerialComm function which handles connection management
      const serialComm = getSerialComm(portPath);

      const connected = await serialComm.connect();
      if (connected) {
        // Connection is already cached by getSerialComm using portPath as key
        console.log(`[IPC] Connected to device ${deviceId} on ${portPath}`);
        return { success: true };
      } else {
        return { success: false, error: 'Failed to connect to device' };
      }
    } catch (error) {
      console.error('Error connecting to device:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:disconnect', async (_, deviceId: string) => {
    try {
      // Get port path and disconnect
      const portPath = getSerialPortPath(deviceId);
      if (portPath) {
        const serialComm = activeSerialConnections.get(portPath);
        if (serialComm) {
          await serialComm.disconnect();
          activeSerialConnections.delete(portPath);
          console.log(`[IPC] Disconnected from device ${deviceId} on ${portPath}`);
        }
      }
      return { success: true };
    } catch (error) {
      console.error('Error disconnecting from device:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:pingDevice', async (_, deviceId: string) => {
    try {
      const portPath = getSerialPortPath(deviceId);
      
      if (!portPath) {
        return { success: false, error: 'No serial port assigned to device' };
      }

      const isAlive = await SerialDiscovery.pingDevice(portPath);
      return { success: true, alive: isAlive };
    } catch (error) {
      console.error('Error pinging device:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:forceReconnect', async (_, deviceId: string) => {
    try {
      const portPath = getSerialPortPath(deviceId);
      
      if (!portPath) {
        return { success: false, error: 'No serial port assigned to device' };
      }

      // Disconnect existing connection if any
      const existingComm = activeSerialConnections.get(portPath);
      if (existingComm) {
        await existingComm.disconnect();
        activeSerialConnections.delete(portPath);
      }

      // Reconnect
      const serialCommNew = getSerialComm(portPath);
      const connected = await serialCommNew.connect();
      
      if (connected) {
        console.log(`[IPC] Force reconnected to device ${deviceId} on ${portPath}`);
        return { success: true };
      } else {
        return { success: false, error: 'Failed to reconnect to device' };
      }
    } catch (error) {
      console.error('Error forcing reconnection:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:getConnectionStates', async () => {
    try {
      // Return basic connection state info
      const states = Array.from(activeSerialConnections.keys()).map(deviceId => ({
        deviceId,
        status: 'connected' as const,
        lastSeen: Date.now()
      }));
      return { success: true, states };
    } catch (error) {
      console.error('Error getting connection states:', error);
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
