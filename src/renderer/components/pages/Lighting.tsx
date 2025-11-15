import { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';
import type { LedsConfig } from '../../../shared/types/macropad';
import { registerPageLoad, unregisterPageLoad } from '../MainContent';

function Lighting() {
  const { selectedDevice, isConfigLoaded, markConfigLoaded, markConfigUnloaded, activeView } = useAppStore();
  
  // Initialize with default config so page is always visible (like Macropad page)
  const getDefaultConfig = (): LedsConfig => {
    const defaultLayerName = 'default-led-layer';
    return {
      leds: {
        config: [
          'button-1', 'button-2', 'button-3', 'button-4', 'button-5', 'button-6',
          'button-7', 'button-8', 'button-9', 'button-10', 'button-11', 'button-12',
          'button-13', 'button-14', 'button-15', 'button-16', 'button-17', 'button-18',
        ].map(id => ({
          id,
          layers: {
            [defaultLayerName]: {
              normal: { r: 51, g: 51, b: 51 },
              pressed: { r: 200, g: 200, b: 200 },
              normalIntensity: 10,
              pressedIntensity: 10,
            } as any,
          },
        })),
      },
    };
  };
  
  const [ledsConfig, setLedsConfig] = useState<LedsConfig | null>(getDefaultConfig());
  const [originalLedsConfig, setOriginalLedsConfig] = useState<LedsConfig | null>(getDefaultConfig());
  const [originalFirmwareConfig, setOriginalFirmwareConfig] = useState<any>(null); // Store original firmware format
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedLayer, setSelectedLayer] = useState<string>('default-led-layer');
  const [selectedLED, setSelectedLED] = useState<string | null>(null);
  const [normalIntensity, setNormalIntensity] = useState<number>(10);
  const [pressedIntensity, setPressedIntensity] = useState<number>(10);
  const [pendingChanges, setPendingChanges] = useState<Set<string>>(new Set());

  const loadLightingConfig = async () => {
    // Always set up default config FIRST (synchronously) before any async operations
    const defaultLayerName = 'default-led-layer';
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
              [defaultLayerName]: {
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
    setSelectedLayer(defaultLayerName); // Set default layer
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
          const result = await window.electronAPI.macropad.getConfig(selectedDevice.id, 'leds').catch((err: any) => {
            // Handle fetch/network errors gracefully
            console.warn('[Lighting] Error calling getConfig:', err);
            return { success: false, error: err instanceof Error ? err.message : 'Network error' };
          });
          
          if (result && result.success && result.data) {
            // Store the original firmware config (for merging on save)
            const deviceLeds = result.data;
            setOriginalFirmwareConfig(JSON.parse(JSON.stringify(deviceLeds))); // Deep copy of raw firmware format
            
            // Transform device format to component format
            const transformedConfig: LedsConfig = {
              leds: {
                config: [],
              },
            };

            // Handle both new format (direct) and legacy format (wrapped in leds key)
            // New format (from firmware): { layer-name, active, pin, type, brightness, animation, config: [...] }
            // Legacy format: { leds: { layer-name, config: [...] } }
            let ledConfigArray: any[] | null = null;
            let layerName = 'default-led-layer';
            
            // Check for new format first (direct config array)
            if (deviceLeds.config && Array.isArray(deviceLeds.config)) {
              ledConfigArray = deviceLeds.config;
              layerName = deviceLeds['layer-name'] || 'default-led-layer';
            } 
            // Check for legacy format (wrapped in leds key)
            else if (deviceLeds.leds?.config && Array.isArray(deviceLeds.leds.config)) {
              ledConfigArray = deviceLeds.leds.config;
              layerName = deviceLeds.leds['layer-name'] || 'default-led-layer';
            }

            if (ledConfigArray && ledConfigArray.length > 0) {
              // Set the selected layer to the active layer from device
              if (layerName && layerName !== 'default-led-layer') {
                setSelectedLayer(layerName);
              }

              transformedConfig.leds.config = ledConfigArray.map((led: any) => {
                // Use button_id if available (it's already in format "button-1"), otherwise use id
                // Handle both "led-1" and "button-1" formats
                let ledId = led.button_id || led.id;
                if (ledId && ledId.startsWith('led-')) {
                  ledId = ledId.replace('led-', 'button-');
                }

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
            } else {
              console.warn('[Lighting] No LED config array found in device response:', deviceLeds);
              // Keep default config already set
            }

            setLedsConfig(transformedConfig);
            setOriginalLedsConfig(JSON.parse(JSON.stringify(transformedConfig))); // Deep copy
            
            // Mark config as loaded on success
            if (selectedDevice) {
              markConfigLoaded(selectedDevice.id, 'leds');
            }
          } else {
            // Fallback to default config if load fails
            console.warn('Failed to load lighting config, using default:', result?.error || 'Unknown error');
            // Keep default config already set
            // Mark as unloaded on error so user can retry
            if (selectedDevice) {
              markConfigUnloaded(selectedDevice.id, 'leds');
            }
          }
        } catch (err) {
          console.error('Error loading lighting config, using default:', err);
          // Keep default config already set - don't set error state to avoid blank screen
          // Mark as unloaded on error so user can retry
          if (selectedDevice) {
            markConfigUnloaded(selectedDevice.id, 'leds');
          }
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

  // Register load function with MainContent
  // Define loadLightingConfigWrapper inside useEffect to avoid dependency issues
  useEffect(() => {
    if (activeView === 'lighting') {
      const loadLightingConfigWrapper = async () => {
        await loadLightingConfig();
      };
      
      registerPageLoad('lighting', 'leds', loadLightingConfigWrapper, loading);
      
      return () => {
        unregisterPageLoad('lighting');
      };
    }
  }, [activeView, loading]);

  // Auto-load if config was previously loaded (unless there's an error)
  // Note: ledsConfig is always initialized with default data, so we check if we've loaded from device
  useEffect(() => {
    const hasLoaded = selectedDevice && isConfigLoaded(selectedDevice.id, 'leds');
    // Only reload if we haven't successfully loaded from device yet
    // Check if we have real data by checking if originalFirmwareConfig is set
    if (hasLoaded && !originalFirmwareConfig && !loading && !error) {
      loadLightingConfig();
    }
  }, [selectedDevice?.id, isConfigLoaded, loading, error, originalFirmwareConfig]);

  const saveLightingConfig = async () => {
    if (!ledsConfig || pendingChanges.size === 0) return;

    setSaving(true);
    setError(null);

    try {
      if (window.electronAPI?.macropad) {
        // Start with the original firmware config to preserve all fields
        // Handle both new format (direct) and legacy format (wrapped in leds key)
        let firmwareFormat: any;
        
        if (originalFirmwareConfig) {
          firmwareFormat = JSON.parse(JSON.stringify(originalFirmwareConfig)); // Deep copy
          
          // If it's in new format (direct config), wrap it for leds:load command
          if (firmwareFormat.config && Array.isArray(firmwareFormat.config) && !firmwareFormat.leds) {
            firmwareFormat = {
              leds: {
                'layer-name': firmwareFormat['layer-name'] || selectedLayer || 'default-led-layer',
                active: firmwareFormat.active !== undefined ? firmwareFormat.active : true,
                pin: firmwareFormat.pin,
                type: firmwareFormat.type,
                brightness: firmwareFormat.brightness,
                animation: firmwareFormat.animation,
                config: firmwareFormat.config,
              },
            };
          }
          // If it's already in legacy format (wrapped), ensure it has the leds key
          else if (!firmwareFormat.leds) {
            firmwareFormat = {
              leds: {
                'layer-name': selectedLayer || 'default-led-layer',
                active: true,
                config: [],
              },
            };
          }
        } else {
          // No original config - create new structure
          firmwareFormat = {
            leds: {
              'layer-name': selectedLayer || 'default-led-layer',
              active: true,
              config: [],
            },
          };
        }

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
        
        // The IPC handler wraps data in { leds: data }, so we need to pass just the leds object content
        // firmwareFormat is already { leds: {...} }, so we extract the inner leds object
        const dataToSend = firmwareFormat.leds || firmwareFormat;
        
        console.log(
          '[Lighting] Saving LEDs in firmware format (merged with original):',
          JSON.stringify(dataToSend, null, 2)
        );

        const result = await window.electronAPI.macropad.updateConfig(
          selectedDevice?.id || '',
          'leds',
          dataToSend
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

  // Get unique layers from all LEDs - always show at least the default layer
  const availableLayers = ledsConfig
    ? Array.from(new Set(ledsConfig.leds.config.flatMap(led => Object.keys(led.layers))))
    : ['default-led-layer'];

  // Always use ledsConfig (either loaded or default)
  const displayLedsConfig = ledsConfig || {
    leds: {
      config: [],
    },
  };

  return (
    <div className="flex flex-1 flex-col overflow-auto">
      {displayLedsConfig && displayLedsConfig.leds && displayLedsConfig.leds.config.length > 0 && (
        <>
          {/* Layer Dropdown - Above Macropad Grid (similar to Macropad page) */}
          {availableLayers.length > 0 && (
            <div className="flex justify-center mb-6">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-muted-foreground">Layer:</label>
                <select
                  value={selectedLayer}
                  onChange={e => setSelectedLayer(e.target.value)}
                  className="px-3 py-1.5 text-sm rounded-md border border-border bg-background hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  {availableLayers.map(layer => (
                    <option key={layer} value={layer}>
                      {layer}
                    </option>
                  ))}
                </select>
              </div>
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
                  const previewNormal = isButton && displayLedsConfig
                    ? getLEDColor(comp.id, selectedLayer, 'normal')
                    : 'transparent';
                  const previewPressed = isButton && displayLedsConfig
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
                        const led = (displayLedsConfig as any)?.leds?.config?.find(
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
          {selectedLED && displayLedsConfig && (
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
