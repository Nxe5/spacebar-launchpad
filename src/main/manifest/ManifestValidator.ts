import { gte, lte } from 'semver';
import type { DeviceManifest } from '../../shared/types/manifest';

const APP_VERSION = '1.0.0'; // TODO: Get from package.json

export class ValidationError extends Error {
  constructor(message: string, public errors?: unknown[]) {
    super(message);
    this.name = 'ValidationError';
  }
}

export default class ManifestValidator {
  async validateSchema(manifest: DeviceManifest): Promise<void> {
    // Basic required fields validation
    if (!manifest.manifestVersion) {
      throw new ValidationError('Missing required field: manifestVersion');
    }

    if (!manifest.device) {
      throw new ValidationError('Missing required field: device');
    }

    if (!manifest.device.id) {
      throw new ValidationError('Missing required field: device.id');
    }

    if (!manifest.device.name) {
      throw new ValidationError('Missing required field: device.name');
    }

    if (!manifest.module) {
      throw new ValidationError('Missing required field: module');
    }

    if (!manifest.module.version) {
      throw new ValidationError('Missing required field: module.version');
    }

    if (!manifest.module.entryPoint) {
      throw new ValidationError('Missing required field: module.entryPoint');
    }

    if (!manifest.connection) {
      throw new ValidationError('Missing required field: connection');
    }

    if (!manifest.connection.types || manifest.connection.types.length === 0) {
      throw new ValidationError('Missing required field: connection.types');
    }

    // TODO: Add full JSON schema validation using Ajv
    // For now, basic validation is sufficient
  }

  validateRequirements(manifest: DeviceManifest): void {
    const { requirements } = manifest;

    if (!requirements) return;

    // Check app version
    if (requirements.app?.minVersion) {
      if (!gte(APP_VERSION, requirements.app.minVersion)) {
        throw new ValidationError(
          `App version ${APP_VERSION} is below minimum ${requirements.app.minVersion}`
        );
      }
    }

    if (requirements.app?.maxVersion) {
      if (!lte(APP_VERSION, requirements.app.maxVersion)) {
        throw new ValidationError(
          `App version ${APP_VERSION} is above maximum ${requirements.app.maxVersion}`
        );
      }
    }

    // Check OS compatibility
    const platform = process.platform;
    if (requirements.os) {
      if (platform === 'win32' && requirements.os.windows) {
        // TODO: Implement Windows version check
      } else if (platform === 'darwin' && requirements.os.macos) {
        // TODO: Implement macOS version check
      } else if (platform === 'linux' && requirements.os.linux) {
        // TODO: Implement Linux kernel version check
      }
    }

    // Check runtime requirements
    if (requirements.runtime) {
      if (requirements.runtime.node) {
        const nodeVersion = process.version.replace('v', '');
        if (!gte(nodeVersion, requirements.runtime.node)) {
          throw new ValidationError(
            `Node version ${nodeVersion} is below minimum ${requirements.runtime.node}`
          );
        }
      }

      if (requirements.runtime.electron) {
        const electronVersion = process.versions.electron;
        if (!gte(electronVersion, requirements.runtime.electron)) {
          throw new ValidationError(
            `Electron version ${electronVersion} is below minimum ${requirements.runtime.electron}`
          );
        }
      }
    }
  }
}

