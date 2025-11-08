import { create } from 'zustand';

export interface Device {
  id: string;
  name: string;
  type: string;
  connected: boolean;
  serialPort?: string;
  capabilities?: {
    serial?: boolean;
    wifi?: boolean;
    [key: string]: any;
  };
  manifest?: unknown;
}

export interface NavigationItem {
  id: string;
  label: string;
  icon?: string;
  component?: string;
}

interface AppState {
  // Devices
  connectedDevices: Device[];
  selectedDevice: Device | null;
  setSelectedDevice: (device: Device | null) => void;

  // Navigation
  navigation: NavigationItem[];
  activeView: string;
  setActiveView: (view: string) => void;

  // Initialization
  initialized: boolean;
  initialize: () => Promise<void>;
  refreshDevices: () => Promise<void>;

  // Config helpers (for Settings page)
  getConfig: (key: string) => unknown;
  setConfig: (key: string, value: unknown) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  // Initial state
  connectedDevices: [],
  selectedDevice: null,
  navigation: [],
  activeView: 'overview',
  initialized: false,

  // Actions
  setSelectedDevice: async (device) => {
    // Store the original device with manifest before any updates
    const deviceWithManifest = device;
    
    set({ selectedDevice: device });
    
    // Try to automatically connect if device has a serial port or is a serial-capable device
    let updatedDevice = device;
    if (device && (device.serialPort || device.capabilities?.serial)) {
      // Device already has a serial port assigned, mark as connected
      if (device.serialPort) {
        updatedDevice = { 
          ...device, 
          connected: true,
          manifest: device.manifest // Preserve manifest
        };
        set({ selectedDevice: updatedDevice });
      } else {
        // Try to find a matching serial device
        if (window.electronAPI?.macropad?.discover) {
          try {
            const result = await window.electronAPI.macropad.discover();
            if (result.success && Array.isArray(result.devices)) {
              // Look for a serial device that matches this device ID (case-insensitive)
              const matchingSerialDevice = result.devices.find((d: any) => {
                const deviceIdLower = device.id.toLowerCase();
                const dIdLower = (d.id || '').toLowerCase();
                const dModelLower = (d.model || '').toLowerCase();
                return (dIdLower === deviceIdLower || dModelLower === deviceIdLower) && d.serialPort;
              });
              
              if (matchingSerialDevice) {
                updatedDevice = { 
                  ...device, 
                  serialPort: matchingSerialDevice.serialPort,
                  connected: true,
                  capabilities: { ...device.capabilities, serial: true },
                  manifest: device.manifest // Preserve manifest
                };
                set({ selectedDevice: updatedDevice });
              }
            }
          } catch (error) {
            console.error('[AppStore] Error auto-connecting device:', error);
          }
        }
      }
    }
    
    // Update navigation when device changes - use the device with manifest
    const deviceForNav = updatedDevice || deviceWithManifest;
    if (deviceForNav?.manifest) {
      const manifest = deviceForNav.manifest as { ui?: { navigation?: NavigationItem[] } };
      const navItems = manifest.ui?.navigation || [];
      // Sort navigation items by order
      const sortedNavItems = [...navItems].sort((a, b) => {
        const aOrder = (a as { order?: number }).order ?? 999;
        const bOrder = (b as { order?: number }).order ?? 999;
        return aOrder - bOrder;
      });
      console.log('[AppStore] Setting navigation from manifest:', sortedNavItems.length, 'items');
      set({ navigation: sortedNavItems, activeView: sortedNavItems[0]?.id || 'overview' });
    } else {
      console.warn('[AppStore] No manifest found for device, navigation will be empty');
      set({ navigation: [], activeView: 'overview' });
    }
  },

  setActiveView: (view) => set({ activeView: view }),

  getConfig: (key: string) => {
    // This is a placeholder - in a real app, this would fetch from electron-store via IPC
    const stored = localStorage.getItem(`config_${key}`);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch {
        return stored;
      }
    }
    return undefined;
  },

  setConfig: async (key: string, value: unknown) => {
    // Store in localStorage for now, and also send to main process if electronAPI is available
    localStorage.setItem(`config_${key}`, JSON.stringify(value));
    if (window.electronAPI) {
      await window.electronAPI.setConfig(key, value);
    }
  },

  initialize: async () => {
    console.log('[AppStore] ========================================');
    console.log('[AppStore] initialize() called');
    
    if (get().initialized) {
      console.log('[AppStore] ⚠️  Already initialized, skipping');
      console.log('[AppStore] Current devices:', get().connectedDevices.length);
      console.log('[AppStore] ========================================');
      return;
    }

    // Fallback manifests - show UI immediately
    const fallbackManifests: unknown[] = [
      {
        device: {
          id: 'mp-01',
          name: 'MP-01 Macropad',
          type: 'macropad',
        },
        connection: { types: ['serial', 'wifi'] },
        ui: {
          navigation: [
            { id: 'macropad', label: 'Macropad', icon: 'keyboard', order: 1 },
            { id: 'macros', label: 'Macros', icon: 'layers', order: 2 },
            { id: 'lighting', label: 'Lighting', icon: 'lightbulb', order: 3 },
            { id: 'raw-config', label: 'Raw Config', icon: 'file-json', order: 4 },
            { id: 'firmware', label: 'Firmware', icon: 'upload', order: 99 },
          ],
        },
      },
      {
        device: {
          id: 'nano-01',
          name: 'Nano-01',
          type: 'pentest-player',
        },
        ui: {
          navigation: [
            { id: 'music', label: 'Music', order: 1 },
            { id: 'applications', label: 'Applications', order: 2 },
            { id: 'data', label: 'Data', order: 3 },
            { id: 'firmware', label: 'Firmware', order: 99 },
          ],
        },
      },
    ];

    // Show UI immediately with fallback manifests
    const manifestDevices: Device[] = fallbackManifests
      .filter((manifest): manifest is { device: { id: string; name: string; type: string } } => {
        return (
          manifest !== null &&
          typeof manifest === 'object' &&
          'device' in manifest &&
          typeof (manifest as { device?: unknown }).device === 'object' &&
          (manifest as { device: { id?: unknown; name?: unknown; type?: unknown } }).device?.id !== undefined
        );
      })
      .map((manifest) => {
        const manifestObj = manifest as { connection?: { types?: string[] } };
        const hasSerial = manifestObj.connection?.types?.includes('serial') || false;
        
        return {
          id: manifest.device.id,
          name: manifest.device.name,
          type: manifest.device.type,
          connected: false,
          capabilities: {
            serial: hasSerial,
          },
          manifest: manifest,
        };
      });

    set({ connectedDevices: manifestDevices, initialized: true });
    console.log('[AppStore] ✅ UI ready with fallback devices');

    // Load real data in the background (non-blocking)
    (async () => {
      try {
        console.log('[AppStore] 🚀 Loading real data in background...');
        
        // Load manifests with timeout
        let manifests: unknown[] = [];
        if (window.electronAPI) {
          try {
            const manifestPromise = window.electronAPI.loadManifests();
            const timeoutPromise = new Promise<never>((_, reject) => 
              setTimeout(() => reject(new Error('Manifest load timeout')), 2000)
            );
            manifests = await Promise.race([manifestPromise, timeoutPromise]);
            console.log('[AppStore] ✅ Manifests loaded');
          } catch (error) {
            console.warn('[AppStore] ⚠️  Manifest load failed or timed out, using fallback');
            manifests = fallbackManifests;
          }
        } else {
          manifests = fallbackManifests;
        }

        // Discover devices with timeout (non-blocking)
        let discoveredDevices: Device[] = [];
        if (window.electronAPI?.macropad?.discover) {
          try {
            const discoverPromise = window.electronAPI.macropad.discover();
            const timeoutPromise = new Promise<never>((_, reject) => 
              setTimeout(() => reject(new Error('Device discovery timeout')), 3000)
            );
            const result = await Promise.race([discoverPromise, timeoutPromise]);
            if (result.success && Array.isArray(result.devices)) {
              discoveredDevices = result.devices.map((d: any) => ({
                id: d.id || d.serialPort || d.ip || 'unknown',
                name: d.name || 'Unknown Device',
                type: d.type || 'unknown',
                connected: d.status === 'connected' || d.connected || false,
                serialPort: d.serialPort,
                capabilities: d.capabilities || { serial: !!d.serialPort },
                manifest: d.manifest,
              }));
              console.log('[AppStore] ✅ Discovered', discoveredDevices.length, 'devices');
            }
          } catch (error) {
            console.warn('[AppStore] ⚠️  Device discovery failed or timed out:', error);
          }
        }

        // Use fallback if no manifests loaded
        if (!Array.isArray(manifests) || manifests.length === 0) {
          manifests = fallbackManifests;
        }

        // Convert manifests to devices
        const updatedManifestDevices: Device[] = Array.isArray(manifests)
          ? manifests
              .filter((manifest): manifest is { device: { id: string; name: string; type: string } } => {
                return (
                  manifest !== null &&
                  typeof manifest === 'object' &&
                  'device' in manifest &&
                  typeof (manifest as { device?: unknown }).device === 'object' &&
                  (manifest as { device: { id?: unknown; name?: unknown; type?: unknown } }).device?.id !== undefined
                );
              })
              .map((manifest) => {
                const manifestObj = manifest as { connection?: { types?: string[] } };
                const hasSerial = manifestObj.connection?.types?.includes('serial') || false;
                
                return {
                  id: manifest.device.id,
                  name: manifest.device.name,
                  type: manifest.device.type,
                  connected: false,
                  capabilities: {
                    serial: hasSerial,
                  },
                  manifest: manifest,
                };
              })
          : [];

        // Merge discovered devices with manifest devices
        const allDevices: Device[] = [];
        const discoveredIds = new Set(discoveredDevices.map(d => d.id));
        const manifestMap = new Map(updatedManifestDevices.map(m => [m.id, m]));
        
        // Process discovered devices - merge with manifest if available
        discoveredDevices.forEach(discoveredDevice => {
          const manifestDevice = manifestMap.get(discoveredDevice.id);
          if (manifestDevice) {
            allDevices.push({
              ...discoveredDevice,
              manifest: manifestDevice.manifest,
              capabilities: {
                ...manifestDevice.capabilities,
                ...discoveredDevice.capabilities,
              },
            });
          } else {
            allDevices.push(discoveredDevice);
          }
        });
        
        // Add manifest devices that weren't discovered
        updatedManifestDevices.forEach(manifestDevice => {
          if (!discoveredIds.has(manifestDevice.id)) {
            allDevices.push(manifestDevice);
          }
        });

        // Update devices in store
        set({ connectedDevices: allDevices });
        console.log('[AppStore] ✅ Background update complete:', allDevices.length, 'devices');
        
        // Auto-select first discovered compatible device if none is selected
        const currentSelected = get().selectedDevice;
        if (!currentSelected && allDevices.length > 0) {
          // Find first device that is connected (has serialPort) and has a manifest
          const connectedDevice = allDevices.find(d => d.connected && d.serialPort && d.manifest);
          if (connectedDevice) {
            console.log('[AppStore] 🎯 Auto-selecting discovered device:', connectedDevice.id);
            get().setSelectedDevice(connectedDevice);
          } else {
            // If no connected device, select first device with manifest (for development)
            const firstManifestDevice = allDevices.find(d => d.manifest);
            if (firstManifestDevice) {
              console.log('[AppStore] 🎯 Auto-selecting first manifest device:', firstManifestDevice.id);
              get().setSelectedDevice(firstManifestDevice);
            }
          }
        }
      } catch (error) {
        console.error('[AppStore] ❌ Background update failed:', error);
      }
    })();
  },

  refreshDevices: async () => {
    console.log('[AppStore] 🔄 Refreshing devices...');
    try {
      // Reset devices list
      set({ connectedDevices: [] });
      
      // Discover serial devices first
      let discoveredDevices: Device[] = [];
      if (window.electronAPI?.macropad?.discover) {
        try {
          const result = await window.electronAPI.macropad.discover();
          if (result.success && Array.isArray(result.devices)) {
            // Convert discovered devices to our Device format
            discoveredDevices = result.devices.map((d: any) => ({
              id: d.id || d.serialPort || d.ip || 'unknown',
              name: d.name || 'Unknown Device',
              type: d.type || 'unknown',
              connected: d.status === 'connected' || d.connected || false,
              serialPort: d.serialPort,
              capabilities: d.capabilities || { serial: !!d.serialPort },
              manifest: d.manifest,
            }));
            console.log('[AppStore] ✅ Discovered', discoveredDevices.length, 'devices via serial/WiFi');
          }
        } catch (error) {
          console.error('[AppStore] ❌ Error discovering devices:', error);
        }
      }
      
      // Reload manifests (similar to initialize but without the initialized check)
      let manifests: unknown[] = [];
      const fallbackManifests: unknown[] = [
        {
          device: {
            id: 'mp-01',
            name: 'MP-01 Macropad',
            type: 'macropad',
          },
          ui: {
            navigation: [
              { id: 'macropad', label: 'Macropad', icon: 'keyboard', order: 1 },
              { id: 'macros', label: 'Macros', icon: 'layers', order: 2 },
              { id: 'lighting', label: 'Lighting', icon: 'lightbulb', order: 3 },
              { id: 'raw-config', label: 'Raw Config', icon: 'file-json', order: 4 },
              { id: 'firmware', label: 'Firmware', icon: 'upload', order: 99 },
            ],
          },
        },
        {
          device: {
            id: 'nano-01',
            name: 'Nano-01',
            type: 'pentest-player',
          },
          ui: {
            navigation: [
              { id: 'music', label: 'Music', order: 1 },
              { id: 'applications', label: 'Applications', order: 2 },
              { id: 'data', label: 'Data', order: 3 },
              { id: 'firmware', label: 'Firmware', order: 99 },
            ],
          },
        },
      ];

      if (window.electronAPI) {
        try {
          manifests = await window.electronAPI.loadManifests();
          console.log('[AppStore] ✅ Manifests reloaded');
        } catch (error) {
          console.error('[AppStore] ❌ Error reloading manifests:', error);
        }
      }

      // Use fallback if no manifests loaded
      if (!Array.isArray(manifests) || manifests.length === 0) {
        console.warn('[AppStore] ⚠️  No manifests loaded. Using fallback devices.');
        // Update fallback manifests to include connection types
        fallbackManifests[0] = {
          ...(fallbackManifests[0] as any),
          connection: { types: ['serial', 'wifi'] },
        };
        manifests = fallbackManifests;
      }

      // Convert manifests to devices
      const manifestDevices: Device[] = Array.isArray(manifests)
        ? manifests
            .filter((manifest): manifest is { device: { id: string; name: string; type: string } } => {
              return (
                manifest !== null &&
                typeof manifest === 'object' &&
                'device' in manifest &&
                typeof (manifest as { device?: unknown }).device === 'object' &&
                (manifest as { device: { id?: unknown; name?: unknown; type?: unknown } }).device?.id !== undefined
              );
            })
            .map((manifest) => {
              // Check if device supports serial from manifest
              const manifestObj = manifest as { connection?: { types?: string[] } };
              const hasSerial = manifestObj.connection?.types?.includes('serial') || false;
              
              return {
                id: manifest.device.id,
                name: manifest.device.name,
                type: manifest.device.type,
                connected: false,
                capabilities: {
                  serial: hasSerial,
                },
                manifest: manifest,
              };
            })
        : [];

      // Merge discovered devices with manifest devices
      // If a discovered device matches a manifest device (by ID), merge them (use discovered port, but keep manifest)
      const allDevices: Device[] = [];
      const discoveredIds = new Set(discoveredDevices.map(d => d.id));
      const manifestMap = new Map(manifestDevices.map(m => [m.id, m]));
      
      // Check if there's a currently selected device that we need to preserve
      const currentSelected = get().selectedDevice;
      
      // Process discovered devices - merge with manifest if available
      discoveredDevices.forEach(discoveredDevice => {
        const manifestDevice = manifestMap.get(discoveredDevice.id);
        if (manifestDevice) {
          // Merge: use discovered device's port/connection info, but keep manifest
          // If this is the currently selected device, preserve its connection state
          const isSelected = currentSelected?.id === discoveredDevice.id;
          allDevices.push({
            ...discoveredDevice,
            manifest: manifestDevice.manifest, // Preserve manifest from manifest device
            capabilities: {
              ...manifestDevice.capabilities,
              ...discoveredDevice.capabilities,
            },
            // Preserve connection state if this is the selected device
            connected: isSelected ? currentSelected.connected : discoveredDevice.connected,
            serialPort: isSelected && currentSelected.serialPort ? currentSelected.serialPort : discoveredDevice.serialPort,
          });
        } else {
          // No manifest found, use discovered device as-is
          allDevices.push(discoveredDevice);
        }
      });
      
      // Add manifest devices that weren't discovered
      manifestDevices.forEach(manifestDevice => {
        if (!discoveredIds.has(manifestDevice.id)) {
          // If this is the currently selected device, preserve its state
          const isSelected = currentSelected?.id === manifestDevice.id;
          allDevices.push({
            ...manifestDevice,
            connected: isSelected ? currentSelected.connected : false,
            serialPort: isSelected ? currentSelected.serialPort : undefined,
          });
        }
      });

      set({ connectedDevices: allDevices });
      console.log('[AppStore] ✅ Devices refreshed:', allDevices.length, '(discovered:', discoveredDevices.length, ', manifests:', manifestDevices.length, ')');
      
      // Auto-select first discovered compatible device if none is selected
      // Reuse currentSelected that was already declared above
      if (!currentSelected && allDevices.length > 0) {
        // Find first device that is connected (has serialPort) and has a manifest
        const connectedDevice = allDevices.find(d => d.connected && d.serialPort && d.manifest);
        if (connectedDevice) {
          console.log('[AppStore] 🎯 Auto-selecting discovered device:', connectedDevice.id);
          get().setSelectedDevice(connectedDevice);
        } else {
          // If no connected device, select first device with manifest (for development)
          const firstManifestDevice = allDevices.find(d => d.manifest);
          if (firstManifestDevice) {
            console.log('[AppStore] 🎯 Auto-selecting first manifest device:', firstManifestDevice.id);
            get().setSelectedDevice(firstManifestDevice);
          }
        }
      }
    } catch (error) {
      console.error('[AppStore] ❌ Failed to refresh devices:', error);
    }
  },
}));

// Type declaration for window.electronAPI
declare global {
  interface Window {
    electronAPI?: {
      scanDevices: () => Promise<Device[]>;
      connectDevice: (deviceId: string) => Promise<boolean>;
      disconnectDevice: (deviceId: string) => Promise<boolean>;
      loadManifests: () => Promise<unknown[]>;
      loadManifest: (modulePath: string) => Promise<unknown>;
      getConfig: (key: string) => Promise<unknown>;
      setConfig: (key: string, value: unknown) => Promise<void>;
      onDeviceConnected: (callback: (deviceId: string) => void) => void;
      onDeviceDisconnected: (callback: (deviceId: string) => void) => void;
    };
  }
}

