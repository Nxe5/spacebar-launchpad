import { useState } from 'react';

type Network = { ssid: string; signal: number; channel: number; security?: string };

function WiFi() {
  const [scanning, setScanning] = useState(false);
  const [networks, setNetworks] = useState<Network[]>([]);

  const scan = async () => {
    setScanning(true);
    await new Promise((r) => setTimeout(r, 1000));
    setNetworks([
      { ssid: 'CafeNet', signal: -45, channel: 6, security: 'WPA2' },
      { ssid: 'IoT-Guest', signal: -68, channel: 11, security: 'Open' },
      { ssid: 'Home-2G', signal: -58, channel: 1, security: 'WPA3' },
    ]);
    setScanning(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold">Wi‑Fi</h3>
        <button
          onClick={scan}
          disabled={scanning}
          className="px-3 py-1.5 rounded-md bg-primary text-primary-foreground disabled:opacity-50"
        >
          {scanning ? 'Scanning…' : 'Scan'}
        </button>
      </div>

      <div className="space-y-2 text-sm">
        {networks.length === 0 ? (
          <p className="text-muted-foreground">No networks found yet.</p>
        ) : (
          networks.map((n, i) => (
            <div key={i} className="flex items-center justify-between rounded-md border border-border p-2">
              <div>
                <div className="font-medium">{n.ssid || '<hidden>'}</div>
                <div className="text-xs text-muted-foreground">Ch {n.channel} • {n.security || '—'}</div>
              </div>
              <div className="text-xs text-muted-foreground">{n.signal} dBm</div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default WiFi;
