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

    try {
      // 1. Read manifest file
      const rawManifest = await readFile(manifestPath, 'utf-8');
      const manifest: DeviceManifest = JSON.parse(rawManifest);

      // 2. Validate schema
      await this.validator.validateSchema(manifest);

      // 3. Verify signature (if present)
      if (manifest.signature) {
        const isValid = await this.verifySignature(manifest);
        (manifest as DeviceManifest & { verified: boolean }).verified = isValid;
      } else {
        (manifest as DeviceManifest & { verified: boolean }).verified = false;
      }

      // 4. Check compatibility
      this.validator.validateRequirements(manifest);

      // 5. Register manifest
      this.manifests.set(manifest.device.id, manifest);

      return manifest;
    } catch (error) {
      throw new ManifestError(
        `Failed to load manifest: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  async loadAllManifests(modulesPath: string): Promise<DeviceManifest[]> {
    const { readdir, stat } = await import('fs/promises');
    const manifests: DeviceManifest[] = [];

    try {
      // Load official modules
      const officialPath = join(modulesPath, 'official');
      try {
        const officialDirs = await readdir(officialPath);
        for (const dir of officialDirs) {
          const dirPath = join(officialPath, dir);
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
        // Official directory might not exist yet
        console.warn('Official modules directory not found:', error);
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

      return manifests;
    } catch (error) {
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

