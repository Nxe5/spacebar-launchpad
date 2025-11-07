import React from 'react';
import { useAppStore } from '../store/appStore';

function Header() {
  const { selectedDevice, connectedDevices, refreshDevices } = useAppStore();
  const [isRefreshing, setIsRefreshing] = React.useState(false);

  // Debug: Log devices when they change
  React.useEffect(() => {
    console.log('[Header] ========================================');
    console.log('[Header] Connected devices changed');
    console.log('[Header] Device count:', connectedDevices.length);
    console.log('[Header] Devices:', connectedDevices);
    connectedDevices.forEach((device, index) => {
      console.log(`[Header]   ${index + 1}. ${device.name} (${device.id})`);
    });
    console.log('[Header] Selected device:', selectedDevice?.name || 'None');
    console.log('[Header] ========================================');
  }, [connectedDevices, selectedDevice]);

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
                connectedDevices.map((device) => (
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
              setIsRefreshing(true);
              try {
                await refreshDevices();
                // Ensure minimum spin duration for visual feedback
                await new Promise(resolve => setTimeout(resolve, 500));
              } finally {
                setIsRefreshing(false);
              }
            }}
            disabled={isRefreshing}
            className="rounded-md border border-border bg-background p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title="Refresh devices"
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
      </div>
    </header>
  );
}

export default Header;

