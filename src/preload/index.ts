import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Device management
  scanDevices: () => ipcRenderer.invoke('device:scan'),
  connectDevice: (deviceId: string) => ipcRenderer.invoke('device:connect', deviceId),
  disconnectDevice: (deviceId: string) => ipcRenderer.invoke('device:disconnect', deviceId),
  
  // Manifest management
  loadManifests: () => ipcRenderer.invoke('manifest:loadAll'),
  loadManifest: (modulePath: string) => ipcRenderer.invoke('manifest:load', modulePath),
  
  // Configuration
  getConfig: (key: string) => ipcRenderer.invoke('config:get', key),
  setConfig: (key: string, value: unknown) => ipcRenderer.invoke('config:set', key, value),
  
  // Events
  onDeviceConnected: (callback: (deviceId: string) => void) => {
    ipcRenderer.on('device:connected', (_event, deviceId) => callback(deviceId));
  },
  onDeviceDisconnected: (callback: (deviceId: string) => void) => {
    ipcRenderer.on('device:disconnected', (_event, deviceId) => callback(deviceId));
  },
});

