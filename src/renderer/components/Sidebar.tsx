import { useAppStore } from '../store/appStore';

function Sidebar() {
  const { selectedDevice, navigation, activeView, setActiveView } = useAppStore();

  // Sort navigation items by order if available
  const sortedNavigation = [...navigation].sort((a, b) => {
    const aOrder = (a as { order?: number }).order ?? 999;
    const bOrder = (b as { order?: number }).order ?? 999;
    return aOrder - bOrder;
  });

  return (
    <aside className="w-64 border-r border-border bg-card">
      <div className="flex h-full flex-col">
        <nav className="flex-1 space-y-1 p-4">
          {sortedNavigation.map((item) => (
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
          {sortedNavigation.length === 0 && (
            <div className="text-center text-xs text-muted-foreground py-2">
              Select a device to view options
            </div>
          )}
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

