import { useEffect, useState } from 'react';

type AppItem = { id: string; name: string; description?: string };

function Applications() {
  const [apps, setApps] = useState<AppItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('nano_apps');
      if (raw) setApps(JSON.parse(raw));
    } catch {}
  }, []);

  const save = (next: AppItem[]) => {
    setApps(next);
    localStorage.setItem('nano_apps', JSON.stringify(next));
  };

  const removeApp = (id: string) => {
    const next = apps.filter((a) => a.id !== id);
    save(next);
  };

  const filtered = apps; // general list

  return (
    <div className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Applications</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage apps on the Nano‑01 (development preview)</p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">Installed Applications</h2>
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground">No applications yet.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((app) => (
                <div key={app.id} className="flex items-center justify-between rounded-md border border-border p-2 text-sm">
                  <div>
                    <div className="font-medium">{app.name}</div>
                    {app.description && (
                      <div className="text-xs text-muted-foreground">{app.description}</div>
                    )}
                  </div>
                  <button onClick={() => removeApp(app.id)} className="text-xs px-2 py-1 rounded-md bg-accent">
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default Applications;
