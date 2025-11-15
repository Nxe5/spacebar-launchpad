import { useState, useRef, useEffect } from 'react';
import { useAppStore } from '../store/appStore';
import Settings from './pages/Settings';
import Donation from './pages/Donation';
import Pentesting from './pages/Pentesting';
import Music from './pages/Music';
import Applications from './pages/Applications';
import Firmware from './pages/Firmware';
import Data from './pages/Data';
import Macros from './pages/Macros';
import Lighting from './pages/Lighting';
import KeyBinding from './pages/KeyBinding';
import Macropad from './pages/Macropad';
import RawConfig from './pages/RawConfig';
import Logs from './pages/Logs';
import SerialTest from './pages/SerialTest';
import ConfigLoadButton from './ConfigLoadButton';

// Global registry for page load functions
const pageLoadFunctions = new Map<string, () => Promise<void>>();
const pageConfigTypes = new Map<string, string>();
const pageLoadingStates = new Map<string, boolean>();
const registrationListeners = new Set<() => void>();

// Notify listeners when registration changes
function notifyRegistrationChange() {
  registrationListeners.forEach(listener => listener());
}

export function registerPageLoad(view: string, configType: string, loadFn: () => Promise<void>, loading: boolean) {
  pageLoadFunctions.set(view, loadFn);
  pageConfigTypes.set(view, configType);
  pageLoadingStates.set(view, loading);
  notifyRegistrationChange();
}

export function unregisterPageLoad(view: string) {
  pageLoadFunctions.delete(view);
  pageConfigTypes.delete(view);
  pageLoadingStates.delete(view);
  notifyRegistrationChange();
}

function MainContent() {
  const { selectedDevice, activeView, navigation } = useAppStore();
  const [showMacroHelp, setShowMacroHelp] = useState(false);
  const [pageLoading, setPageLoading] = useState(false);
  
  // Get load function and config type for current view
  // Use state to trigger re-renders when registration changes
  const [loadFn, setLoadFn] = useState<(() => Promise<void>) | undefined>(() => pageLoadFunctions.get(activeView));
  const [configType, setConfigType] = useState<string | undefined>(() => pageConfigTypes.get(activeView));
  const [isLoading, setIsLoading] = useState<boolean>(() => pageLoadingStates.get(activeView) || false);
  
  // Update when activeView changes or when registration updates
  useEffect(() => {
    const updateLoadState = () => {
      const newLoadFn = pageLoadFunctions.get(activeView);
      const newConfigType = pageConfigTypes.get(activeView);
      const newIsLoading = pageLoadingStates.get(activeView) || pageLoading;
      
      // Only update state if values actually changed to prevent infinite loops
      setLoadFn(prev => {
        const current = pageLoadFunctions.get(activeView);
        return current !== prev ? current : prev;
      });
      setConfigType(prev => {
        const current = pageConfigTypes.get(activeView);
        return current !== prev ? current : prev;
      });
      setIsLoading(prev => {
        const current = pageLoadingStates.get(activeView) || pageLoading;
        return current !== prev ? current : prev;
      });
    };
    
    updateLoadState();
    
    // Listen for registration changes
    const listener = () => updateLoadState();
    registrationListeners.add(listener);
    
    return () => {
      registrationListeners.delete(listener);
    };
  }, [activeView, pageLoading]);

  // Handle settings page (available regardless of device selection)
  if (activeView === 'settings') {
    return <Settings />;
  }

  // Handle donation page (available regardless of device selection)
  if (activeView === 'donate') {
    return <Donation />;
  }

  // If no device is selected, show placeholder
  if (!selectedDevice) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-muted-foreground">
            No device found
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Connect a device to get started
          </p>
        </div>
      </main>
    );
  }

  // Get the current navigation item details
  const currentNavItem = navigation.find((item) => item.id === activeView);
  const navLabel = currentNavItem?.label || activeView;
  const isRoutedView = ['applications', 'music', 'firmware', 'data', 'pentesting', 'wifi', 'bluetooth', 'macropad', 'macros', 'lighting', 'keybinding', 'raw-config', 'logs', 'serial-test'].includes(activeView);

  // Render device-specific component based on active view
  // For now, show a placeholder with device info
  return (
    <main className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 flex-1">
            <div>
            <h1 className="text-2xl font-bold">
              {activeView === 'macros' 
                ? 'Macros'
                : activeView === 'raw-config'
                ? 'Raw Config'
                : activeView === 'firmware'
                ? 'Firmware'
                : activeView === 'lighting'
                ? 'Lighting'
                : activeView === 'logs'
                ? 'Logs'
                : activeView === 'serial-test'
                ? 'Serial Test'
                : selectedDevice.name}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              {activeView === 'macropad' 
                ? 'Configure buttons, encoders, and display'
                : activeView === 'macros'
                ? 'Create and manage macro sequences'
                : activeView === 'raw-config'
                ? 'Edit configuration files directly'
                : activeView === 'firmware'
                ? 'Check for updates or upload custom firmware'
                : activeView === 'lighting'
                ? 'Configure RGB lighting for each key'
                : activeView === 'logs'
                ? 'View device boot logs and serial output'
                : activeView === 'serial-test'
                ? 'Test all serial commands sequentially'
                : `${selectedDevice.type} • ${selectedDevice.connected ? 'Connected' : 'Simulated Mode'}`}
            </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activeView === 'macros' && (
              <div className="relative">
                <button
                  onClick={() => setShowMacroHelp(!showMacroHelp)}
                  className="rounded-full p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  title="Macro creation help"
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
                {showMacroHelp && (
                  <div className="absolute left-0 top-full mt-2 z-50 w-[600px] max-h-[80vh] overflow-y-auto rounded-lg border border-border bg-card shadow-lg p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-lg font-semibold">Macro Creation Guide</h3>
                      <button
                        onClick={() => setShowMacroHelp(false)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                    
                    <div className="space-y-6 text-sm">
                      <section>
                        <h4 className="font-semibold mb-2 text-primary">Macro Structure</h4>
                        <p className="text-muted-foreground mb-3">
                          A macro is defined as a JSON object with the following structure:
                        </p>
                        <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">
{`{
  "id": "unique_macro_id",
  "name": "Display Name",
  "description": "Description of what this macro does",
  "commands": [
    // Array of command objects
  ]
}`}
                        </pre>
                        <ul className="mt-3 space-y-1 text-muted-foreground">
                          <li><strong className="text-foreground">id</strong> (string): A unique identifier for the macro</li>
                          <li><strong className="text-foreground">name</strong> (string): A display name for the macro</li>
                          <li><strong className="text-foreground">description</strong> (string): A description of what the macro does</li>
                          <li><strong className="text-foreground">commands</strong> (array): An array of command objects that define the actions to perform</li>
                        </ul>
                      </section>

                      <section>
                        <h4 className="font-semibold mb-2 text-primary">Complete Example</h4>
                        <p className="text-muted-foreground mb-3">
                          Here's a complete example of a macro that opens iTerm via Spotlight:
                        </p>
                        <pre className="bg-muted p-3 rounded-md text-xs overflow-x-auto">
{`{
  "id": "open_iterm_spotlight",
  "name": "Open iTerm via Spotlight",
  "description": "Opens Spotlight and launches iTerm",
  "commands": [
    {
      "type": "key_press",
      "report": ["0x08", "0x00", "0x2C", "0x00", "0x00", "0x00", "0x00", "0x00"]
    },
    {
      "type": "delay",
      "milliseconds": 300
    },
    {
      "type": "type_text",
      "text": "iterm"
    },
    {
      "type": "delay",
      "milliseconds": 200
    },
    {
      "type": "key_press",
      "report": ["0x00", "0x00", "0x28", "0x00", "0x00", "0x00", "0x00", "0x00"]
    }
  ]
}`}
                        </pre>
                      </section>

                      <section>
                        <h4 className="font-semibold mb-2 text-primary">Command Types</h4>
                        <div className="space-y-4">
                          <div className="bg-muted/50 p-3 rounded-md">
                            <h5 className="font-medium mb-1">key_press</h5>
                            <p className="text-xs text-muted-foreground mb-2">Simulates pressing and releasing a key</p>
                            <pre className="bg-background p-2 rounded text-xs">{`{"type": "key_press", "report": ["0x00", "0x00", "0x28", ...]}`}</pre>
                          </div>
                          <div className="bg-muted/50 p-3 rounded-md">
                            <h5 className="font-medium mb-1">delay</h5>
                            <p className="text-xs text-muted-foreground mb-2">Pauses execution for specified milliseconds</p>
                            <pre className="bg-background p-2 rounded text-xs">{`{"type": "delay", "milliseconds": 300}`}</pre>
                          </div>
                          <div className="bg-muted/50 p-3 rounded-md">
                            <h5 className="font-medium mb-1">type_text</h5>
                            <p className="text-xs text-muted-foreground mb-2">Types a string of text</p>
                            <pre className="bg-background p-2 rounded text-xs">{`{"type": "type_text", "text": "Hello, World!"}`}</pre>
                          </div>
                          <div className="bg-muted/50 p-3 rounded-md">
                            <h5 className="font-medium mb-1">mouse_click</h5>
                            <p className="text-xs text-muted-foreground mb-2">Clicks a mouse button (1=left, 2=right, 3=middle)</p>
                            <pre className="bg-background p-2 rounded text-xs">{`{"type": "mouse_click", "button": 1, "clicks": 1}`}</pre>
                          </div>
                          <div className="bg-muted/50 p-3 rounded-md">
                            <h5 className="font-medium mb-1">mouse_scroll</h5>
                            <p className="text-xs text-muted-foreground mb-2">Scrolls the mouse wheel</p>
                            <pre className="bg-background p-2 rounded text-xs">{`{"type": "mouse_scroll", "amount": 1}`}</pre>
                          </div>
                          <div className="bg-muted/50 p-3 rounded-md">
                            <h5 className="font-medium mb-1">consumer_press</h5>
                            <p className="text-xs text-muted-foreground mb-2">Presses media/consumer control keys</p>
                            <pre className="bg-background p-2 rounded text-xs">{`{"type": "consumer_press", "report": ["0x00", "0x00", "0xCD", "0x00"]}`}</pre>
                          </div>
                        </div>
                      </section>

                      <section>
                        <h4 className="font-semibold mb-2 text-primary">Best Practices</h4>
                        <ul className="space-y-2 text-muted-foreground">
                          <li className="flex items-start gap-2">
                            <span className="text-primary mt-0.5">•</span>
                            <span><strong className="text-foreground">Use descriptive names and descriptions</strong>: Make it clear what the macro does</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-primary mt-0.5">•</span>
                            <span><strong className="text-foreground">Keep macros simple</strong>: Break complex actions into multiple macros</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-primary mt-0.5">•</span>
                            <span><strong className="text-foreground">Use delays appropriately</strong>: Add delays between commands to ensure they execute correctly</span>
                          </li>
                          <li className="flex items-start gap-2">
                            <span className="text-primary mt-0.5">•</span>
                            <span><strong className="text-foreground">Test your macros</strong>: Always test macros to ensure they work as expected</span>
                          </li>
                        </ul>
                      </section>
                    </div>
                  </div>
                )}
              </div>
            )}
            {loadFn && configType && (
              <ConfigLoadButton
                configType={configType}
                onLoad={async () => {
                  setPageLoading(true);
                  try {
                    await loadFn();
                  } finally {
                    setPageLoading(false);
                  }
                }}
                loading={isLoading}
                disabled={!selectedDevice?.connected || !selectedDevice?.serialPort}
              />
            )}
          </div>
          {!selectedDevice.connected && (
            <div className="rounded-md bg-yellow-500/10 border border-yellow-500/20 px-3 py-1.5">
              <span className="text-xs text-yellow-600 dark:text-yellow-400">
                Development Mode
              </span>
            </div>
          )}
        </div>
      </div>

        {/* Device-specific routed content - these render their own containers */}
        {activeView === 'pentesting' && <Pentesting />}
        {activeView === 'firmware' && <Firmware />}
        {activeView === 'data' && <Data />}
        {activeView === 'music' && <Music />}
        {activeView === 'applications' && <Applications />}
        {activeView === 'macropad' && <Macropad />}
        {activeView === 'macros' && <Macros />}
        {activeView === 'lighting' && <Lighting />}
        {activeView === 'keybinding' && <KeyBinding />}
        {activeView === 'raw-config' && <RawConfig />}
        {activeView === 'logs' && <Logs />}
        {activeView === 'serial-test' && <SerialTest />}

      {/* Overlay to close help when clicking outside */}
      {showMacroHelp && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowMacroHelp(false)}
        />
      )}

      {/* Fallback for non-routed views */}
      {!isRoutedView && (
        <div className="flex-1 rounded-lg border border-border bg-card p-6">
          <div className="mb-4">
            <h2 className="text-xl font-semibold mb-2">{navLabel}</h2>
            <p className="text-sm text-muted-foreground">
              View: <span className="font-mono">{activeView}</span>
            </p>
          </div>
          <div className="mt-6 p-4 rounded-md bg-muted/50">
            <p className="text-sm text-muted-foreground">
              Device module component for <strong>{navLabel}</strong> will be loaded here.
              This is a placeholder for the {selectedDevice.name} device configuration interface.
            </p>
          </div>
        </div>
      )}
    </main>
  );
}

export default MainContent;

