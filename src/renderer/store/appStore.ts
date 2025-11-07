import { create } from 'zustand';

export interface Device {
  id: string;
  name: string;
  type: string;
  connected: boolean;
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
  setSelectedDevice: (device) => {
    set({ selectedDevice: device });
    // Update navigation when device changes
    if (device?.manifest) {
      const manifest = device.manifest as { ui?: { navigation?: NavigationItem[] } };
      const navItems = manifest.ui?.navigation || [];
      // Sort navigation items by order
      const sortedNavItems = [...navItems].sort((a, b) => {
        const aOrder = (a as { order?: number }).order ?? 999;
        const bOrder = (b as { order?: number }).order ?? 999;
        return aOrder - bOrder;
      });
      set({ navigation: sortedNavItems, activeView: sortedNavItems[0]?.id || 'overview' });
    } else {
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

    try {
      console.log('[AppStore] 🚀 Initializing app...');
      console.log('[AppStore] 📡 electronAPI available:', !!window.electronAPI);
      console.log('[AppStore] 🔍 window.electronAPI methods:', window.electronAPI ? Object.keys(window.electronAPI) : 'N/A');
      console.log('[AppStore] window object:', typeof window);
      console.log('[AppStore] window.electronAPI type:', typeof window.electronAPI);

      // Load manifests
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
          console.log('[AppStore] 📋 Calling window.electronAPI.loadManifests()...');
          const startTime = Date.now();
          manifests = await window.electronAPI.loadManifests();
          const loadTime = Date.now() - startTime;
          console.log(`[AppStore] ✅ Manifests loaded from IPC in ${loadTime}ms`);
          console.log('[AppStore] 📊 Manifest raw result:', manifests);
          console.log('[AppStore] 📊 Manifest count:', Array.isArray(manifests) ? manifests.length : 'Not an array');
          console.log('[AppStore] 📊 Manifest type:', typeof manifests);
          console.log('[AppStore] 📊 Is array?', Array.isArray(manifests));
          
          if (Array.isArray(manifests)) {
            console.log('[AppStore] 📊 Manifest details:');
            manifests.forEach((m, i) => {
              console.log(`  ${i + 1}. Type: ${typeof m}`, m);
            });
          }
        } catch (error) {
          console.error('[AppStore] ❌ Error loading manifests:', error);
          if (error instanceof Error) {
            console.error('[AppStore] Error message:', error.message);
            console.error('[AppStore] Error stack:', error.stack);
          }
        }
      } else {
        console.warn('[AppStore] ⚠️  electronAPI not available!');
        console.warn('[AppStore] This means the preload script did not load correctly.');
      }

      // Simulate minimum loading time for smooth UX
      console.log('[AppStore] Waiting 500ms for smooth UX...');
      await new Promise(resolve => setTimeout(resolve, 500));

      // DEV FALLBACK: If no manifests loaded, use built-in simulated devices
      if (!Array.isArray(manifests) || manifests.length === 0) {
        console.warn('[AppStore] ⚠️  No manifests loaded. Using development fallback devices.');
        manifests = fallbackManifests;
      }

      // Convert manifests to devices for the dropdown
      console.log('[AppStore] 🔄 Converting manifests to devices...');
      console.log('[AppStore] Manifests before filter:', manifests);
      
      const devices: Device[] = Array.isArray(manifests)
        ? manifests
            .filter((manifest): manifest is { device: { id: string; name: string; type: string } } => {
              const isValid = (
                manifest !== null &&
                typeof manifest === 'object' &&
                'device' in manifest &&
                typeof (manifest as { device?: unknown }).device === 'object' &&
                (manifest as { device: { id?: unknown; name?: unknown; type?: unknown } }).device?.id !== undefined
              );
              if (!isValid) {
                console.warn('[AppStore] ⚠️  Filtered out invalid manifest:', manifest);
              }
              return isValid;
            })
            .map((manifest) => {
              const device = {
                id: manifest.device.id,
                name: manifest.device.name,
                type: manifest.device.type,
                connected: false,
                manifest: manifest,
              };
              console.log(`[AppStore] ✅ Converted to device: ${device.name} (${device.id})`);
              return device;
            })
        : [];

      console.log('[AppStore] 🔄 Converted devices:', devices);
      console.log('[AppStore] 📱 Total devices:', devices.length);
      devices.forEach((device, index) => {
        console.log(`[AppStore]   ${index + 1}. ${device.name} (${device.id}) - Type: ${device.type}`);
      });

      // Set devices in store
      console.log('[AppStore] 📝 Setting devices in store...');
      set({ connectedDevices: devices });
      console.log('[AppStore] ✅ Devices set in store');
      console.log('[AppStore] Store state after update:', {
        deviceCount: get().connectedDevices.length,
        devices: get().connectedDevices.map(d => `${d.name} (${d.id})`)
      });

      set({ initialized: true });
      console.log('[AppStore] ✅ Initialization complete');
      console.log('[AppStore] ========================================');
    } catch (error) {
      console.error('[AppStore] ❌ Failed to initialize app:', error);
      if (error instanceof Error) {
        console.error('[AppStore] Error message:', error.message);
        console.error('[AppStore] Error stack:', error.stack);
      }
      // Still set initialized to true to show error state
      set({ initialized: true });
      console.log('[AppStore] ========================================');
    }
  },

  refreshDevices: async () => {
    console.log('[AppStore] 🔄 Refreshing devices...');
    try {
      // Reset devices list
      set({ connectedDevices: [] });
      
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
        manifests = fallbackManifests;
      }

      // Convert manifests to devices
      const devices: Device[] = Array.isArray(manifests)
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
            .map((manifest) => ({
              id: manifest.device.id,
              name: manifest.device.name,
              type: manifest.device.type,
              connected: false,
              manifest: manifest,
            }))
        : [];

      set({ connectedDevices: devices });
      console.log('[AppStore] ✅ Devices refreshed:', devices.length);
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

