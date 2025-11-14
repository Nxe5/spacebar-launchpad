import { useState } from 'react';
import { useAppStore } from '../../store/appStore';
import type { LedsConfig } from '../../../shared/types/macropad';

function Lighting() {
  const { selectedDevice } = useAppStore();
  const [ledsConfig, setLedsConfig] = useState<LedsConfig | null>(null);
  const [originalLedsConfig, setOriginalLedsConfig] = useState<LedsConfig | null>(null);
  const [originalFirmwareConfig, setOriginalFirmwareConfig] = useState<any>(null); // Store original firmware format
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedLayer, setSelectedLayer] = useState<string>('default');
  const [selectedLED, setSelectedLED] = useState<string | null>(null);
  const [normalIntensity, setNormalIntensity] = useState<number>(10);
  const [pressedIntensity, setPressedIntensity] = useState<number>(10);
  const [pendingChanges, setPendingChanges] = useState<Set<string>>(new Set());

  // Removed auto-loading - user must click "Load" button to retrieve data

  const loadLightingConfig = async () => {
    // Always set up default config FIRST (synchronously) before any async operations
    const defaultConfig: LedsConfig = {
      leds: {
        config: [
          // Only buttons get LEDs (match Macropad naming)
          ...[
            'button-1',
            'button-2',
            'button-3',
            'button-4',
            'button-5',
            'button-6',
            'button-7',
            'button-8',
            'button-9',
            'button-10',
            'button-11',
            'button-12',
            'button-13',
            'button-14',
            'button-15',
            'button-16',
            'button-17',
            'button-18',
          ].map(id => ({
            id,
            layers: {
              default: {
                // default colors
                normal: { r: 51, g: 51, b: 51 },
                pressed: { r: 200, g: 200, b: 200 },
                // optional intensities (0-255)
                normalIntensity: 10,
                pressedIntensity: 10,
              } as any,
            },
          })),
        ],
      },
    };

    // CRITICAL: Set default config IMMEDIATELY (synchronously) before any async operations
    // This ensures UI never goes blank, even if errors occur
    setLedsConfig(defaultConfig);
    setOriginalLedsConfig(JSON.parse(JSON.stringify(defaultConfig)));
    setError(null); // Clear any previous errors
    setLoading(true); // Set loading after data is set

    try {
      // Check if device is connected
      if (!selectedDevice?.connected || !selectedDevice?.serialPort) {
        // Device not connected - keep default config, don't show error
        setLoading(false);
        return;
      }

      if (window.electronAPI?.macropad) {
        // Try to load config from device
        try {
          const result = await window.electronAPI.macropad.getConfig(selectedDevice.id, 'leds');
          if (result.success && result.data) {
            // Store the original firmware config (for merging on save)
            const deviceLeds = result.data;
            setOriginalFirmwareConfig(JSON.parse(JSON.stringify(deviceLeds))); // Deep copy of raw firmware format
            
            // Transform device format to component format
            const transformedConfig: LedsConfig = {
              leds: {
                config: [],
              },
            };

            // Device format: { leds: { config: [{ id, button_id, color: {r,g,b}, pressed_color: {r,g,b}, brightness, ... }] } }
            // Component format: { leds: { config: [{ id, layers: { default: { normal: {r,g,b}, pressed: {r,g,b}, normalIntensity, pressedIntensity } } }] } }
            if (deviceLeds.leds?.config && Array.isArray(deviceLeds.leds.config)) {
              const layerName = deviceLeds.leds['layer-name'] || 'default';

              // Set the selected layer to the active layer from device
              if (deviceLeds.leds['layer-name']) {
                setSelectedLayer(deviceLeds.leds['layer-name']);
              }

              transformedConfig.leds.config = deviceLeds.leds.config.map((led: any) => {
                // Use button_id if available (it's already in format "button-1"), otherwise use id
                const ledId = led.button_id || led.id;

                return {
                  id: ledId,
                  layers: {
                    [layerName]: {
                      normal: led.color || { r: 0, g: 0, b: 0 },
                      pressed: led.pressed_color || { r: 255, g: 255, b: 255 },
                      normalIntensity: led.brightness
                        ? Math.round((led.brightness / 255) * 10)
                        : 10,
                      pressedIntensity: led.brightness
                        ? Math.round((led.brightness / 255) * 10)
                        : 10,
                    } as any,
                  },
                };
              });
            } else if (deviceLeds.leds?.config) {
              // Fallback: if it's already in the expected format, use it directly
              transformedConfig.leds.config = deviceLeds.leds.config;
            }

            setLedsConfig(transformedConfig);
            setOriginalLedsConfig(JSON.parse(JSON.stringify(transformedConfig))); // Deep copy
          } else {
            // Fallback to default config if load fails
            console.warn('Failed to load lighting config, using default:', result.error);
            // Keep default config already set
          }
        } catch (err) {
          console.error('Error loading lighting config, using default:', err);
          // Keep default config already set - don't set error state to avoid blank screen
        }
      }
      // If no Electron API, default config is already set
    } catch (err) {
      console.error('Unexpected error in loadLightingConfig:', err);
      // Keep default config already set - don't set error state to avoid blank screen
      // Only log the error, don't show it to user since we have fallback data
    } finally {
      setLoading(false);
    }
  };

  const saveLightingConfig = async () => {
    if (!ledsConfig || pendingChanges.size === 0) return;

    setSaving(true);
    setError(null);

    try {
      if (window.electronAPI?.macropad) {
        // Start with the original firmware config to preserve all fields
        const firmwareFormat: any = originalFirmwareConfig
          ? JSON.parse(JSON.stringify(originalFirmwareConfig)) // Deep copy
          : {
              leds: {
                'layer-name': selectedLayer || 'default-led-layer',
                active: true,
                config: [],
              },
            };

        // Update layer-name and active status
        if (firmwareFormat.leds) {
          firmwareFormat.leds['layer-name'] = selectedLayer || 'default-led-layer';
          firmwareFormat.leds.active = true;
        }

        // Create a map of button_id to LED config for quick lookup
        const ledConfigMap = new Map<string, any>();
        if (firmwareFormat.leds?.config && Array.isArray(firmwareFormat.leds.config)) {
          firmwareFormat.leds.config.forEach((led: any) => {
            const buttonId = led.button_id || led.id?.replace('led-', 'button-');
            if (buttonId) {
              ledConfigMap.set(buttonId, led);
            }
          });
        }

        // Update LED configs from component format
        if (ledsConfig.leds?.config && Array.isArray(ledsConfig.leds.config)) {
          ledsConfig.leds.config.forEach((led: any) => {
            // Get the layer configuration for the selected layer
            const layerConfig = led.layers?.[selectedLayer];
            
            if (layerConfig) {
              const normalColor = layerConfig.normal || { r: 0, g: 0, b: 0 };
              const pressedColor = layerConfig.pressed || { r: 255, g: 255, b: 255 };
              const normalIntensity = layerConfig.normalIntensity ?? 10;
              
              // Convert intensity (1-10) to brightness (0-255)
              const brightness = Math.round((normalIntensity / 10) * 255);
              
              // Apply intensity scaling to colors
              const scale = normalIntensity / 10;
              const scaledNormalColor = {
                r: Math.round(normalColor.r * scale),
                g: Math.round(normalColor.g * scale),
                b: Math.round(normalColor.b * scale),
              };
              
              const pressedIntensity = layerConfig.pressedIntensity ?? 10;
              const pressedScale = pressedIntensity / 10;
              const scaledPressedColor = {
                r: Math.round(pressedColor.r * pressedScale),
                g: Math.round(pressedColor.g * pressedScale),
                b: Math.round(pressedColor.b * pressedScale),
              };

              // Find existing LED config or create new one
              let ledConfig = ledConfigMap.get(led.id);
              if (!ledConfig) {
                // Create new LED config if it doesn't exist
                ledConfig = {
                  id: `led-${led.id.replace('button-', '')}`,
                  button_id: led.id,
                  type: 'sk6812',
                  mode: 0,
                };
                if (!firmwareFormat.leds.config) {
                  firmwareFormat.leds.config = [];
                }
                firmwareFormat.leds.config.push(ledConfig);
                ledConfigMap.set(led.id, ledConfig);
              }

              // Update only the fields we're editing, preserve all others
              ledConfig.color = scaledNormalColor;
              ledConfig.pressed_color = scaledPressedColor;
              ledConfig.brightness = brightness;
              // Preserve other fields like stream_address, size, start_location, etc.
            }
          });
        }
        
        console.log(
          '[Lighting] Saving LEDs in firmware format (merged with original):',
          JSON.stringify(firmwareFormat, null, 2)
        );

        const result = await window.electronAPI.macropad.updateConfig(
          selectedDevice?.id || '',
          'leds',
          firmwareFormat
        );

        if (result.success) {
          // Reload configuration to ensure UI is in sync with device
          await loadLightingConfig();
          // Update original config to match current
          setOriginalLedsConfig(JSON.parse(JSON.stringify(ledsConfig)));
          setPendingChanges(new Set());
        } else {
          setError(result.error || 'Failed to save lighting configuration');
        }
      } else {
        // Development mode - just clear pending changes
        setOriginalLedsConfig(JSON.parse(JSON.stringify(ledsConfig)));
        setPendingChanges(new Set());
      }
    } catch (err) {
      console.error('[Lighting] Error saving config:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const updateLEDColor = (
    ledId: string,
    layer: string,
    state: 'normal' | 'pressed',
    color: { r: number; g: number; b: number }
  ) => {
    if (!ledsConfig) return;

    const updatedConfig = { ...ledsConfig };
    const led = updatedConfig.leds.config.find(l => l.id === ledId);

    if (led) {
      if (!led.layers[layer]) {
        led.layers[layer] = {
          normal: { r: 0, g: 0, b: 0 },
          pressed: { r: 0, g: 0, b: 0 },
          normalIntensity: 10,
          pressedIntensity: 10,
        } as any;
      }

      (led.layers[layer] as any)[state] = color;
      setLedsConfig(updatedConfig);

      // Track as pending change
      setPendingChanges(prev => new Set(prev).add(ledId));
    }
  };

  const getLEDColor = (ledId: string, layer: string, state: 'normal' | 'pressed'): string => {
    if (!ledsConfig) return '#000000';

    const led = ledsConfig.leds.config.find(l => l.id === ledId);
    if (led && led.layers[layer]) {
      const layerObj: any = led.layers[layer];
      const color = layerObj[state];
      const intensity =
        state === 'normal' ? (layerObj.normalIntensity ?? 10) : (layerObj.pressedIntensity ?? 10);
      const scale = Math.max(1, Math.min(10, intensity)) / 10;
      const r = Math.round(color.r * scale);
      const g = Math.round(color.g * scale);
      const b = Math.round(color.b * scale);
      return `rgb(${r}, ${g}, ${b})`;
    }
    return '#000000';
  };

  const rgbToHex = (rgb: string): string => {
    const match = rgb.match(/rgb\((\d+),\s*(\d+),\s*(\d+)\)/);
    if (!match) return '#000000';
    const r = parseInt(match[1], 10);
    const g = parseInt(match[2], 10);
    const b = parseInt(match[3], 10);
    return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
  };

  const updateIntensity = (
    ledId: string,
    layer: string,
    state: 'normal' | 'pressed',
    value: number
  ) => {
    if (!ledsConfig) return;
    const updated = { ...ledsConfig } as any;
    const led = updated.leds.config.find((l: any) => l.id === ledId);
    if (!led) return;
    if (!led.layers[layer])
      led.layers[layer] = {
        normal: { r: 0, g: 0, b: 0 },
        pressed: { r: 0, g: 0, b: 0 },
        normalIntensity: 10,
        pressedIntensity: 10,
      };
    if (state === 'normal') led.layers[layer].normalIntensity = value;
    else led.layers[layer].pressedIntensity = value;
    setLedsConfig(updated);

    // Track as pending change
    setPendingChanges(prev => new Set(prev).add(ledId));
  };

  // Macropad grid layout - matches Macropad.tsx exactly
  // Display (rows 1-2, cols 1-3), Button-1 (row 1, col 4), Encoder (row 1, col 5)
  // Button-2 (row 2, col 4), Button-3 (row 2, col 5), Buttons 4-18 (rows 3-5, left to right)
  const GRID_ROWS = 5;
  const GRID_COLS = 5;

  const gridComponents = [
    { id: 'display-1', type: 'display', row: 1, col: 1, rowSpan: 2, colSpan: 3 },
    { id: 'button-1', type: 'button', row: 1, col: 4, rowSpan: 1, colSpan: 1 }, // Left of encoder
    { id: 'encoder-1', type: 'encoder', row: 1, col: 5, rowSpan: 1, colSpan: 1 }, // Top rightmost
    { id: 'button-2', type: 'button', row: 2, col: 4, rowSpan: 1, colSpan: 1 }, // Under button-1
    { id: 'button-3', type: 'button', row: 2, col: 5, rowSpan: 1, colSpan: 1 }, // Right of button-2
    // Row 3
    { id: 'button-4', type: 'button', row: 3, col: 1, rowSpan: 1, colSpan: 1 },
    { id: 'button-5', type: 'button', row: 3, col: 2, rowSpan: 1, colSpan: 1 },
    { id: 'button-6', type: 'button', row: 3, col: 3, rowSpan: 1, colSpan: 1 },
    { id: 'button-7', type: 'button', row: 3, col: 4, rowSpan: 1, colSpan: 1 },
    { id: 'button-8', type: 'button', row: 3, col: 5, rowSpan: 1, colSpan: 1 },
    // Row 4
    { id: 'button-9', type: 'button', row: 4, col: 1, rowSpan: 1, colSpan: 1 },
    { id: 'button-10', type: 'button', row: 4, col: 2, rowSpan: 1, colSpan: 1 },
    { id: 'button-11', type: 'button', row: 4, col: 3, rowSpan: 1, colSpan: 1 },
    { id: 'button-12', type: 'button', row: 4, col: 4, rowSpan: 1, colSpan: 1 },
    { id: 'button-13', type: 'button', row: 4, col: 5, rowSpan: 1, colSpan: 1 },
    // Row 5
    { id: 'button-14', type: 'button', row: 5, col: 1, rowSpan: 1, colSpan: 1 },
    { id: 'button-15', type: 'button', row: 5, col: 2, rowSpan: 1, colSpan: 1 },
    { id: 'button-16', type: 'button', row: 5, col: 3, rowSpan: 1, colSpan: 1 },
    { id: 'button-17', type: 'button', row: 5, col: 4, rowSpan: 1, colSpan: 1 },
    { id: 'button-18', type: 'button', row: 5, col: 5, rowSpan: 1, colSpan: 1 },
  ];

  // Get unique layers from all LEDs
  const availableLayers = ledsConfig
    ? Array.from(new Set(ledsConfig.leds.config.flatMap(led => Object.keys(led.layers))))
    : [];

  // Show load button if data hasn't been loaded yet
  if (!ledsConfig && !loading && !error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="text-muted-foreground text-center">
          <p className="mb-2">
            Click "Load Configuration" to retrieve lighting data from the device.
          </p>
          <p className="text-sm">This prevents unnecessary serial communication.</p>
        </div>
        <button
          onClick={loadLightingConfig}
          disabled={!selectedDevice?.connected || !selectedDevice?.serialPort}
          className="px-6 py-3 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Load Configuration
        </button>
        {(!selectedDevice?.connected || !selectedDevice?.serialPort) && (
          <p className="text-sm text-muted-foreground">
            Device must be connected to load configuration.
          </p>
        )}
      </div>
    );
  }

  // Don't show loading screen if we have data - show data with loading overlay instead
  // This prevents blank screens during loading
  if (loading && !ledsConfig) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-muted-foreground">Loading lighting configuration...</div>
      </div>
    );
  }

  // Only show error screen if we don't have any data to display
  // If we have ledsConfig, show it even if there was an error
  if (error && !ledsConfig) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="text-destructive mb-4">{error}</div>
        <button
          onClick={loadLightingConfig}
          className="px-4 py-2 rounded-md bg-primary text-primary-foreground"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-auto">
      {/* Title removed per request */}

      {ledsConfig && (
        <>
          {/* Layer Selection */}
          {availableLayers.filter(layer => layer !== 'default').length > 0 && (
            <div className="mb-6 flex gap-2">
              {availableLayers
                .filter(layer => layer !== 'default')
                .map(layer => (
                  <button
                    key={layer}
                    onClick={() => setSelectedLayer(layer)}
                    className={`px-4 py-2 rounded-md ${
                      selectedLayer === layer
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted hover:bg-muted/80'
                    }`}
                  >
                    {layer}
                  </button>
                ))}
            </div>
          )}

          {/* Macropad Grid - Same design as Macropad.tsx */}
          <div className="flex justify-center mb-6">
            <div className="rounded-lg border border-border bg-card p-4 inline-block">
              <div
                className="grid gap-1.5"
                style={{
                  gridTemplateRows: `repeat(${GRID_ROWS}, 40px)`,
                  gridTemplateColumns: `repeat(${GRID_COLS}, 40px)`,
                }}
              >
                {gridComponents.map(comp => {
                  const isButton = comp.type === 'button';
                  const isSelected = selectedLED === comp.id;
                  const previewNormal = isButton
                    ? getLEDColor(comp.id, selectedLayer, 'normal')
                    : 'transparent';
                  const previewPressed = isButton
                    ? getLEDColor(comp.id, selectedLayer, 'pressed')
                    : 'transparent';

                  return (
                    <div
                      key={comp.id}
                      className={`rounded border-2 transition-all flex items-center justify-center text-xs ${
                        isSelected
                          ? 'border-primary bg-primary/10 shadow-lg scale-105 z-10'
                          : 'border-border hover:border-primary/50'
                      } ${isButton ? 'cursor-pointer' : 'opacity-60 cursor-default'}`}
                      style={{
                        gridRow: `${comp.row} / span ${comp.rowSpan}`,
                        gridColumn: `${comp.col} / span ${comp.colSpan}`,
                      }}
                      onClick={() => {
                        if (!isButton) return;
                        setSelectedLED(comp.id);
                        // Initialize intensity UI from config
                        const led = (ledsConfig as any)?.leds?.config?.find(
                          (l: any) => l.id === comp.id
                        );
                        const layerObj = led?.layers?.[selectedLayer];
                        setNormalIntensity(layerObj?.normalIntensity ?? 10);
                        setPressedIntensity(layerObj?.pressedIntensity ?? 10);
                      }}
                      title={isButton ? comp.id : `${comp.id} (no LED)`}
                    >
                      {comp.type === 'display' ? (
                        <div className="w-full h-full flex items-center justify-center bg-black rounded text-green-400 font-mono text-[10px] p-1">
                          Display
                        </div>
                      ) : comp.type === 'encoder' ? (
                        <div className="w-full h-full flex flex-col items-center justify-center">
                          <div className="text-[8px] mb-0.5">↺</div>
                          <div className="w-6 h-6 rounded-full border border-border flex items-center justify-center bg-muted text-[10px]">
                            E
                          </div>
                          <div className="text-[8px] mt-0.5">↻</div>
                        </div>
                      ) : (
                        <div className="relative w-full h-full flex items-center justify-center">
                          <div className="text-[10px] font-medium">
                            {comp.id.replace('button-', 'B')}
                          </div>
                          {/* Color dots for normal and pressed colors - only on buttons */}
                          {isButton && (
                            <>
                              <div
                                className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full border border-border/50"
                                style={{ backgroundColor: previewNormal }}
                                title="Normal color"
                              />
                              <div
                                className="absolute bottom-0.5 right-0.5 w-1.5 h-1.5 rounded-full border border-border/50"
                                style={{ backgroundColor: previewPressed }}
                                title="Pressed color"
                              />
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Color Picker for Selected LED */}
          {selectedLED && (
            <div className="mb-6 flex justify-center">
              <div className="rounded border border-border bg-card p-3 inline-block w-[500px]">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full overflow-hidden cursor-pointer border-2 border-blue-400 flex-shrink-0">
                      <input
                        type="color"
                        value={rgbToHex(getLEDColor(selectedLED, selectedLayer, 'normal'))}
                        onChange={e => {
                          const hex = e.target.value;
                          const r = parseInt(hex.slice(1, 3), 16);
                          const g = parseInt(hex.slice(3, 5), 16);
                          const b = parseInt(hex.slice(5, 7), 16);
                          updateLEDColor(selectedLED, selectedLayer, 'normal', { r, g, b });
                        }}
                        className="w-full h-full cursor-pointer border-0 appearance-none"
                        style={{
                          backgroundColor: getLEDColor(selectedLED, selectedLayer, 'normal'),
                          WebkitAppearance: 'none',
                          MozAppearance: 'none',
                        }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-0.5">Normal</div>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={normalIntensity}
                        onChange={e => {
                          const val = Number(e.target.value);
                          setNormalIntensity(val);
                          updateIntensity(selectedLED, selectedLayer, 'normal', val);
                        }}
                        className="w-full h-1"
                      />
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {normalIntensity}/10
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full overflow-hidden cursor-pointer border-2 border-blue-400 flex-shrink-0">
                      <input
                        type="color"
                        value={rgbToHex(getLEDColor(selectedLED, selectedLayer, 'pressed'))}
                        onChange={e => {
                          const hex = e.target.value;
                          const r = parseInt(hex.slice(1, 3), 16);
                          const g = parseInt(hex.slice(3, 5), 16);
                          const b = parseInt(hex.slice(5, 7), 16);
                          updateLEDColor(selectedLED, selectedLayer, 'pressed', { r, g, b });
                        }}
                        className="w-full h-full cursor-pointer border-0 appearance-none"
                        style={{
                          backgroundColor: getLEDColor(selectedLED, selectedLayer, 'pressed'),
                          WebkitAppearance: 'none',
                          MozAppearance: 'none',
                        }}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-0.5">Pressed</div>
                      <input
                        type="range"
                        min={1}
                        max={10}
                        value={pressedIntensity}
                        onChange={e => {
                          const val = Number(e.target.value);
                          setPressedIntensity(val);
                          updateIntensity(selectedLED, selectedLayer, 'pressed', val);
                        }}
                        className="w-full h-1"
                      />
                      <div className="text-xs text-muted-foreground mt-0.5">
                        {pressedIntensity}/10
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* Save Config Button - Far Right of Screen */}
      <div className="fixed right-6 bottom-6 z-50">
        <button
          onClick={saveLightingConfig}
          disabled={saving || pendingChanges.size === 0}
          className="flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium shadow-lg"
        >
          {pendingChanges.size > 0 && (
            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary-foreground/20 text-primary-foreground text-xs font-semibold">
              {pendingChanges.size}
            </span>
          )}
          {saving ? 'Saving...' : 'Save Config'}
        </button>
      </div>
    </div>
  );
}

export default Lighting;
