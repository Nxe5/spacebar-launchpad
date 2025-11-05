import { useState } from 'react';

type Track = { name: string; size: number; folder?: string };

function formatBytes(bytes: number) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function Music() {
  const [tracks, setTracks] = useState<Track[]>([]);

  const onAddFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const newTracks: Track[] = files.map((f) => ({ name: f.name, size: f.size, folder: (f as any).webkitRelativePath?.split('/')?.slice(0, -1)?.join('/') }));
    setTracks((prev) => [...prev, ...newTracks]);
  };

  return (
    <div className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Music</h1>
        <p className="text-sm text-muted-foreground mt-1">Add tracks and manage your library (development preview)</p>
      </div>

      <div className="rounded-lg border border-border bg-card p-6">
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center px-3 py-2 rounded-md bg-primary text-primary-foreground cursor-pointer hover:bg-primary/90">
            <input type="file" accept="audio/*" multiple className="hidden" onChange={onAddFiles} />
            Add Music Files
          </label>

          <label className="inline-flex items-center px-3 py-2 rounded-md bg-accent cursor-pointer hover:bg-accent/80">
            <input type="file" webkitdirectory="" directory="" className="hidden" onChange={onAddFiles} />
            Import Folder
          </label>
        </div>

        <div className="mt-6">
          {tracks.length === 0 ? (
            <p className="text-sm text-muted-foreground">No tracks yet. Add some music files to get started.</p>
          ) : (
            <div className="space-y-2">
              {tracks.map((t, i) => (
                <div key={i} className="flex items-center justify-between rounded-md border border-border p-2 text-sm">
                  <div>
                    <div className="font-medium">{t.name}</div>
                    <div className="text-xs text-muted-foreground">{t.folder || '—'}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">{formatBytes(t.size)}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Music;
