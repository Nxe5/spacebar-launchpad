/**
 * Auto-update service for Electron application
 * Uses electron-updater to check for and install updates
 */

import { autoUpdater } from 'electron-updater';
import { app } from 'electron';
import { EventEmitter } from 'events';

export interface UpdateInfo {
  version: string;
  releaseDate: string;
  releaseNotes?: string;
  downloadProgress?: number;
}

export class UpdateService extends EventEmitter {
  private static instance: UpdateService;
  private updateCheckInterval: NodeJS.Timeout | null = null;
  private checkIntervalMs = 4 * 60 * 60 * 1000; // 4 hours

  private constructor() {
    super();
    this.setupAutoUpdater();
  }

  static getInstance(): UpdateService {
    if (!UpdateService.instance) {
      UpdateService.instance = new UpdateService();
    }
    return UpdateService.instance;
  }

  private setupAutoUpdater(): void {
    // Configure auto-updater
    autoUpdater.autoDownload = false; // Don't auto-download, let user decide
    autoUpdater.autoInstallOnAppQuit = true; // Install on quit after download

    // Set update server - Configure one of these options:
    
    // Option 1: GitHub Releases (recommended for open source)
    // 
    // To enable updates, uncomment and configure with your GitHub repo:
    // 
    // Example: If your GitHub repo is https://github.com/spacebar-labs/spacebar-launchpad
    // Then configure:
    //   owner: 'spacebar-labs'
    //   repo: 'spacebar-launchpad'
    //
    // Requirements:
    // 1. Create releases on GitHub (e.g., v1.0.1, v1.0.2)
    // 2. Upload installers (.dmg for macOS, .exe for Windows, .AppImage for Linux)
    // 3. The release tag version must be higher than package.json version
    //
    // Uncomment and configure:
    // autoUpdater.setFeedURL({
    //   provider: 'github',
    //   owner: 'your-github-username-or-org',  // e.g., 'spacebar-labs'
    //   repo: 'spacebar-launchpad',             // Your repository name
    //   private: false,                         // Set to true if private repo
    // });

    // Option 2: Custom update server (JSON feed)
    // You need to host a JSON file with this structure:
    // {
    //   "version": "1.0.1",
    //   "releaseDate": "2024-01-15T00:00:00.000Z",
    //   "releaseNotes": "Bug fixes and improvements",
    //   "url": "https://your-server.com/releases/1.0.1",
    //   "files": [
    //     {
    //       "url": "https://your-server.com/releases/1.0.1/spacebar-launchpad-1.0.1.dmg",
    //       "sha512": "...",
    //       "size": 12345678
    //     }
    //   ]
    // }
    // Uncomment and configure:
    // autoUpdater.setFeedURL({
    //   url: 'https://your-server.com/updates/latest.json',
    // });

    // Option 3: Generic provider (for custom update servers)
    // autoUpdater.setFeedURL({
    //   provider: 'generic',
    //   url: 'https://your-update-server.com/updates',
    // });

    // Note: electron-updater will automatically:
    // - Check the current version from package.json
    // - Compare with the latest version from the update server
    // - Use semantic versioning (semver) to determine if update is available
    // - Download the appropriate file for the user's platform (macOS/Windows/Linux)

    // Event handlers
    autoUpdater.on('checking-for-update', () => {
      console.log('[UpdateService] Checking for updates...');
      this.emit('checking-for-update');
    });

    autoUpdater.on('update-available', (info) => {
      console.log('[UpdateService] Update available:', info.version);
      let releaseDate: string;
      if (typeof info.releaseDate === 'string') {
        releaseDate = info.releaseDate;
      } else if (info.releaseDate && typeof info.releaseDate === 'object' && 'toISOString' in info.releaseDate) {
        releaseDate = (info.releaseDate as Date).toISOString();
      } else {
        releaseDate = new Date().toISOString();
      }
      this.emit('update-available', {
        version: info.version,
        releaseDate,
        releaseNotes: info.releaseNotes,
      } as UpdateInfo);
    });

    autoUpdater.on('update-not-available', (info) => {
      console.log('[UpdateService] No update available. Current version:', info.version);
      this.emit('update-not-available', {
        version: info.version,
        releaseDate: new Date().toISOString(),
      } as UpdateInfo);
    });

    autoUpdater.on('error', (error) => {
      console.error('[UpdateService] Update error:', error);
      this.emit('error', error);
    });

    autoUpdater.on('download-progress', (progress) => {
      console.log('[UpdateService] Download progress:', progress.percent);
      this.emit('download-progress', {
        version: autoUpdater.currentVersion.version,
        downloadProgress: progress.percent,
      } as UpdateInfo);
    });

    autoUpdater.on('update-downloaded', (info) => {
      console.log('[UpdateService] Update downloaded:', info.version);
      let releaseDate: string;
      if (typeof info.releaseDate === 'string') {
        releaseDate = info.releaseDate;
      } else if (info.releaseDate && typeof info.releaseDate === 'object' && 'toISOString' in info.releaseDate) {
        releaseDate = (info.releaseDate as Date).toISOString();
      } else {
        releaseDate = new Date().toISOString();
      }
      this.emit('update-downloaded', {
        version: info.version,
        releaseDate,
        releaseNotes: info.releaseNotes,
      } as UpdateInfo);
    });
  }

  /**
   * Check for updates manually
   */
  async checkForUpdates(): Promise<{ success: boolean; updateInfo?: UpdateInfo; error?: string }> {
    try {
      console.log('[UpdateService] Manual update check initiated');
      await autoUpdater.checkForUpdates();
      return { success: true };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[UpdateService] Error checking for updates:', errorMsg);
      return { success: false, error: errorMsg };
    }
  }

  /**
   * Download the available update
   */
  async downloadUpdate(): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('[UpdateService] Downloading update...');
      await autoUpdater.downloadUpdate();
      return { success: true };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[UpdateService] Error downloading update:', errorMsg);
      return { success: false, error: errorMsg };
    }
  }

  /**
   * Install the downloaded update and restart the app
   */
  async installUpdate(): Promise<{ success: boolean; error?: string }> {
    try {
      console.log('[UpdateService] Installing update and restarting...');
      autoUpdater.quitAndInstall(false, true); // Don't force quit, wait for app to close gracefully
      return { success: true };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[UpdateService] Error installing update:', errorMsg);
      return { success: false, error: errorMsg };
    }
  }

  /**
   * Get current app version
   */
  getCurrentVersion(): string {
    return app.getVersion();
  }

  /**
   * Start automatic update checking at intervals
   */
  startAutoCheck(): void {
    if (this.updateCheckInterval) {
      return; // Already started
    }

    console.log(`[UpdateService] Starting automatic update checks (every ${this.checkIntervalMs / 1000 / 60} minutes)`);
    
    // Check immediately on start
    this.checkForUpdates().catch(console.error);

    // Then check at intervals
    this.updateCheckInterval = setInterval(() => {
      this.checkForUpdates().catch(console.error);
    }, this.checkIntervalMs);
  }

  /**
   * Stop automatic update checking
   */
  stopAutoCheck(): void {
    if (this.updateCheckInterval) {
      clearInterval(this.updateCheckInterval);
      this.updateCheckInterval = null;
      console.log('[UpdateService] Stopped automatic update checks');
    }
  }

  /**
   * Set the check interval (in milliseconds)
   */
  setCheckInterval(intervalMs: number): void {
    this.checkIntervalMs = intervalMs;
    if (this.updateCheckInterval) {
      this.stopAutoCheck();
      this.startAutoCheck();
    }
  }
}

