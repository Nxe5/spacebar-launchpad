import { app, BrowserWindow, ipcMain } from 'electron';
import { join } from 'path';
import { fileURLToPath } from 'url';
import ModuleManager from './modules/ModuleManager';
import ConfigManager, { type AppConfig } from './config/ConfigManager';

const __dirname = fileURLToPath(new URL('.', import.meta.url));

// Keep a global reference of the window object
let mainWindow: BrowserWindow | null = null;
const moduleManager = new ModuleManager();
const configManager = new ConfigManager();

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    frame: true,
    titleBarStyle: 'default',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
  });

  // Load the app
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function setupIpcHandlers(): void {
  // Manifest handlers
  ipcMain.handle('manifest:loadAll', async () => {
    try {
      await moduleManager.initialize();
      return moduleManager.getManifests();
    } catch (error) {
      console.error('Failed to load manifests:', error);
      return [];
    }
  });

  ipcMain.handle('manifest:load', async (_event, modulePath: string) => {
    try {
      const { default: ManifestLoader } = await import('./manifest/ManifestLoader');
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
}

// This method will be called when Electron has finished initialization
app.on('ready', async () => {
  setupIpcHandlers();
  await moduleManager.initialize();
  createWindow();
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

