import { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';
import { registerPageLoad, unregisterPageLoad } from '../MainContent';

type ConfigTab = 'info' | 'components' | 'actions' | 'leds' | 'reports';

function RawConfig() {
  const { selectedDevice, isConfigLoaded, markConfigLoaded, markConfigUnloaded, activeView } = useAppStore();
  const [activeTab, setActiveTab] = useState<ConfigTab>('info');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configData, setConfigData] = useState<Record<ConfigTab, string>>({
    info: '',
    components: '',
    actions: '',
    leds: '',
    reports: '',
  });
  const [originalFirmwareConfig, setOriginalFirmwareConfig] = useState<Record<ConfigTab, any>>({
    info: null,
    components: null,
    actions: null,
    leds: null,
    reports: null,
  });
  const [editedContent, setEditedContent] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [showHelp, setShowHelp] = useState<ConfigTab | null>(null);

  // Load a single config tab (internal function, doesn't manage loading state)
  const loadConfigInternal = async (tab: ConfigTab) => {
    try {
      // Check if device is connected
      if (!selectedDevice?.connected || !selectedDevice?.serialPort) {
        return; // Silently fail if not connected - don't show error
      }

      if (window.electronAPI?.macropad) {
        try {
          const result = await window.electronAPI.macropad.getConfig(selectedDevice.id, tab);
          if (result.success && result.data) {
            // Ensure result.data is an object before stringifying
            let dataToFormat = result.data;
            if (typeof result.data === 'string') {
              // If it's already a string, try to parse it first
              try {
                dataToFormat = JSON.parse(result.data);
              } catch (parseError) {
                // If parsing fails, use the string as-is but show a warning
                console.warn(`[RawConfig] Received string data instead of object for ${tab}:`, result.data.substring(0, 100));
                return;
              }
            }
            
            // Store original firmware config
            setOriginalFirmwareConfig((prev) => ({
              ...prev,
              [tab]: JSON.parse(JSON.stringify(dataToFormat)),
            }));
            
            const formattedJson = JSON.stringify(dataToFormat, null, 2);
            setConfigData((prev) => ({
              ...prev,
              [tab]: formattedJson,
            }));
            
            // If this is the active tab, update edited content
            if (activeTab === tab) {
              setEditedContent(formattedJson);
            }
          }
        } catch (err) {
          console.error(`[RawConfig] Error loading ${tab} config:`, err);
        }
      }
    } catch (err) {
      console.error(`[RawConfig] Unexpected error loading ${tab} config:`, err);
    }
  };

  // Load a single config tab (public function for individual tab loading)
  const loadConfig = async (tab: ConfigTab) => {
    setLoading(true);
    setError(null);
    try {
      await loadConfigInternal(tab);
    } finally {
      setLoading(false);
    }
  };

  // Load all configs sequentially (for MainContent registration)
  const loadAllConfigs = async () => {
    setError(null);
    setLoading(true);

    try {
      // Check if device is connected
      if (!selectedDevice?.connected || !selectedDevice?.serialPort) {
        // Device not connected - keep existing data, don't show error
        setLoading(false);
        return;
      }

      if (!window.electronAPI?.macropad) {
        setLoading(false);
        return;
      }

      const configTabs: ConfigTab[] = ['info', 'components', 'actions', 'leds', 'reports'];
      const CONFIG_TIMEOUT = 10000; // 10 seconds per config
      let successCount = 0;
      let errorCount = 0;

      // Load configs sequentially (one after another)
      for (const tab of configTabs) {
        try {
          console.log(`[RawConfig] Loading ${tab} config...`);
          
          // Create a timeout promise
          const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(() => {
              reject(new Error(`Timeout loading ${tab} config after ${CONFIG_TIMEOUT}ms`));
            }, CONFIG_TIMEOUT);
          });

          // Race between the config load and timeout
          const result = await Promise.race([
            window.electronAPI.macropad.getConfig(selectedDevice.id, tab),
            timeoutPromise,
          ]);

          if (result.success && result.data) {
            // Ensure result.data is an object before stringifying
            let dataToFormat = result.data;
            if (typeof result.data === 'string') {
              // If it's already a string, try to parse it first
              try {
                dataToFormat = JSON.parse(result.data);
              } catch (parseError) {
                // If parsing fails, skip this config
                console.warn(`[RawConfig] Received invalid JSON string for ${tab}:`, result.data.substring(0, 100));
                errorCount++;
                continue;
              }
            }
            
            // Store original firmware config
            setOriginalFirmwareConfig((prev) => ({
              ...prev,
              [tab]: JSON.parse(JSON.stringify(dataToFormat)),
            }));
            
            const formattedJson = JSON.stringify(dataToFormat, null, 2);
            setConfigData((prev) => ({
              ...prev,
              [tab]: formattedJson,
            }));
            
            // Update edited content if this is the active tab
            if (activeTab === tab) {
              setEditedContent(formattedJson);
            }
            
            successCount++;
            console.log(`[RawConfig] ✅ Successfully loaded ${tab} config`);
          } else {
            console.warn(`[RawConfig] Failed to load ${tab} config:`, result.error || 'Unknown error');
            errorCount++;
          }
        } catch (err) {
          const errorMessage = err instanceof Error ? err.message : 'Unknown error';
          console.error(`[RawConfig] Error loading ${tab} config:`, errorMessage);
          errorCount++;
          // Continue to next config even if one fails
        }
      }

      // Mark config as loaded if at least one config was loaded successfully
      if (successCount > 0) {
        if (selectedDevice) {
          markConfigLoaded(selectedDevice.id, 'raw-config');
        }
        console.log(`[RawConfig] ✅ Loaded ${successCount}/${configTabs.length} configs successfully`);
        if (errorCount > 0) {
          console.warn(`[RawConfig] ⚠️  ${errorCount} config(s) failed to load`);
        }
      } else {
        // All configs failed
        if (selectedDevice) {
          markConfigUnloaded(selectedDevice.id, 'raw-config');
        }
        console.error(`[RawConfig] ❌ All configs failed to load`);
        setError(`Failed to load any configs. Check device connection.`);
      }
    } catch (err) {
      console.error('[RawConfig] Unexpected error loading all configs:', err);
      if (selectedDevice) {
        markConfigUnloaded(selectedDevice.id, 'raw-config');
      }
      setError(err instanceof Error ? err.message : 'Unknown error loading configs');
    } finally {
      setLoading(false);
    }
  };

  // Register load function with MainContent
  useEffect(() => {
    if (activeView === 'raw-config') {
      const loadAllConfigsWrapper = async () => {
        await loadAllConfigs();
      };
      
      registerPageLoad('raw-config', 'raw-config', loadAllConfigsWrapper, loading);
      
      return () => {
        unregisterPageLoad('raw-config');
      };
    }
  }, [activeView, loading]);

  // Auto-load if config was previously loaded (unless there's an error)
  useEffect(() => {
    const hasLoaded = selectedDevice && isConfigLoaded(selectedDevice.id, 'raw-config');
    // Only reload if we haven't successfully loaded from device yet
    // Check if we have real data by checking if any originalFirmwareConfig is set
    const hasRealData = Object.values(originalFirmwareConfig).some(config => config !== null);
    if (hasLoaded && !hasRealData && !loading && !error) {
      loadAllConfigs();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDevice?.id, isConfigLoaded, loading, error]);

  const saveConfig = async () => {
    if (!window.electronAPI?.macropad) {
      setError('Electron API not available');
      return;
    }

    // Check if device is connected
    if (!selectedDevice?.connected || !selectedDevice?.serialPort) {
      setError('Device not connected. Please assign a serial port in the header.');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      // Validate JSON
      const parsedData = JSON.parse(editedContent);

      // Save via serial communication
      const result = await window.electronAPI.macropad.updateConfig(
        selectedDevice.id,
        activeTab,
        parsedData
      );

      if (result.success) {
        // Update the stored config data
        setConfigData((prev) => ({
          ...prev,
          [activeTab]: editedContent,
        }));
        setError(null);
      } else {
        setError(result.error || 'Failed to save configuration');
      }
    } catch (err) {
      if (err instanceof SyntaxError) {
        setError(`Invalid JSON: ${err.message}`);
      } else {
        setError(err instanceof Error ? err.message : 'Unknown error');
      }
    } finally {
      setSaving(false);
    }
  };

  const restoreConfig = async () => {
    if (!window.electronAPI?.macropad) {
      setError('Electron API not available');
      return;
    }

    // Check if device is connected
    if (!selectedDevice?.connected || !selectedDevice?.serialPort) {
      setError('Device not connected. Please assign a serial port in the header.');
      return;
    }

    if (!confirm(`Are you sure you want to restore ${activeTab} to defaults?`)) {
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const result = await window.electronAPI.macropad.restoreConfig(selectedDevice.id, activeTab);
      if (result.success) {
        // Reload the config after restore using the internal function
        await loadConfigInternal(activeTab);
        // Update edited content if this is the active tab
        if (configData[activeTab]) {
          setEditedContent(configData[activeTab]);
        }
      } else {
        setError(result.error || 'Failed to restore configuration');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const tabs: { id: ConfigTab; label: string; icon: string }[] = [
    { id: 'info', label: 'Info', icon: '📄' },
    { id: 'components', label: 'Components', icon: '🔧' },
    { id: 'actions', label: 'Actions', icon: '⚡' },
    { id: 'leds', label: 'LEDs', icon: '💡' },
    { id: 'reports', label: 'Reports', icon: '📊' },
  ];

  const getHelpContent = (tab: ConfigTab) => {
    switch (tab) {
      case 'info':
        return {
          title: 'Info Configuration',
          content: (
            <div className="space-y-4 text-sm">
              <section>
                <h4 className="font-semibold mb-2 text-primary">Overview</h4>
                <p className="text-muted-foreground">
                  The info configuration contains device metadata and module information. This file defines the device name, version, author, and hardware specifications.
                </p>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Structure</h4>
                <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">
{`{
  "id": "device-id",
  "name": "Device Name",
  "version": "1.0.0",
  "author": "Author Name",
  "description": "Device description",
  "module-size": "5x5",
  "gridSize": {
    "rows": 5,
    "columns": 5
  },
  "hardware": {
    "matrix": {
      "rows": [3, 5, 8, 9, 10],
      "columns": [11, 21, 13, 6, 12]
    }
  }
}`}
                </pre>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Fields</h4>
                <ul className="space-y-1 text-muted-foreground">
                  <li><strong className="text-foreground">id</strong>: Unique device identifier</li>
                  <li><strong className="text-foreground">name</strong>: Display name for the device</li>
                  <li><strong className="text-foreground">version</strong>: Firmware version</li>
                  <li><strong className="text-foreground">gridSize</strong>: Physical grid dimensions</li>
                  <li><strong className="text-foreground">hardware.matrix</strong>: GPIO pin assignments for key matrix</li>
                </ul>
              </section>
            </div>
          ),
        };
      case 'components':
        return {
          title: 'Components Configuration',
          content: (
            <div className="space-y-4 text-sm">
              <section>
                <h4 className="font-semibold mb-2 text-primary">Overview</h4>
                <p className="text-muted-foreground">
                  The components configuration defines the physical layout of buttons, encoders, displays, and other components on your macropad.
                </p>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Structure</h4>
                <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">
{`{
  "components": [
    {
      "id": "button-1",
      "type": "button",
      "size": {
        "rows": 1,
        "columns": 1
      },
      "start_location": {
        "row": 0,
        "column": 0
      }
    },
    {
      "id": "encoder-1",
      "type": "encoder",
      "size": {
        "rows": 1,
        "columns": 1
      },
      "start_location": {
        "row": 0,
        "column": 4
      },
      "with_button": true
    },
    {
      "id": "display-1",
      "type": "display",
      "size": {
        "rows": 2,
        "columns": 3
      },
      "start_location": {
        "row": 0,
        "column": 0
      }
    }
  ]
}`}
                </pre>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Component Types</h4>
                <ul className="space-y-2 text-muted-foreground">
                  <li><strong className="text-foreground">button</strong>: Standard key button</li>
                  <li><strong className="text-foreground">encoder</strong>: Rotary encoder (can have with_button: true)</li>
                  <li><strong className="text-foreground">display</strong>: OLED/LCD display screen</li>
                </ul>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Location System</h4>
                <p className="text-muted-foreground">
                  Components are positioned using a grid system. The <strong className="text-foreground">start_location</strong> defines the top-left corner, and <strong className="text-foreground">size</strong> defines how many grid cells the component occupies.
                </p>
              </section>
            </div>
          ),
        };
      case 'actions':
        return {
          title: 'Actions Configuration',
          content: (
            <div className="space-y-4 text-sm">
              <section>
                <h4 className="font-semibold mb-2 text-primary">Overview</h4>
                <p className="text-muted-foreground">
                  The actions configuration defines what happens when components are activated. This includes key bindings, macro assignments, and encoder behaviors.
                </p>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Structure</h4>
                <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">
{`{
  "actions": {
    "layer-config": {
      "button-1": {
        "type": "hid",
        "buttonPress": ["0x00", "0x00", "0x1A", "0x00", "0x00", "0x00", "0x00", "0x00"]
      },
      "encoder-1": {
        "type": "encoder",
        "clockwise": ["0x00", "0x00", "0x52", "0x00", "0x00", "0x00", "0x00", "0x00"],
        "counterclockwise": ["0x00", "0x00", "0x4F", "0x00", "0x00", "0x00", "0x00", "0x00"],
        "buttonPress": ["0x00", "0x00", "0x28", "0x00", "0x00", "0x00", "0x00", "0x00"]
      }
    }
  }
}`}
                </pre>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Action Types</h4>
                <ul className="space-y-2 text-muted-foreground">
                  <li><strong className="text-foreground">hid</strong>: Standard HID key press (8-byte report array)</li>
                  <li><strong className="text-foreground">macro</strong>: Execute a macro by ID</li>
                  <li><strong className="text-foreground">consumer</strong>: Media/consumer control keys (4-byte report)</li>
                  <li><strong className="text-foreground">mouse</strong>: Mouse actions (click, move, scroll)</li>
                </ul>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Layers</h4>
                <p className="text-muted-foreground">
                  Actions are organized by layers. The <strong className="text-foreground">layer-config</strong> is the default layer. You can create additional layers for different key mappings.
                </p>
              </section>
            </div>
          ),
        };
      case 'leds':
        return {
          title: 'LED Configuration',
          content: (
            <div className="space-y-4 text-sm">
              <section>
                <h4 className="font-semibold mb-2 text-primary">Overview</h4>
                <p className="text-muted-foreground">
                  The LED configuration defines RGB lighting for each key/component. You can set colors, effects, and brightness levels.
                </p>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Structure</h4>
                <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">
{`{
  "leds": {
    "button-1": {
      "color": "#FF0000",
      "brightness": 255,
      "effect": "solid"
    },
    "button-2": {
      "color": "#00FF00",
      "brightness": 128,
      "effect": "breathing"
    }
  },
  "layers": {
    "layer-1": {
      "button-1": {
        "color": "#0000FF"
      }
    }
  }
}`}
                </pre>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Color Format</h4>
                <p className="text-muted-foreground">
                  Colors are specified as hex strings (e.g., <strong className="text-foreground">#FF0000</strong> for red). Brightness ranges from 0-255.
                </p>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Effects</h4>
                <ul className="space-y-1 text-muted-foreground">
                  <li><strong className="text-foreground">solid</strong>: Static color</li>
                  <li><strong className="text-foreground">breathing</strong>: Fade in/out</li>
                  <li><strong className="text-foreground">wave</strong>: Color wave animation</li>
                  <li><strong className="text-foreground">reactive</strong>: Responds to key presses</li>
                </ul>
              </section>
            </div>
          ),
        };
      case 'reports':
        return {
          title: 'HID Reports Configuration',
          content: (
            <div className="space-y-4 text-sm">
              <section>
                <h4 className="font-semibold mb-2 text-primary">Overview</h4>
                <p className="text-muted-foreground">
                  The reports configuration maps key names to HID report arrays. This allows you to reference keys by name instead of hex codes.
                </p>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Structure</h4>
                <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">
{`{
  "reports": {
    "keyboard": {
      "a": ["0x00", "0x00", "0x04", "0x00", "0x00", "0x00", "0x00", "0x00"],
      "enter": ["0x00", "0x00", "0x28", "0x00", "0x00", "0x00", "0x00", "0x00"],
      "ctrl": ["0x01", "0x00", "0x00", "0x00", "0x00", "0x00", "0x00", "0x00"]
    },
    "consumer": {
      "play_pause": ["0x00", "0x00", "0xCD", "0x00"],
      "volume_up": ["0x00", "0x00", "0xE9", "0x00"],
      "volume_down": ["0x00", "0x00", "0xEA", "0x00"]
    }
  }
}`}
                </pre>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Report Format</h4>
                <ul className="space-y-1 text-muted-foreground">
                  <li><strong className="text-foreground">Keyboard reports</strong>: 8 bytes (modifiers + key codes)</li>
                  <li><strong className="text-foreground">Consumer reports</strong>: 4 bytes (media/consumer control codes)</li>
                  <li><strong className="text-foreground">First byte</strong>: Modifier keys (Ctrl, Alt, Shift, GUI)</li>
                  <li><strong className="text-foreground">Third byte</strong>: Main key code (for keyboard reports)</li>
                </ul>
              </section>
              <section>
                <h4 className="font-semibold mb-2 text-primary">Usage</h4>
                <p className="text-muted-foreground">
                  Once defined, you can reference these reports by name in your actions configuration instead of using raw hex arrays.
                </p>
              </section>
            </div>
          ),
        };
      default:
        return { title: 'Help', content: <div>No help available</div> };
    }
  };

  // Update edited content when tab changes
  useEffect(() => {
    if (configData[activeTab]) {
      setEditedContent(configData[activeTab]);
    } else {
      setEditedContent('');
    }
  }, [activeTab, configData]);

  return (
    <div className="flex flex-1 flex-col overflow-auto">
      {error && (
        <div className="mb-4 rounded-md bg-destructive/10 border border-destructive/20 p-3">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {/* Tab Navigation */}
      <div className="mb-4 flex gap-2 border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'border-b-2 border-primary text-primary'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span className="mr-2">{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Config Editor */}
      <div className="flex-1 flex flex-col rounded-lg border border-border bg-card">
        <div className="flex items-center justify-between p-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div>
              <h2 className="font-semibold">{tabs.find((t) => t.id === activeTab)?.label} Configuration</h2>
              <p className="text-xs text-muted-foreground mt-1">
                Edit the JSON configuration for {activeTab}
              </p>
            </div>
            <div className="relative">
              <button
                onClick={() => setShowHelp(showHelp === activeTab ? null : activeTab)}
                className="rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                title={`${tabs.find((t) => t.id === activeTab)?.label} configuration help`}
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </button>
              {showHelp === activeTab && (
                <div className="absolute left-0 top-full mt-2 z-50 w-[600px] max-h-[80vh] overflow-y-auto rounded-lg border border-border bg-card shadow-lg p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">{getHelpContent(activeTab).title}</h3>
                    <button
                      onClick={() => setShowHelp(null)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                  {getHelpContent(activeTab).content}
                </div>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={restoreConfig}
              disabled={!window.electronAPI?.macropad || saving || !configData[activeTab]}
              className="px-3 py-1.5 text-sm rounded-md bg-muted hover:bg-muted/80 disabled:opacity-50"
            >
              Restore Defaults
            </button>
            <button
              onClick={saveConfig}
              disabled={!window.electronAPI?.macropad || saving || !configData[activeTab]}
              className="px-3 py-1.5 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>

        <div className="flex-1 p-4">
          {loading ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-muted-foreground">Loading configuration...</div>
            </div>
          ) : (
            <textarea
              value={editedContent}
              onChange={(e) => setEditedContent(e.target.value)}
              className="w-full h-full font-mono text-sm p-4 rounded-md border border-border bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary"
              style={{ minHeight: '400px' }}
              spellCheck={false}
            />
          )}
        </div>
      </div>

      {/* Overlay to close help when clicking outside */}
      {showHelp && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowHelp(null)}
        />
      )}
    </div>
  );
}

export default RawConfig;
