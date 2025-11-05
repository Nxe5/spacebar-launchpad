import { app } from 'electron';
import { join } from 'path';
import ManifestLoader from '../manifest/ManifestLoader';
import DeviceModule from './DeviceModule';
import type { DeviceManifest } from '../../shared/types/manifest';

export class ModuleManager {
  private loader: ManifestLoader;
  private modules: Map<string, DeviceModule> = new Map();
  private manifests: DeviceManifest[] = [];

  constructor() {
    this.loader = new ManifestLoader();
  }

  async initialize(): Promise<void> {
    // In development, use the project root. In production, use app.getAppPath()
    const modulesPath =
      process.env.NODE_ENV === 'development'
        ? join(app.getAppPath(), '..', 'modules')
        : join(app.getAppPath(), 'modules');
    this.manifests = await this.loader.loadAllManifests(modulesPath);
    console.log(`Loaded ${this.manifests.length} device manifests`);
  }

  async loadModule(deviceId: string): Promise<DeviceModule | null> {
    if (this.modules.has(deviceId)) {
      return this.modules.get(deviceId) || null;
    }

    const manifest = this.loader.getManifest(deviceId);
    if (!manifest) {
      return null;
    }

    // In development, use the project root. In production, use app.getAppPath()
    const modulesPath =
      process.env.NODE_ENV === 'development'
        ? join(app.getAppPath(), '..', 'modules')
        : join(app.getAppPath(), 'modules');
    
    // Determine if it's official or community
    const officialPath = join(modulesPath, 'official', deviceId);
    const communityPath = join(modulesPath, 'community', deviceId);
    
    const { existsSync } = await import('fs');
    const modulePath = existsSync(officialPath) ? officialPath : communityPath;

    const deviceModule = new DeviceModule(manifest, modulePath);
    await deviceModule.initialize();
    
    this.modules.set(deviceId, deviceModule);
    return deviceModule;
  }

  getManifests(): DeviceManifest[] {
    return this.manifests;
  }

  getModule(deviceId: string): DeviceModule | undefined {
    return this.modules.get(deviceId);
  }

  async unloadModule(deviceId: string): Promise<void> {
    const module = this.modules.get(deviceId);
    if (module) {
      await module.cleanup();
      this.modules.delete(deviceId);
    }
  }
}

