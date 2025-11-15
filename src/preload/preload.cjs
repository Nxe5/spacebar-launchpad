const { contextBridge, ipcRenderer } = require('electron');

console.log('[Preload] Preload script loaded');
console.log('[Preload] contextBridge available:', !!contextBridge);
console.log('[Preload] ipcRenderer available:', !!ipcRenderer);

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
const electronAPI = {
  // Device management
  scanDevices: () => {
    console.log('[Preload] scanDevices called');
    return ipcRenderer.invoke('device:scan');
  },
  connectDevice: (deviceId) => {
    console.log('[Preload] connectDevice called:', deviceId);
    return ipcRenderer.invoke('device:connect', deviceId);
  },
  disconnectDevice: (deviceId) => {
    console.log('[Preload] disconnectDevice called:', deviceId);
    return ipcRenderer.invoke('device:disconnect', deviceId);
  },
  
  // Manifest management
  loadManifests: () => {
    console.log('[Preload] loadManifests called');
    return ipcRenderer.invoke('manifest:loadAll').then((result) => {
      console.log('[Preload] loadManifests result:', Array.isArray(result) ? `${result.length} manifests` : result);
      return result;
    }).catch((error) => {
      console.error('[Preload] loadManifests error:', error);
      throw error;
    });
  },
  loadManifest: (modulePath) => {
    console.log('[Preload] loadManifest called:', modulePath);
    return ipcRenderer.invoke('manifest:load', modulePath);
  },
  
  // Configuration
  getConfig: (key) => {
    console.log('[Preload] getConfig called:', key);
    return ipcRenderer.invoke('config:get', key);
  },
  setConfig: (key, value) => {
    console.log('[Preload] setConfig called:', key, value);
    return ipcRenderer.invoke('config:set', key, value);
  },
  
  // Events
  onDeviceConnected: (callback) => {
    ipcRenderer.on('device:connected', (_event, deviceId) => callback(deviceId));
  },
  onDeviceDisconnected: (callback) => {
    ipcRenderer.on('device:disconnected', (_event, deviceId) => callback(deviceId));
  },
  onLog: (callback) => {
    ipcRenderer.on('macropad:log', (_event, logLine) => callback(logLine));
  },
  
  // Utilities
  openExternal: (url) => ipcRenderer.invoke('openExternal', url),
  
  // Updates
  update: {
    check: () => ipcRenderer.invoke('update:check'),
    download: () => ipcRenderer.invoke('update:download'),
    install: () => ipcRenderer.invoke('update:install'),
    getVersion: () => ipcRenderer.invoke('update:getVersion'),
    onChecking: (callback) => ipcRenderer.on('update:checking', (_event) => callback()),
    onAvailable: (callback) => ipcRenderer.on('update:available', (_event, info) => callback(info)),
    onNotAvailable: (callback) => ipcRenderer.on('update:not-available', (_event, info) => callback(info)),
    onProgress: (callback) => ipcRenderer.on('update:progress', (_event, info) => callback(info)),
    onDownloaded: (callback) => ipcRenderer.on('update:downloaded', (_event, info) => callback(info)),
    onError: (callback) => ipcRenderer.on('update:error', (_event, error) => callback(error)),
  },
  
  // Macropad API
  macropad: {
    // Device Discovery
    discover: () => ipcRenderer.invoke('macropad:discover'),
    cancelDiscovery: () => ipcRenderer.invoke('macropad:cancelDiscovery'),
    testDevice: (ip) => ipcRenderer.invoke('macropad:testDevice', ip),
    getStatus: (ip) => ipcRenderer.invoke('macropad:getStatus', ip),
    testConnection: (ip) => ipcRenderer.invoke('macropad:testConnection', ip),
    
    // Configuration
    getConfig: (deviceIP, configType) => ipcRenderer.invoke('macropad:getConfig', deviceIP, configType),
    updateConfig: (deviceIP, configType, data) => ipcRenderer.invoke('macropad:updateConfig', deviceIP, configType, data),
    
    // Macros
    getMacros: (deviceIP) => ipcRenderer.invoke('macropad:getMacros', deviceIP),
    getMacro: (deviceIP, macroId) => ipcRenderer.invoke('macropad:getMacro', deviceIP, macroId),
    saveMacro: (deviceIP, macro) => ipcRenderer.invoke('macropad:saveMacro', deviceIP, macro),
    deleteMacro: (deviceIP, macroId) => ipcRenderer.invoke('macropad:deleteMacro', deviceIP, macroId),
    
    // System
    getSystemStatus: (deviceIP) => ipcRenderer.invoke('macropad:getSystemStatus', deviceIP),
    restoreConfig: (deviceIP, configType) => ipcRenderer.invoke('macropad:restoreConfig', deviceIP, configType),
    reboot: (deviceIP) => ipcRenderer.invoke('macropad:reboot', deviceIP),
    
    // Serial-specific commands (CH9102F/CP2102N)
    reset: (deviceId) => ipcRenderer.invoke('macropad:reset', deviceId),
    enterBootMode: (deviceId) => ipcRenderer.invoke('macropad:enterBootMode', deviceId),
    
    // Logs
    startLogs: (deviceId) => ipcRenderer.invoke('macropad:startLogs', deviceId),
    stopLogs: (deviceId) => ipcRenderer.invoke('macropad:stopLogs', deviceId),
    
    // Serial commands
    sendSerialCommand: (deviceId, command, params) => ipcRenderer.invoke('macropad:sendSerialCommand', deviceId, command, params),
    setBaudRate: (deviceId, baudRate) => ipcRenderer.invoke('macropad:setBaudRate', deviceId, baudRate),

    // Device connection management
    connect: (deviceId, portPath) => ipcRenderer.invoke('macropad:connect', deviceId, portPath),
    disconnect: (deviceId) => ipcRenderer.invoke('macropad:disconnect', deviceId),
    pingDevice: (deviceId) => ipcRenderer.invoke('macropad:pingDevice', deviceId),
    forceReconnect: (deviceId) => ipcRenderer.invoke('macropad:forceReconnect', deviceId),
    getConnectionStates: () => ipcRenderer.invoke('macropad:getConnectionStates'),

    // Port management
    listSerialPorts: () => ipcRenderer.invoke('macropad:listSerialPorts'),
    assignSerialPort: (deviceId, portPath) => ipcRenderer.invoke('macropad:assignSerialPort', deviceId, portPath),
  },
};

console.log('[Preload] Exposing electronAPI to window');
console.log('[Preload] electronAPI.macropad keys:', Object.keys(electronAPI.macropad || {}));
contextBridge.exposeInMainWorld('electronAPI', electronAPI);
console.log('[Preload] electronAPI exposed successfully');
console.log('[Preload] electronAPI.macropad.listSerialPorts available:', typeof electronAPI.macropad.listSerialPorts);
