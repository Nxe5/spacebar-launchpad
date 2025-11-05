import { useAppStore } from '../store/appStore';

function Header() {
  const { selectedDevice, connectedDevices } = useAppStore();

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
          <select
            className="rounded-md border border-border bg-background px-3 py-1.5 text-sm"
            value={selectedDevice?.id || ''}
            onChange={(e) => {
              const device = connectedDevices.find((d) => d.id === e.target.value);
              if (device) {
                useAppStore.getState().setSelectedDevice(device);
              }
            }}
          >
            <option value="">No device selected</option>
            {connectedDevices.map((device) => (
              <option key={device.id} value={device.id}>
                {device.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <div
            className={`h-2 w-2 rounded-full ${
              selectedDevice ? 'bg-green-500' : 'bg-gray-500'
            }`}
          ></div>
          <span className="text-xs text-muted-foreground">
            {selectedDevice ? 'Connected' : 'Disconnected'}
          </span>
        </div>
      </div>
    </header>
  );
}

export default Header;

