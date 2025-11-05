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
  connectDevice: (deviceId: string) => {
    console.log('[Preload] connectDevice called:', deviceId);
    return ipcRenderer.invoke('device:connect', deviceId);
  },
  disconnectDevice: (deviceId: string) => {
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
  loadManifest: (modulePath: string) => {
    console.log('[Preload] loadManifest called:', modulePath);
    return ipcRenderer.invoke('manifest:load', modulePath);
  },
  
  // Configuration
  getConfig: (key: string) => {
    console.log('[Preload] getConfig called:', key);
    return ipcRenderer.invoke('config:get', key);
  },
  setConfig: (key: string, value: unknown) => {
    console.log('[Preload] setConfig called:', key, value);
    return ipcRenderer.invoke('config:set', key, value);
  },
  
  // Events
  onDeviceConnected: (callback: (deviceId: string) => void) => {
    ipcRenderer.on('device:connected', (_event, deviceId) => callback(deviceId));
  },
  onDeviceDisconnected: (callback: (deviceId: string) => void) => {
    ipcRenderer.on('device:disconnected', (_event, deviceId) => callback(deviceId));
  },
};

console.log('[Preload] Exposing electronAPI to window');
contextBridge.exposeInMainWorld('electronAPI', electronAPI);
console.log('[Preload] electronAPI exposed successfully');