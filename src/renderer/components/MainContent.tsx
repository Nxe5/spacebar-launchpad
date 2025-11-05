import { useAppStore } from '../store/appStore';

function MainContent() {
  const { selectedDevice, activeView } = useAppStore();

  if (!selectedDevice) {
    return (
      <main className="flex flex-1 items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-semibold text-muted-foreground">
            No device selected
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Connect a device to get started
          </p>
        </div>
      </main>
    );
  }

  // Render device-specific component based on active view
  // For now, show a placeholder
  return (
    <main className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-4">
        <h1 className="text-2xl font-bold">{selectedDevice.name}</h1>
        <p className="text-sm text-muted-foreground">Active view: {activeView}</p>
      </div>

      <div className="flex-1 rounded-lg border border-border bg-card p-6">
        <p className="text-muted-foreground">
          Device module content will be loaded here for view: {activeView}
        </p>
      </div>
    </main>
  );
}

export default MainContent;

