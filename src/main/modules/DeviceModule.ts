import { join } from 'path';
import type { DeviceManifest } from '../../shared/types/manifest';

export interface DeviceConnection {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  send(data: unknown): Promise<void>;
  receive(): Promise<unknown>;
  isConnected(): boolean;
}

export class DeviceModule {
  public manifest: DeviceManifest;
  public modulePath: string;
  public connection: DeviceConnection | null = null;
  // @ts-ignore - Reserved for future use
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private instance: unknown = null;
  private components: Map<string, unknown> = new Map();

  constructor(manifest: DeviceManifest, modulePath: string) {
    this.manifest = manifest;
    this.modulePath = modulePath;
  }

  async initialize(): Promise<void> {
    // Load entry point
    // TODO: Implement dynamic module loading
    // For now, just store the path
    console.log('Initializing device module:', this.manifest.device.id);
    console.log('Entry point:', join(this.modulePath, this.manifest.module.entryPoint));

    // Load UI components
    if (this.manifest.ui?.navigation) {
      for (const nav of this.manifest.ui.navigation) {
        if (nav.enabled !== false && nav.component) {
          // TODO: Load component dynamically
          console.log('Component:', join(this.modulePath, nav.component));
        }
      }
    }
  }

  async initializeConnection(): Promise<void> {
    const { connection } = this.manifest;

    for (const type of connection.types) {
      try {
        if (type === 'serial') {
          // TODO: Implement SerialConnection
          console.log('Serial connection not yet implemented');
        } else if (type === 'usb-hid') {
          // TODO: Implement USBHIDConnection
          console.log('USB HID connection not yet implemented');
        }
        break;
      } catch (error) {
        console.warn(`Failed to connect via ${type}:`, error);
      }
    }
  }

  async cleanup(): Promise<void> {
    if (this.connection?.isConnected()) {
      await this.connection.disconnect();
    }
    this.components.clear();
  }

  getComponent(componentId: string): unknown {
    return this.components.get(componentId);
  }
}

