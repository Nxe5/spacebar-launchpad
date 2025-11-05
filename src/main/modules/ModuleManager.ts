import { app } from 'electron';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { ManifestLoader } from '../manifest/ManifestLoader';
import { DeviceModule } from './DeviceModule';
import type { DeviceManifest } from '../../shared/types/manifest';

// Get __dirname equivalent for ES modules
const getDirname = () => {
  try {
    return dirname(fileURLToPath(import.meta.url));
  } catch {
    return process.cwd();
  }
};

export class ModuleManager {
  private loader: ManifestLoader;
  private modules: Map<string, DeviceModule> = new Map();
  private manifests: DeviceManifest[] = [];

  constructor() {
    this.loader = new ManifestLoader();
  }

  private initialized = false;

  async initialize(): Promise<void> {
    console.log('[ModuleManager] ========================================');
    console.log('[ModuleManager] initialize() called');
    console.log('[ModuleManager] Already initialized?', this.initialized);
    console.log('[ModuleManager] Current manifest count:', this.manifests.length);
    
    // Only initialize once
    if (this.initialized && this.manifests.length > 0) {
      console.log('[ModuleManager] ✅ Already initialized, returning cached manifests');
      console.log('[ModuleManager] Cached manifests:', this.manifests.map(m => `${m.device.name} (${m.device.id})`));
      console.log('[ModuleManager] ========================================');
      return;
    }

    // Get the app path - in development this is typically the project root
    const appPath = app.getAppPath();
    console.log('[ModuleManager] App path (app.getAppPath()):', appPath);
    console.log('[ModuleManager] Process CWD:', process.cwd());
    console.log('[ModuleManager] Process exec path:', process.execPath);
    
    // Try multiple possible paths
    const builtDir = getDirname();
    console.log('[ModuleManager] Built directory (from getDirname()):', builtDir);
    
    const possiblePaths = [
      join(appPath, 'modules'), // Standard path
      join(process.cwd(), 'modules'), // Current working directory
      join(builtDir, '..', '..', 'modules'), // Relative to built file
    ];
    
    console.log('[ModuleManager] Checking possible module paths:');
    possiblePaths.forEach((path, index) => {
      console.log(`  ${index + 1}. ${path}`);
    });

    let modulesPath: string | null = null;
    
    const { existsSync } = await import('fs');
    for (const path of possiblePaths) {
      const exists = existsSync(path);
      console.log(`[ModuleManager] Checking: ${path} - ${exists ? '✅ EXISTS' : '❌ NOT FOUND'}`);
      if (exists) {
        modulesPath = path;
        console.log('[ModuleManager] ✅ Found modules at:', path);
        break;
      }
    }

    if (!modulesPath) {
      console.error('[ModuleManager] ❌ Could not find modules directory!');
      console.error('[ModuleManager] Tried paths:', possiblePaths);
      console.error('[ModuleManager] This is likely a path resolution issue.');
      this.initialized = true;
      console.log('[ModuleManager] ========================================');
      return;
    }
    
    try {
      console.log('[ModuleManager] Calling loader.loadAllManifests()...');
      const startTime = Date.now();
      this.manifests = await this.loader.loadAllManifests(modulesPath);
      const loadTime = Date.now() - startTime;
      
      this.initialized = true;
      console.log(`[ModuleManager] ✅ Loaded ${this.manifests.length} device manifests in ${loadTime}ms`);
      console.log('[ModuleManager] Manifest details:');
      this.manifests.forEach((manifest, index) => {
        console.log(`  ${index + 1}. ${manifest.device.name} (${manifest.device.id})`);
        console.log(`     Type: ${manifest.device.type}`);
        console.log(`     Manufacturer: ${manifest.device.manufacturer}`);
      });
      console.log('[ModuleManager] ========================================');
    } catch (error) {
      console.error('[ModuleManager] ❌ Failed to load manifests:', error);
      if (error instanceof Error) {
        console.error('[ModuleManager] Error message:', error.message);
        console.error('[ModuleManager] Error stack:', error.stack);
      }
      this.initialized = true; // Mark as initialized even if failed to prevent retry loops
      console.log('[ModuleManager] ========================================');
    }
  }

  async loadModule(deviceId: string): Promise<DeviceModule | null> {
    if (this.modules.has(deviceId)) {
      return this.modules.get(deviceId) || null;
    }

    const manifest = this.loader.getManifest(deviceId);
    if (!manifest) {
      return null;
    }

    // Get the app path (project root in development, app path in production)
    const appPath = app.getAppPath();
    const modulesPath = join(appPath, 'modules');
    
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

