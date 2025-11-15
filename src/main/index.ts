import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { join } from 'path';
import { existsSync, statSync } from 'fs';
import { ModuleManager } from './modules/ModuleManager';
import { ConfigManager, type AppConfig } from './config/ConfigManager';
import { setupMacropadHandlers } from './ipc/macropadHandlers';
import { UpdateService } from './services/UpdateService';

// Keep a global reference of the window object
let mainWindow: BrowserWindow | null = null;
const moduleManager = new ModuleManager();
const configManager = new ConfigManager();

function createWindow(): void {
  // Get the preload path - use app.getAppPath() which is available after app is ready
  const appPath = app.getAppPath();
  const preloadPath = process.env.NODE_ENV === 'development'
    ? join(appPath, 'src/preload/preload.cjs')
    : join(appPath, 'dist-electron/preload/index.cjs');

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: true,
    titleBarStyle: 'default',
    webPreferences: {
      preload: preloadPath,
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  // Log preload path for debugging
  console.log('[Main] Preload script path:', preloadPath);
  if (existsSync(preloadPath)) {
    console.log('[Main] Preload script exists');
    const stats = statSync(preloadPath);
    console.log('[Main] Preload script size:', stats.size, 'bytes');
    console.log('[Main] Preload script modified:', stats.mtime);
  } else {
    console.error('[Main] Preload script NOT FOUND at:', preloadPath);
  }

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    // In development, load from Vite dev server
    const VITE_DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
    mainWindow.loadURL(VITE_DEV_SERVER_URL);
    // Open DevTools for debugging
    mainWindow.webContents.openDevTools();
  } else {
    // In production, load from built files
    const appPath = app.getAppPath();
    mainWindow.loadFile(join(appPath, 'dist/renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupIpcHandlers(): void {
  console.log('[Main] Setting up IPC handlers...');
  
  // Manifest handlers
  ipcMain.handle('manifest:loadAll', async () => {
    try {
      console.log('[IPC] ========================================');
      console.log('[IPC] manifest:loadAll called');
      console.log('[IPC] Starting moduleManager.initialize()...');
      
      const startTime = Date.now();
      await moduleManager.initialize();
      const initTime = Date.now() - startTime;
      console.log(`[IPC] ModuleManager initialized in ${initTime}ms`);
      
      const manifests = moduleManager.getManifests();
      console.log('[IPC] Retrieved manifests from ModuleManager:', manifests.length);
      console.log('[IPC] Manifest details:');
      manifests.forEach((manifest, index) => {
        console.log(`  ${index + 1}. ${manifest.device.name} (${manifest.device.id}) - Type: ${manifest.device.type}`);
      });
      
      console.log('[IPC] Returning manifests to renderer...');
      console.log('[IPC] ========================================');
      return manifests;
    } catch (error) {
      console.error('[IPC] ❌ Failed to load manifests:', error);
      if (error instanceof Error) {
        console.error('[IPC] Error stack:', error.stack);
      }
      return [];
    }
  });

  ipcMain.handle('manifest:load', async (_event, modulePath: string) => {
    try {
      const { ManifestLoader } = await import('./manifest/ManifestLoader');
      const loader = new ManifestLoader();
      return await loader.loadManifest(modulePath);
    } catch (error) {
      console.error('Failed to load manifest:', error);
      throw error;
    }
  });

  // Device handlers (placeholder for now)
  ipcMain.handle('device:scan', async () => {
    // TODO: Implement device scanning
    return [];
  });

  ipcMain.handle('device:connect', async (_event, deviceId: string) => {
    // TODO: Implement device connection
    console.log('Connecting to device:', deviceId);
    return true;
  });

  ipcMain.handle('device:disconnect', async (_event, deviceId: string) => {
    // TODO: Implement device disconnection
    console.log('Disconnecting device:', deviceId);
    return true;
  });

  // Configuration handlers
  ipcMain.handle('config:get', (_event, key: string) => {
    return configManager.get(key as keyof AppConfig);
  });

  ipcMain.handle('config:set', (_event, key: string, value: unknown) => {
    const configKey = key as keyof AppConfig;
    configManager.set(configKey, value as AppConfig[typeof configKey]);
  });

  // Open external URL in default browser
  ipcMain.handle('openExternal', async (_event, url: string) => {
    try {
      await shell.openExternal(url);
      return { success: true };
    } catch (error) {
      console.error('Error opening external URL:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
    }
  });

  // Update handlers
  const updateService = UpdateService.getInstance();
  
  ipcMain.handle('update:check', async () => {
    return await updateService.checkForUpdates();
  });

  ipcMain.handle('update:download', async () => {
    return await updateService.downloadUpdate();
  });

  ipcMain.handle('update:install', async () => {
    return await updateService.installUpdate();
  });

  ipcMain.handle('update:getVersion', () => {
    return { version: updateService.getCurrentVersion() };
  });

  // Update event listeners
  updateService.on('checking-for-update', () => {
    if (mainWindow) {
      mainWindow.webContents.send('update:checking');
    }
  });

  updateService.on('update-available', (info) => {
    if (mainWindow) {
      mainWindow.webContents.send('update:available', info);
    }
  });

  updateService.on('update-not-available', (info) => {
    if (mainWindow) {
      mainWindow.webContents.send('update:not-available', info);
    }
  });

  updateService.on('download-progress', (info) => {
    if (mainWindow) {
      mainWindow.webContents.send('update:progress', info);
    }
  });

  updateService.on('update-downloaded', (info) => {
    if (mainWindow) {
      mainWindow.webContents.send('update:downloaded', info);
    }
  });

  updateService.on('error', (error) => {
    if (mainWindow) {
      mainWindow.webContents.send('update:error', {
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  });
}

// This method will be called when Electron has finished initialization
app.on('ready', async () => {
  console.log('[Main] App ready, setting up IPC handlers');
  setupIpcHandlers();
  setupMacropadHandlers();
  console.log('[Main] Creating window');
  createWindow();
  
  // Start automatic update checking (only in production)
  if (process.env.NODE_ENV === 'production') {
    const updateService = UpdateService.getInstance();
    updateService.startAutoCheck();
    console.log('[Main] Auto-update checking enabled');
  }
});

// Quit when all windows are closed
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

