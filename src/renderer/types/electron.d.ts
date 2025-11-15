/**
 * TypeScript definitions for Electron API exposed via preload script
 */

import type { Macro, SystemStatus } from '../../shared/types/macropad';

export interface ElectronAPI {
  // Device management
  scanDevices: () => Promise<any[]>;
  connectDevice: (deviceId: string) => Promise<boolean>;
  disconnectDevice: (deviceId: string) => Promise<boolean>;

  // Manifest management
  loadManifests: () => Promise<any[]>;
  loadManifest: (modulePath: string) => Promise<any>;

  // Configuration
  getConfig: (key: string) => Promise<any>;
  setConfig: (key: string, value: any) => Promise<void>;

  // Events
  onDeviceConnected: (callback: (deviceId: string) => void) => void;
  onDeviceDisconnected: (callback: (deviceId: string) => void) => void;
  onLog: (callback: (logLine: string) => void) => void;
  
  // Utilities
  openExternal: (url: string) => Promise<{ success: boolean; error?: string }>;

  // Updates
  update: {
    check: () => Promise<{ success: boolean; updateInfo?: any; error?: string }>;
    download: () => Promise<{ success: boolean; error?: string }>;
    install: () => Promise<{ success: boolean; error?: string }>;
    getVersion: () => Promise<{ version: string }>;
    onChecking: (callback: () => void) => void;
    onAvailable: (callback: (info: { version: string; releaseDate: string; releaseNotes?: string }) => void) => void;
    onNotAvailable: (callback: (info: { version: string; releaseDate: string }) => void) => void;
    onProgress: (callback: (info: { version: string; downloadProgress: number }) => void) => void;
    onDownloaded: (callback: (info: { version: string; releaseDate: string; releaseNotes?: string }) => void) => void;
    onError: (callback: (error: { message: string }) => void) => void;
  };

  // Macropad API
  macropad: {
    // Device Discovery
    discover: () => Promise<{ success: boolean; devices: any[]; error?: string }>;
    cancelDiscovery: () => Promise<{ success: boolean; error?: string }>;
    testDevice: (ip: string) => Promise<{ success: boolean; device: any | null; error?: string }>;
    getStatus: (ip: string) => Promise<{ success: boolean; online: boolean; info?: any; error?: string }>;
    testConnection: (ip: string) => Promise<{ success: boolean; connected: boolean; error?: string }>;

    // Configuration
    getConfig: (deviceIP: string, configType: string) => Promise<{ success: boolean; data?: any; error?: string }>;
    updateConfig: (deviceIP: string, configType: string, data: any) => Promise<{ success: boolean; error?: string }>;

    // Macros
    getMacros: (deviceIP: string) => Promise<{ success: boolean; macros: Macro[]; error?: string }>;
    getMacro: (deviceIP: string, macroId: string) => Promise<{ success: boolean; macro: Macro | null; error?: string }>;
    saveMacro: (deviceIP: string, macro: Macro) => Promise<{ success: boolean; error?: string }>;
    deleteMacro: (deviceIP: string, macroId: string) => Promise<{ success: boolean; error?: string }>;

    // System
    getSystemStatus: (deviceIP: string) => Promise<{ success: boolean; status: SystemStatus | null; error?: string }>;
    restoreConfig: (deviceIP: string, configType: string) => Promise<{ success: boolean; error?: string }>;
    reboot: (deviceIP: string) => Promise<{ success: boolean; error?: string }>;
    
    // Serial-specific commands (CH9102F/CP2102N)
    reset: (deviceId: string) => Promise<{ success: boolean; error?: string }>;
    enterBootMode: (deviceId: string) => Promise<{ success: boolean; error?: string }>;
    
    // Logs
    startLogs: (deviceId: string) => Promise<{ success: boolean; error?: string }>;
    stopLogs: (deviceId: string) => Promise<{ success: boolean; error?: string }>;
    
    // Serial commands (JSON protocol)
    sendSerialCommand: (deviceId: string, command: string, params?: any) => Promise<{ success: boolean; response?: any; error?: string }>;
    setBaudRate: (deviceId: string, baudRate: number) => Promise<{ success: boolean; error?: string }>;

    // Device connection management
    connect: (deviceId: string, portPath: string) => Promise<{ success: boolean; error?: string }>;
    disconnect: (deviceId: string) => Promise<{ success: boolean; error?: string }>;
    pingDevice: (deviceId: string) => Promise<{ success: boolean; alive?: boolean; error?: string }>;
    forceReconnect: (deviceId: string) => Promise<{ success: boolean; error?: string }>;
    getConnectionStates: () => Promise<{ success: boolean; states?: any[]; error?: string }>;

    // Port management (for development/manual assignment)
    listSerialPorts: () => Promise<{ success: boolean; ports: Array<{ path: string; manufacturer?: string; vendorId?: string; productId?: string; pnpId?: string }>; error?: string }>;
    assignSerialPort: (deviceId: string, portPath: string) => Promise<{ success: boolean; device?: any; error?: string }>;
  };
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
