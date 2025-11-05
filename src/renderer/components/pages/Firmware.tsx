import { useState } from 'react';

function Firmware() {
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  const checkForUpdates = async () => {
    setChecking(true);
    setStatus(null);
    await new Promise((r) => setTimeout(r, 1000));
    setChecking(false);
    setStatus('You are on the latest firmware.');
  };

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = (e.target.files || [])[0];
    if (!file) return;
    // Mock upload
    setStatus(`Selected firmware: ${file.name}`);
  };

  return (
    <div className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Firmware</h1>
        <p className="text-sm text-muted-foreground mt-1">Check for updates or upload custom firmware</p>
      </div>

      <div className="max-w-xl space-y-6">
        <section className="rounded-lg border border-border bg-card p-6">
          <div className="flex items-center gap-3">
            <button
              onClick={checkForUpdates}
              disabled={checking}
              className="px-3 py-2 rounded-md bg-primary text-primary-foreground disabled:opacity-50"
            >
              {checking ? 'Checking…' : 'Check for updates'}
            </button>
            <label className="inline-flex items-center px-3 py-2 rounded-md bg-accent cursor-pointer hover:bg-accent/80 text-sm">
              <input type="file" accept=".bin,.img" className="hidden" onChange={onUpload} />
              Upload Firmware
            </label>
          </div>
          {status && <div className="mt-4 text-sm text-muted-foreground">{status}</div>}
        </section>
      </div>
    </div>
  );
}

export default Firmware;
