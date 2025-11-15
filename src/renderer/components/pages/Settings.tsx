import { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';

function Settings() {
  const { getConfig, setConfig } = useAppStore();
  const [autoConnect, setAutoConnect] = useState(false);
  const [minimizeToTray, setMinimizeToTray] = useState(true);
  const [checkUpdates, setCheckUpdates] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [saved, setSaved] = useState(false);
  const [currentVersion, setCurrentVersion] = useState<string>('1.0.0');
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);

  // Load config on mount
  useEffect(() => {
    const autoConnectValue = getConfig('autoConnect') ?? false;
    const minimizeToTrayValue = getConfig('minimizeToTray') ?? true;
    const checkUpdatesValue = getConfig('checkUpdates') ?? true;
    const themeValue = (getConfig('theme') as 'light' | 'dark' | 'system') ?? 'system';

    setAutoConnect(Boolean(autoConnectValue));
    setMinimizeToTray(Boolean(minimizeToTrayValue));
    setCheckUpdates(Boolean(checkUpdatesValue));
    setTheme(themeValue);

    // Get current version
    if (window.electronAPI?.update?.getVersion) {
      window.electronAPI.update.getVersion().then((result: { version: string }) => {
        setCurrentVersion(result.version);
      });
    }
  }, [getConfig]);

  const handleSave = async () => {
    await setConfig('autoConnect', autoConnect);
    await setConfig('minimizeToTray', minimizeToTray);
    await setConfig('checkUpdates', checkUpdates);
    await setConfig('theme', theme);
    
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleCheckForUpdates = async () => {
    if (!window.electronAPI?.update?.check) {
      setUpdateStatus('Update service not available');
      return;
    }

    setIsCheckingUpdate(true);
    setUpdateStatus(null);

    try {
      const result = await window.electronAPI.update.check();
      
      if (result.success) {
        setUpdateStatus('Checking for updates...');
        // The UpdateNotification component will show the result
      } else {
        setUpdateStatus(result.error || 'Failed to check for updates');
      }
    } catch (error) {
      setUpdateStatus(error instanceof Error ? error.message : 'Unknown error');
    } finally {
      setIsCheckingUpdate(false);
      // Clear status after 3 seconds
      setTimeout(() => setUpdateStatus(null), 3000);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure your Spacebar Labs Launchpad preferences
        </p>
      </div>

      <div className="max-w-3xl space-y-6">
        {/* General Settings */}
        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">General</h2>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex-1">
                <label className="text-sm font-medium">Auto-connect devices</label>
                <p className="text-xs text-muted-foreground mt-1">
                  Automatically connect to devices when they are detected
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoConnect}
                  onChange={(e) => setAutoConnect(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex-1">
                <label className="text-sm font-medium">Minimize to tray</label>
                <p className="text-xs text-muted-foreground mt-1">
                  Keep the application running in the system tray when closed
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={minimizeToTray}
                  onChange={(e) => setMinimizeToTray(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex-1">
                <label className="text-sm font-medium">Check for updates</label>
                <p className="text-xs text-muted-foreground mt-1">
                  Automatically check for application updates on startup
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={checkUpdates}
                  onChange={(e) => setCheckUpdates(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <div className="flex-1">
                <label className="text-sm font-medium">Manual update check</label>
                <p className="text-xs text-muted-foreground mt-1">
                  Check for updates now
                </p>
                {updateStatus && (
                  <p className={`text-xs mt-1 ${updateStatus.includes('Failed') || updateStatus.includes('not available') ? 'text-red-500' : 'text-green-500'}`}>
                    {updateStatus}
                  </p>
                )}
              </div>
              <button
                onClick={handleCheckForUpdates}
                disabled={isCheckingUpdate}
                className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm flex items-center gap-2"
              >
                {isCheckingUpdate ? (
                  <>
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Checking...
                  </>
                ) : (
                  'Check for Updates'
                )}
              </button>
            </div>
          </div>
        </section>

        {/* Appearance Settings */}
        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">Appearance</h2>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Theme</label>
              <p className="text-xs text-muted-foreground mt-1 mb-3">
                Choose your preferred color theme
              </p>
              <div className="space-y-2">
                {(['light', 'dark', 'system'] as const).map((themeOption) => (
                  <label
                    key={themeOption}
                    className="flex items-center space-x-2 cursor-pointer p-2 rounded-md hover:bg-accent"
                  >
                    <input
                      type="radio"
                      name="theme"
                      value={themeOption}
                      checked={theme === themeOption}
                      onChange={(e) => setTheme(e.target.value as 'light' | 'dark' | 'system')}
                      className="w-4 h-4 text-primary"
                    />
                    <span className="text-sm capitalize">{themeOption}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* About Section */}
        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">About</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Version</span>
              <span className="font-mono">{currentVersion}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Electron</span>
              <span className="font-mono">28.2.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Build</span>
              <span className="font-mono">{process.env.NODE_ENV === 'production' ? 'Production' : 'Development'}</span>
            </div>
          </div>
        </section>

        {/* Save Button */}
        <div className="flex justify-end items-center gap-3">
          {saved && (
            <span className="text-sm text-green-600 dark:text-green-400">
              Settings saved!
            </span>
          )}
          <button
            onClick={handleSave}
            className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
          >
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}

export default Settings;

