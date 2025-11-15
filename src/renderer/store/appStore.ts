import { create } from 'zustand';

export interface Device {
  id: string;
  name: string;
  type: string;
  connected: boolean;
  serialPort?: string;
  ip?: string;
  status?: 'connected' | 'disconnected' | 'connecting' | 'error' | 'unresponsive';
  lastSeen?: number;
  capabilities?: {
    serial?: boolean;
    wifi?: boolean;
    [key: string]: any;
  };
  manifest?: unknown;
}

/**
 * Get fallback manifests for development
 */
function getFallbackManifests(): unknown[] {
  return [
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
}

/**
 * Convert manifests to Device objects
 */
function manifestsToDevices(manifests: unknown[]): Device[] {
  return manifests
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
}

/**
 * Merge discovered devices with manifest devices
 * Preserves connection state of currently selected device
 */
function mergeDevices(
  discoveredDevices: Device[],
  manifestDevices: Device[],
  currentSelected: Device | null
): Device[] {
  const allDevices: Device[] = [];
  const discoveredIds = new Set(discoveredDevices.map(d => d.id));
  const manifestMap = new Map(manifestDevices.map(m => [m.id, m]));
  
  // Process discovered devices - merge with manifest if available
  discoveredDevices.forEach(discoveredDevice => {
    const manifestDevice = manifestMap.get(discoveredDevice.id);
    if (manifestDevice) {
      const isSelected = currentSelected?.id === discoveredDevice.id;
      allDevices.push({
        ...discoveredDevice,
        manifest: manifestDevice.manifest,
        capabilities: {
          ...manifestDevice.capabilities,
          ...discoveredDevice.capabilities,
        },
        // Preserve connection state if this is the selected device
        connected: isSelected ? currentSelected.connected : discoveredDevice.connected,
        serialPort: isSelected && currentSelected.serialPort ? currentSelected.serialPort : discoveredDevice.serialPort,
      });
    } else {
      allDevices.push(discoveredDevice);
    }
  });
  
  // Add manifest devices that weren't discovered
  manifestDevices.forEach(manifestDevice => {
    if (!discoveredIds.has(manifestDevice.id)) {
      const isSelected = currentSelected?.id === manifestDevice.id;
      allDevices.push({
        ...manifestDevice,
        connected: isSelected ? currentSelected.connected : false,
        serialPort: isSelected ? currentSelected.serialPort : undefined,
      });
    }
  });
  
  return allDevices;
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

  // Config loading state (track which configs are loaded per device)
  configLoadedState: Map<string, Set<string>>; // deviceId -> Set of loaded config types
  markConfigLoaded: (deviceId: string, configType: string) => void;
  markConfigUnloaded: (deviceId: string, configType: string) => void;
  isConfigLoaded: (deviceId: string, configType: string) => boolean;
  clearConfigState: (deviceId: string) => void;
}

export const useAppStore = create<AppState>((set, get) => ({
  // Initial state
  connectedDevices: [],
  selectedDevice: null,
  navigation: [],
  activeView: 'overview',
  initialized: false,
  configLoadedState: new Map<string, Set<string>>(),

  // Actions
  setSelectedDevice: async (device) => {
    // Store the original device with manifest before any updates
    const deviceWithManifest = device;
    
    // If device doesn't have manifest, try to find it from connectedDevices
    let deviceWithManifestFromStore = device;
    if (device && !device.manifest) {
      const allDevices = get().connectedDevices;
      const deviceFromStore = allDevices.find(d => d.id === device.id);
      if (deviceFromStore?.manifest) {
        deviceWithManifestFromStore = { ...device, manifest: deviceFromStore.manifest };
        console.log('[AppStore] Found manifest for device from store:', device.id);
      }
    }
    
    set({ selectedDevice: deviceWithManifestFromStore });
    
    // Try to automatically connect if device has a serial port or is a serial-capable device
    let updatedDevice = deviceWithManifestFromStore;
    if (deviceWithManifestFromStore && (deviceWithManifestFromStore.serialPort || deviceWithManifestFromStore.capabilities?.serial)) {
      // Device already has a serial port assigned, mark as connected
      if (deviceWithManifestFromStore.serialPort) {
        updatedDevice = { 
          ...deviceWithManifestFromStore, 
          connected: true,
          manifest: deviceWithManifestFromStore.manifest // Preserve manifest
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
                const deviceIdLower = deviceWithManifestFromStore.id.toLowerCase();
                const dIdLower = (d.id || '').toLowerCase();
                const dModelLower = (d.model || '').toLowerCase();
                return (dIdLower === deviceIdLower || dModelLower === deviceIdLower) && d.serialPort;
              });
              
              if (matchingSerialDevice) {
                updatedDevice = { 
                  ...deviceWithManifestFromStore, 
                  serialPort: matchingSerialDevice.serialPort,
                  connected: true,
                  capabilities: { ...deviceWithManifestFromStore.capabilities, serial: true },
                  manifest: deviceWithManifestFromStore.manifest // Preserve manifest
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
    const deviceForNav = updatedDevice || deviceWithManifestFromStore || deviceWithManifest;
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

  // Config loading state management
  markConfigLoaded: (deviceId: string, configType: string) => {
    const state = get().configLoadedState;
    if (!state.has(deviceId)) {
      state.set(deviceId, new Set());
    }
    state.get(deviceId)!.add(configType);
    set({ configLoadedState: new Map(state) });
  },

  markConfigUnloaded: (deviceId: string, configType: string) => {
    const state = get().configLoadedState;
    if (state.has(deviceId)) {
      state.get(deviceId)!.delete(configType);
      set({ configLoadedState: new Map(state) });
    }
  },

  isConfigLoaded: (deviceId: string, configType: string) => {
    const state = get().configLoadedState;
    return state.get(deviceId)?.has(configType) ?? false;
  },

  clearConfigState: (deviceId: string) => {
    const state = get().configLoadedState;
    state.delete(deviceId);
    set({ configLoadedState: new Map(state) });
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

    // Show UI immediately with fallback manifests
    const fallbackManifests = getFallbackManifests();
    const manifestDevices = manifestsToDevices(fallbackManifests);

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
          manifests = getFallbackManifests();
        }

        // Convert manifests to devices
        const updatedManifestDevices = manifestsToDevices(manifests);

        // Merge discovered devices with manifest devices
        const currentSelected = get().selectedDevice;
        const allDevices = mergeDevices(discoveredDevices, updatedManifestDevices, currentSelected);

        // Update devices in store
        set({ connectedDevices: allDevices });
        console.log('[AppStore] ✅ Background update complete:', allDevices.length, 'devices');
        
        // Auto-select first discovered compatible device if none is selected
        // Only auto-select if device has a serial port (actual connection)
        if (!currentSelected && allDevices.length > 0) {
          // Find first device that has a serial port AND a manifest (actual connected device)
          const connectedDevice = allDevices.find(d => d.serialPort && d.manifest);
          if (connectedDevice) {
            console.log('[AppStore] 🎯 Auto-selecting discovered device with port:', connectedDevice.id, connectedDevice.serialPort);
            get().setSelectedDevice(connectedDevice);
          }
          // Don't auto-select manifest-only devices (no port = not actually connected)
        }
      } catch (error) {
        console.error('[AppStore] ❌ Background update failed:', error);
      }
    })();
  },

  refreshDevices: async () => {
    console.log('[AppStore] 🔄 Refreshing devices...');
    try {
      const currentSelected = get().selectedDevice;
      
      // Step 1: Full discovery - scan ALL ports and use IDENTIFY to find compatible devices
      // This ensures we find devices even on non-default ports
      let discoveredDevices: Device[] = [];
      if (window.electronAPI?.macropad?.discover) {
        try {
          console.log('[AppStore] 🔍 Performing full device scan (all ports with IDENTIFY)...');
          const result = await window.electronAPI.macropad.discover();
          if (result.success && Array.isArray(result.devices)) {
            // Convert discovered devices to our Device format
            const allDiscovered = result.devices.map((d: any) => ({
              id: d.id || d.serialPort || d.ip || 'unknown',
              name: d.name || 'Unknown Device',
              type: d.type || 'unknown',
              connected: d.status === 'connected' || d.connected || false,
              serialPort: d.serialPort,
              capabilities: d.capabilities || { serial: !!d.serialPort },
              manifest: d.manifest,
              status: d.status || 'connected',
              lastSeen: d.lastSeen || Date.now(),
            }));

            discoveredDevices = allDiscovered;
            console.log('[AppStore] ✅ Discovered', discoveredDevices.length, 'compatible devices via IDENTIFY');
            
            // Auto-connect to the first compatible device found
            if (discoveredDevices.length > 0 && !currentSelected) {
              // Find the first device with a serial port that responded to IDENTIFY
              const firstCompatible = discoveredDevices.find(d => 
                d.serialPort && 
                (d.status === 'connected' || d.connected) &&
                d.capabilities?.serial
              );
              
              if (firstCompatible) {
                console.log('[AppStore] 🎯 Auto-connecting to first compatible device:', firstCompatible.name, firstCompatible.serialPort);
                // The port is already auto-assigned by the discover handler
                // Just select the device
                get().setSelectedDevice(firstCompatible);
              }
            }
          }
        } catch (error) {
          console.error('[AppStore] ❌ Error discovering devices:', error);
        }
      }
      
      // Step 2: Verify existing devices that weren't in the new discovery
      const existingDevices = get().connectedDevices;
      const verifiedDevices: Device[] = [];
      const discoveredPorts = new Set(discoveredDevices.filter(d => d.serialPort).map(d => d.serialPort!));

      // Check existing serial devices with quick PING (if they weren't rediscovered)
      // Only ping devices that were previously connected and aren't in the new discovery
      const pingPromises = existingDevices
        .filter(device => device.serialPort && !discoveredPorts.has(device.serialPort))
        .map(async (device) => {
          try {
            const isAlive = await window.electronAPI.macropad.pingDevice(device.serialPort!);
            if (isAlive) {
              return { ...device, status: 'connected' as const, lastSeen: Date.now() };
            } else {
              console.warn(`[AppStore] Device ${device.id} failed PING, marking as disconnected`);
              return { ...device, status: 'disconnected' as const };
            }
          } catch (error) {
            console.warn(`[AppStore] Error pinging device ${device.id}:`, error);
            return { ...device, status: 'error' as const };
          }
        });

      // Wait for all pings in parallel
      const pingResults = await Promise.allSettled(pingPromises);
      for (const result of pingResults) {
        if (result.status === 'fulfilled') {
          verifiedDevices.push(result.value);
        }
      }

      // Keep devices that were already discovered (no need to verify again)
      // Keep WiFi devices as-is (can't ping them directly)
      for (const device of existingDevices) {
        if (device.serialPort && discoveredPorts.has(device.serialPort)) {
          // Already in discoveredDevices, skip
          continue;
        } else if (!device.serialPort) {
          // WiFi device, keep as-is
          verifiedDevices.push(device);
        }
        // Devices with serialPort that weren't discovered and weren't pinged are skipped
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
        manifests = getFallbackManifests();
      }

      // Convert manifests to devices
      const manifestDevices = manifestsToDevices(manifests);

      // Step 3: Merge all device lists (verified + new discovered + manifests)
      const allDevices = mergeDevices([...verifiedDevices, ...discoveredDevices], manifestDevices, currentSelected);

      set({ connectedDevices: allDevices });
      console.log('[AppStore] ✅ Devices refreshed:', allDevices.length, '(verified:', verifiedDevices.length, ', discovered:', discoveredDevices.length, ', manifests:', manifestDevices.length, ')');
      
      // Auto-select and connect to first compatible device if none is selected
      // This happens after merge so we have the complete device list with manifests
      if (!currentSelected && allDevices.length > 0) {
        // Prefer devices that responded to IDENTIFY and have serial ports
        const firstCompatible = allDevices.find(d =>
          d.serialPort && 
          (d.status === 'connected' || d.connected) &&
          d.capabilities?.serial
        );

        if (firstCompatible) {
          console.log('[AppStore] 🎯 Auto-selecting and connecting to first compatible device:', firstCompatible.name, firstCompatible.serialPort);
          // Ensure the device is marked as connected
          const connectedDevice = {
            ...firstCompatible,
            connected: true,
            status: 'connected' as const,
          };
          get().setSelectedDevice(connectedDevice);
        } else {
          // Fallback: try WiFi devices
          const firstWiFi = allDevices.find(d => !d.serialPort && d.capabilities?.wifi);
          if (firstWiFi) {
            console.log('[AppStore] 🎯 Auto-selecting WiFi device:', firstWiFi.name);
            get().setSelectedDevice(firstWiFi);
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

