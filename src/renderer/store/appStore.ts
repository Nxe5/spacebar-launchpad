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
      set({ navigation: navItems, activeView: navItems[0]?.id || 'overview' });
    }
  },

  setActiveView: (view) => set({ activeView: view }),

  initialize: async () => {
    if (get().initialized) return;

    try {
      // Load manifests and scan for devices
      if (window.electronAPI) {
        const manifests = await window.electronAPI.loadManifests();
        // TODO: Implement device scanning and connection
        console.log('Manifests loaded:', manifests);
      }

      set({ initialized: true });
    } catch (error) {
      console.error('Failed to initialize app:', error);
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

