import { useAppStore } from '../store/appStore';

function Sidebar() {
  const { selectedDevice, navigation, activeView, setActiveView } = useAppStore();

  if (!selectedDevice) {
    return (
      <aside className="w-64 border-r border-border bg-card">
        <div className="flex h-full flex-col p-4">
          <div className="text-center text-sm text-muted-foreground">
            Select a device to view options
          </div>
          <div className="mt-auto space-y-2">
            <button
              onClick={() => setActiveView('settings')}
              className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
            >
              Settings
            </button>
            <button
              onClick={() => setActiveView('donate')}
              className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-accent"
            >
              Donate
            </button>
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-64 border-r border-border bg-card">
      <div className="flex h-full flex-col">
        <nav className="flex-1 space-y-1 p-4">
          {navigation.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
                activeView === item.id
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-accent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="border-t border-border p-4">
          <button
            onClick={() => setActiveView('settings')}
            className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
              activeView === 'settings' ? 'bg-accent' : 'hover:bg-accent'
            }`}
          >
            Settings
          </button>
          <button
            onClick={() => setActiveView('donate')}
            className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors ${
              activeView === 'donate' ? 'bg-accent' : 'hover:bg-accent'
            }`}
          >
            Donate
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;

