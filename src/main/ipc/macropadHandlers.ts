/**
 * IPC Handlers for Macropad Device Communication
 * Exposes macropad functionality to the renderer process
 */

import { ipcMain } from 'electron';
import { WiFiDiscovery } from '../services/WiFiDiscovery';
import { MacropadAPI } from '../api/MacropadAPI';
import type { MacropadDevice, Macro, SystemStatus } from '../../shared/types/macropad';

// Store active API connections
const activeConnections = new Map<string, MacropadAPI>();

/**
 * Get or create API client for a device
 */
function getAPI(deviceIP: string): MacropadAPI {
  if (!activeConnections.has(deviceIP)) {
    activeConnections.set(deviceIP, new MacropadAPI(deviceIP));
  }
  return activeConnections.get(deviceIP)!;
}

/**
 * Setup all macropad IPC handlers
 */
export function setupMacropadHandlers() {
  // Device Discovery
  ipcMain.handle('macropad:discover', async () => {
    try {
      const devices = await WiFiDiscovery.scanForMacropads();
      return { success: true, devices };
    } catch (error) {
      console.error('Device discovery error:', error);
      return { success: false, devices: [], error: error instanceof Error ? error.message : 'Unknown error' };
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
  ipcMain.handle('macropad:getConfig', async (_, deviceIP: string, configType: string) => {
    try {
      const api = getAPI(deviceIP);
      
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
      console.error(`Error getting config ${configType}:`, error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:updateConfig', async (_, deviceIP: string, configType: string, data: any) => {
    try {
      const api = getAPI(deviceIP);
      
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
    } catch (error) {
      console.error(`Error updating config ${configType}:`, error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Macro Management
  ipcMain.handle('macropad:getMacros', async (_, deviceIP: string) => {
    try {
      const api = getAPI(deviceIP);
      const macros = await api.getAllMacros();
      return { success: true, macros };
    } catch (error) {
      console.error('Error getting macros:', error);
      return { success: false, macros: [], error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:getMacro', async (_, deviceIP: string, macroId: string) => {
    try {
      const api = getAPI(deviceIP);
      const macro = await api.getMacro(macroId);
      return { success: true, macro };
    } catch (error) {
      console.error('Error getting macro:', error);
      return { success: false, macro: null, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:saveMacro', async (_, deviceIP: string, macro: Macro) => {
    try {
      const api = getAPI(deviceIP);
      const success = await api.saveMacro(macro);
      return { success, error: success ? undefined : 'Failed to save macro' };
    } catch (error) {
      console.error('Error saving macro:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:deleteMacro', async (_, deviceIP: string, macroId: string) => {
    try {
      const api = getAPI(deviceIP);
      const success = await api.deleteMacro(macroId);
      return { success, error: success ? undefined : 'Failed to delete macro' };
    } catch (error) {
      console.error('Error deleting macro:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // System Operations
  ipcMain.handle('macropad:getSystemStatus', async (_, deviceIP: string) => {
    try {
      const api = getAPI(deviceIP);
      const status = await api.getStatus();
      return { success: true, status };
    } catch (error) {
      console.error('Error getting system status:', error);
      return { success: false, status: null, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:restoreConfig', async (_, deviceIP: string, configType: string) => {
    try {
      const api = getAPI(deviceIP);
      const success = await api.restoreConfig(configType as any);
      return { success, error: success ? undefined : 'Failed to restore config' };
    } catch (error) {
      console.error('Error restoring config:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  ipcMain.handle('macropad:reboot', async (_, deviceIP: string) => {
    try {
      const api = getAPI(deviceIP);
      const success = await api.reboot();
      return { success, error: success ? undefined : 'Failed to reboot device' };
    } catch (error) {
      console.error('Error rebooting device:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Connection Management
  ipcMain.handle('macropad:testConnection', async (_, deviceIP: string) => {
    try {
      const api = getAPI(deviceIP);
      const connected = await api.testConnection();
      return { success: true, connected };
    } catch (error) {
      return { success: false, connected: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Cleanup on app quit
  ipcMain.on('macropad:disconnect', (_, deviceIP: string) => {
    activeConnections.delete(deviceIP);
  });
}
