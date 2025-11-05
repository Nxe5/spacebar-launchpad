import { useState } from 'react';

type BtDevice = { name: string; mac: string; rssi: number };

function Bluetooth() {
  const [scanning, setScanning] = useState(false);
  const [devices, setDevices] = useState<BtDevice[]>([]);

  const scan = async () => {
    setScanning(true);
    await new Promise((r) => setTimeout(r, 1000));
    setDevices([
      { name: 'Headset', mac: 'AA:BB:CC:DD:EE:02', rssi: -58 },
      { name: 'KB-01', mac: 'AA:BB:CC:DD:EE:01', rssi: -40 },
    ]);
    setScanning(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Bluetooth</h3>
        <button
          onClick={scan}
          disabled={scanning}
          className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground disabled:opacity-50"
        >
          {scanning ? 'Scanning…' : 'Scan'}
        </button>
      </div>

      <div className="space-y-2 text-sm">
        {devices.length === 0 ? (
          <p className="text-muted-foreground">No devices found yet.</p>
        ) : (
          devices.map((d, i) => (
            <div key={i} className="flex items-center justify-between rounded-md border border-border p-2">
              <div>
                <div className="font-medium">{d.name || 'Unknown'}</div>
                <div className="text-xs text-muted-foreground">{d.mac}</div>
              </div>
              <div className="text-xs text-muted-foreground">{d.rssi} dBm</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default Bluetooth;
