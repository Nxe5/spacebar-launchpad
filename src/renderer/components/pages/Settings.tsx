import { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';

function Settings() {
  const { getConfig, setConfig } = useAppStore();
  const [autoConnect, setAutoConnect] = useState(false);
  const [minimizeToTray, setMinimizeToTray] = useState(true);
  const [checkUpdates, setCheckUpdates] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [saved, setSaved] = useState(false);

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
  }, [getConfig]);

  const handleSave = async () => {
    await setConfig('autoConnect', autoConnect);
    await setConfig('minimizeToTray', minimizeToTray);
    await setConfig('checkUpdates', checkUpdates);
    await setConfig('theme', theme);
    
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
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
              <span className="font-mono">1.0.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Electron</span>
              <span className="font-mono">28.2.0</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Build</span>
              <span className="font-mono">Development</span>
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

