import { readFile } from 'fs/promises';
import { join } from 'path';
import { createHash } from 'crypto';
import ManifestValidator from './ManifestValidator';
import type { DeviceManifest } from '../../shared/types/manifest';

export class ManifestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ManifestError';
  }
}

export class ManifestLoader {
  private manifests: Map<string, DeviceManifest> = new Map();
  private validator: ManifestValidator;

  constructor() {
    this.validator = new ManifestValidator();
  }

  async loadManifest(modulePath: string): Promise<DeviceManifest> {
    const manifestPath = join(modulePath, 'manifest.json');
    console.log(`[ManifestLoader] loadManifest() called for: ${modulePath}`);
    console.log(`[ManifestLoader] Manifest path: ${manifestPath}`);

    try {
      // 1. Read manifest file
      console.log(`[ManifestLoader] Reading manifest file...`);
      const rawManifest = await readFile(manifestPath, 'utf-8');
      console.log(`[ManifestLoader] ✅ Manifest file read, size: ${rawManifest.length} bytes`);
      
      const manifest: DeviceManifest = JSON.parse(rawManifest);
      console.log(`[ManifestLoader] ✅ Manifest parsed, device ID: ${manifest.device.id}`);

      // 2. Validate schema
      console.log(`[ManifestLoader] Validating schema...`);
      await this.validator.validateSchema(manifest);
      console.log(`[ManifestLoader] ✅ Schema validation passed`);

      // 3. Verify signature (if present)
      if (manifest.signature) {
        console.log(`[ManifestLoader] Verifying signature...`);
        const isValid = await this.verifySignature(manifest);
        (manifest as DeviceManifest & { verified: boolean }).verified = isValid;
        console.log(`[ManifestLoader] Signature verified: ${isValid}`);
      } else {
        (manifest as DeviceManifest & { verified: boolean }).verified = false;
        console.log(`[ManifestLoader] No signature present`);
      }

      // 4. Check compatibility
      console.log(`[ManifestLoader] Validating requirements...`);
      this.validator.validateRequirements(manifest);
      console.log(`[ManifestLoader] ✅ Requirements validation passed`);

      // 5. Register manifest
      this.manifests.set(manifest.device.id, manifest);
      console.log(`[ManifestLoader] ✅ Manifest registered: ${manifest.device.name} (${manifest.device.id})`);

      return manifest;
    } catch (error) {
      console.error(`[ManifestLoader] ❌ Failed to load manifest from ${modulePath}:`, error);
      if (error instanceof Error) {
        console.error(`[ManifestLoader] Error message: ${error.message}`);
        console.error(`[ManifestLoader] Error stack: ${error.stack}`);
      }
      throw new ManifestError(
        `Failed to load manifest: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  async loadAllManifests(modulesPath: string): Promise<DeviceManifest[]> {
    console.log('[ManifestLoader] ========================================');
    console.log('[ManifestLoader] loadAllManifests() called');
    console.log('[ManifestLoader] Modules path:', modulesPath);
    
    const { readdir, stat, access } = await import('fs/promises');
    const { constants } = await import('fs');
    const manifests: DeviceManifest[] = [];

    try {
      // Check if modules path exists
      console.log('[ManifestLoader] Checking if modules path exists...');
      await access(modulesPath, constants.F_OK);
      console.log('[ManifestLoader] ✅ Modules path exists:', modulesPath);
    } catch (error) {
      console.error('[ManifestLoader] ❌ Modules path does not exist:', modulesPath);
      if (error instanceof Error) {
        console.error('[ManifestLoader] Error details:', error.message);
      }
      throw new ManifestError(`Modules directory not found: ${modulesPath}`);
    }

    try {
      // Load official modules
      const officialPath = join(modulesPath, 'official');
      console.log('[ManifestLoader] Loading official modules from:', officialPath);
      try {
        await access(officialPath, constants.F_OK);
        console.log('[ManifestLoader] ✅ Official directory exists');
        
        const officialDirs = await readdir(officialPath);
        console.log('[ManifestLoader] Found official module directories:', officialDirs);
        console.log('[ManifestLoader] Total directories found:', officialDirs.length);
        
        for (const dir of officialDirs) {
          // Skip hidden files and .gitkeep
          if (dir.startsWith('.')) {
            console.log(`[ManifestLoader] ⏭️  Skipping hidden file: ${dir}`);
            continue;
          }
          
          const dirPath = join(officialPath, dir);
          console.log(`[ManifestLoader] Checking: ${dirPath}`);
          
          const stats = await stat(dirPath);
          if (stats.isDirectory()) {
            console.log(`[ManifestLoader] 📁 Directory found: ${dir}`);
            console.log(`[ManifestLoader] Loading manifest from: ${dirPath}`);
            try {
              const manifest = await this.loadManifest(dirPath);
              manifests.push(manifest);
              console.log(`[ManifestLoader] ✅ Successfully loaded manifest: ${manifest.device.name} (${manifest.device.id})`);
            } catch (error) {
              console.warn(`[ManifestLoader] ⚠️  Failed to load manifest from ${dir}:`, error);
              if (error instanceof Error) {
                console.warn(`[ManifestLoader] Error details: ${error.message}`);
              }
            }
          } else {
            console.log(`[ManifestLoader] ⏭️  Skipping non-directory: ${dir}`);
          }
        }
        
        console.log(`[ManifestLoader] Total official manifests loaded: ${manifests.length}`);
      } catch (error) {
        // Official directory might not exist yet
        console.warn('[ManifestLoader] ⚠️  Official modules directory not found:', error);
        if (error instanceof Error) {
          console.warn('[ManifestLoader] Error details:', error.message);
        }
      }

      // Load community modules
      const communityPath = join(modulesPath, 'community');
      try {
        const communityDirs = await readdir(communityPath);
        for (const dir of communityDirs) {
          const dirPath = join(communityPath, dir);
          const stats = await stat(dirPath);
          if (stats.isDirectory()) {
            try {
              const manifest = await this.loadManifest(dirPath);
              manifests.push(manifest);
            } catch (error) {
              console.warn(`Failed to load manifest from ${dir}:`, error);
            }
          }
        }
      } catch (error) {
        // Community directory might not exist yet
        console.warn('Community modules directory not found:', error);
      }

      console.log(`[ManifestLoader] ✅ Total manifests loaded: ${manifests.length}`);
      console.log('[ManifestLoader] ========================================');
      return manifests;
    } catch (error) {
      console.error('[ManifestLoader] ❌ Failed to load manifests:', error);
      if (error instanceof Error) {
        console.error('[ManifestLoader] Error message:', error.message);
        console.error('[ManifestLoader] Error stack:', error.stack);
      }
      console.log('[ManifestLoader] ========================================');
      throw new ManifestError(
        `Failed to load manifests: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  private async verifySignature(manifest: DeviceManifest): Promise<boolean> {
    const { signature } = manifest;

    if (!signature) return false;

    // Verify the manifest hasn't been tampered with
    const manifestCopy = { ...manifest };
    delete manifestCopy.signature;

    const hash = createHash('sha256')
      .update(JSON.stringify(manifestCopy))
      .digest('hex');

    // TODO: Implement full signature verification with public key
    // For now, just check hash match
    return hash === signature.hash;
  }

  getManifest(deviceId: string): DeviceManifest | undefined {
    return this.manifests.get(deviceId);
  }

  getAllManifests(): DeviceManifest[] {
    return Array.from(this.manifests.values());
  }
}

