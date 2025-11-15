import React from 'react';
import { useAppStore } from '../store/appStore';

function Header() {
  const { selectedDevice, connectedDevices, refreshDevices, setSelectedDevice } = useAppStore();
  const [isRefreshing, setIsRefreshing] = React.useState(false);
  const refreshAbortController = React.useRef<AbortController | null>(null);
  const [showPortAssignment, setShowPortAssignment] = React.useState(false);
  const [availablePorts, setAvailablePorts] = React.useState<Array<{ path: string; manufacturer?: string }>>([]);
  const [loadingPorts, setLoadingPorts] = React.useState(false);
  const [portError, setPortError] = React.useState<string | null>(null);

  // Debug: Log devices when they change
  React.useEffect(() => {
    console.log('[Header] ========================================');
    console.log('[Header] Connected devices changed');
    console.log('[Header] Device count:', connectedDevices.length);
    console.log('[Header] Devices:', connectedDevices);
    connectedDevices.forEach((device, index) => {
      console.log(`[Header]   ${index + 1}. ${device.name} (${device.id}) - Port: ${device.serialPort || 'N/A'} - Connected: ${device.connected}`);
    });
    console.log('[Header] Selected device:', selectedDevice?.name || 'None');
    console.log('[Header] ========================================');
  }, [connectedDevices, selectedDevice]);

  const loadAvailablePorts = async () => {
    // Debug: Check what's available
    console.log('[Header] window.electronAPI available:', !!window.electronAPI);
    console.log('[Header] window.electronAPI.macropad available:', !!window.electronAPI?.macropad);
    if (window.electronAPI?.macropad) {
      console.log('[Header] macropad keys:', Object.keys(window.electronAPI.macropad));
      console.log('[Header] listSerialPorts type:', typeof window.electronAPI.macropad.listSerialPorts);
    }
    
    if (!window.electronAPI?.macropad?.listSerialPorts) {
      const errorMsg = 'electronAPI.macropad.listSerialPorts not available';
      console.error('[Header]', errorMsg);
      console.error('[Header] electronAPI structure:', {
        hasElectronAPI: !!window.electronAPI,
        hasMacropad: !!window.electronAPI?.macropad,
        macropadKeys: window.electronAPI?.macropad ? Object.keys(window.electronAPI.macropad) : [],
      });
      setPortError(errorMsg);
      return;
    }
    setLoadingPorts(true);
    setPortError(null);
    try {
      console.log('[Header] Requesting serial ports...');
      const result = await window.electronAPI.macropad.listSerialPorts();
      console.log('[Header] Serial ports result:', result);
      if (result.success) {
        console.log(`[Header] Received ${result.ports?.length || 0} ports:`, result.ports);
        setAvailablePorts(result.ports || []);
        setPortError(null);
      } else {
        const errorMsg = result.error || 'Unknown error';
        console.error('[Header] Failed to list serial ports:', errorMsg);
        setPortError(errorMsg);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Header] Error loading serial ports:', error);
      setPortError(errorMsg);
    } finally {
      setLoadingPorts(false);
    }
  };

  const handleAssignPort = async (portPath: string) => {
    if (!selectedDevice || !window.electronAPI?.macropad?.assignSerialPort) return;
    
    try {
      const result = await window.electronAPI.macropad.assignSerialPort(selectedDevice.id, portPath);
      if (result.success && result.device) {
        // Create updated device with port assignment
        const updatedDevice = {
          ...selectedDevice,
          serialPort: portPath,
          connected: true,
          capabilities: { ...selectedDevice.capabilities, serial: true },
          manifest: selectedDevice.manifest, // Preserve manifest
        };
        
        // Update the device in the store first
        setSelectedDevice(updatedDevice);
        setShowPortAssignment(false);
        
        // Then refresh devices to update the list (this will merge with the updated device)
        await refreshDevices();
        
        // Re-select the device after refresh to ensure it's still selected
        const state = useAppStore.getState();
        const refreshedDevice = state.connectedDevices.find(d => d.id === selectedDevice.id);
        if (refreshedDevice) {
          setSelectedDevice({
            ...refreshedDevice,
            serialPort: portPath,
            connected: true,
            capabilities: { ...refreshedDevice.capabilities, serial: true },
          });
        }
      } else {
        alert(`Failed to assign port: ${result.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error assigning port:', error);
      alert(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  return (
    <header className="flex h-16 items-center justify-between border-b border-border px-6">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded bg-primary"></div>
          <span className="text-lg font-semibold">Spacebar Labs</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              className="rounded-md border border-border bg-background px-3 py-1.5 pr-8 text-sm appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary"
              value={selectedDevice?.id || ''}
              onChange={(e) => {
                if (e.target.value === '') {
                  useAppStore.getState().setSelectedDevice(null);
                } else {
                  const device = connectedDevices.find((d) => d.id === e.target.value);
                  if (device) {
                    useAppStore.getState().setSelectedDevice(device);
                  }
                }
              }}
            >
              <option value="">No device selected</option>
              {connectedDevices.length > 0 ? (
                // Filter duplicates by using a Map to track seen IDs
                Array.from(
                  new Map(connectedDevices.map(device => [device.id, device])).values()
                ).map((device) => (
                  <option key={device.id} value={device.id}>
                    {device.id}
                  </option>
                ))
              ) : (
                <option value="" disabled>Loading devices...</option>
              )}
            </select>
            <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2">
              <svg className="h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
          
          <button
            onClick={async () => {
              if (isRefreshing) {
                // Cancel discovery if already refreshing
                if (window.electronAPI?.macropad?.cancelDiscovery) {
                  await window.electronAPI.macropad.cancelDiscovery();
                }
                setIsRefreshing(false);
                refreshAbortController.current = null;
              } else {
                // Start discovery
                setIsRefreshing(true);
                refreshAbortController.current = new AbortController();
                try {
                  await refreshDevices();
                  // Ensure minimum spin duration for visual feedback
                  await new Promise(resolve => setTimeout(resolve, 500));
                } finally {
                  setIsRefreshing(false);
                  refreshAbortController.current = null;
                }
              }
            }}
            className="rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title={isRefreshing ? "Cancel discovery" : "Refresh devices"}
          >
            <svg
              className={`h-4 w-4 transition-transform ${isRefreshing ? 'animate-spin' : ''}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {selectedDevice && !selectedDevice.connected && selectedDevice.capabilities?.serial && (
            <button
              onClick={() => {
                setShowPortAssignment(true);
                loadAvailablePorts();
              }}
              className="text-xs px-2 py-1 rounded border border-border bg-background hover:bg-muted"
              title="Assign serial port"
            >
              Assign Port
            </button>
          )}
          <div
            className={`h-2 w-2 rounded-full ${
              selectedDevice?.connected ? 'bg-green-500' : selectedDevice ? 'bg-yellow-500' : 'bg-gray-500'
            }`}
          ></div>
          <span className="text-xs text-muted-foreground">
            {selectedDevice?.connected
              ? 'Connected'
              : selectedDevice
              ? 'Simulated'
              : 'Disconnected'}
          </span>
        </div>
        
        {/* Port Assignment Modal */}
        {showPortAssignment && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-card border border-border rounded-lg p-6 max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold mb-4">Assign Serial Port to {selectedDevice?.name}</h3>
              
              {loadingPorts ? (
                <div className="text-center py-4">Loading ports...</div>
              ) : availablePorts.length === 0 ? (
                <div className="text-center py-4">
                  <div className="text-muted-foreground mb-2">
                    {portError ? (
                      <div>
                        <div className="text-red-500 mb-2">Error: {portError}</div>
                        <div className="text-xs text-muted-foreground">Check the Electron console for details</div>
                      </div>
                    ) : (
                      'No serial ports found'
                    )}
                  </div>
                  <button
                    onClick={loadAvailablePorts}
                    className="text-xs px-3 py-1 rounded border border-border bg-background hover:bg-muted mt-2"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {availablePorts.map((port) => (
                    <button
                      key={port.path}
                      onClick={() => handleAssignPort(port.path)}
                      className="w-full text-left px-3 py-2 rounded border border-border hover:bg-muted transition-colors"
                    >
                      <div className="font-medium">{port.path}</div>
                      {port.manufacturer && (
                        <div className="text-xs text-muted-foreground">{port.manufacturer}</div>
                      )}
                    </button>
                  ))}
                </div>
              )}
              
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setShowPortAssignment(false)}
                  className="px-4 py-2 rounded border border-border hover:bg-muted"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export default Header;

