function Data() {
  // Mock values; later this will come from device IPC
  const usage = {
    total: '4 GB',
    used: '1.2 GB',
    free: '2.8 GB',
  };
  const files = [
    { path: '/music/lofi/track01.flac', size: '32 MB' },
    { path: '/apps/wifi/deauth.bin', size: '128 KB' },
    { path: '/apps/bluetooth/scanner.bin', size: '96 KB' },
  ];

  return (
    <div className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Data</h1>
        <p className="text-sm text-muted-foreground mt-1">Overview of on-device data (mock)</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">Storage Usage</h2>
          <div className="text-sm space-y-1">
            <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span className="font-mono">{usage.total}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Used</span><span className="font-mono">{usage.used}</span></div>
            <div className="flex justify-between"><span className="text-muted-foreground">Free</span><span className="font-mono">{usage.free}</span></div>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-6 md:col-span-2">
          <h2 className="text-lg font-semibold mb-4">Files</h2>
          <div className="space-y-2 text-sm">
            {files.map((f, i) => (
              <div key={i} className="flex items-center justify-between rounded-md border border-border p-2">
                <div className="font-mono truncate">{f.path}</div>
                <div className="text-xs text-muted-foreground ml-3">{f.size}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default Data;
