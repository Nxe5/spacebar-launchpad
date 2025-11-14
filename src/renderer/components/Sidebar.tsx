import { useAppStore } from '../store/appStore';

// Simple icon component using Unicode/Emoji
function Icon({ name }: { name: string }) {
  const iconMap: Record<string, string> = {
    keyboard: '⌨️',
    layers: '📚',
    lightbulb: '💡',
    'file-json': '📄',
    upload: '⬆️',
    settings: '⚙️',
    donate: '❤️',
    logs: '📋',
    test: '🧪',
  };

  return <span className="mr-2">{iconMap[name] || '•'}</span>;
}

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
              className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors flex items-center ${
                activeView === item.id
                  ? 'bg-primary text-primary-foreground'
                  : 'hover:bg-accent'
              }`}
            >
              <Icon name={item.icon || ''} />
              {item.label}
            </button>
          ))}
          
          {/* Logs tab - only show for serial devices */}
          {selectedDevice?.capabilities?.serial && (
            <>
              <button
                onClick={() => setActiveView('logs')}
                className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors flex items-center ${
                  activeView === 'logs'
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-accent'
                }`}
              >
                <Icon name="logs" />
                Logs
              </button>
              <button
                onClick={() => setActiveView('serial-test')}
                className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors flex items-center ${
                  activeView === 'serial-test'
                    ? 'bg-primary text-primary-foreground'
                    : 'hover:bg-accent'
                }`}
              >
                <Icon name="test" />
                Serial Test
              </button>
            </>
          )}
          
          {sortedNavigation.length === 0 && !selectedDevice?.capabilities?.serial && (
            <div className="text-center text-xs text-muted-foreground py-2">
              Select a device to view options
            </div>
          )}
        </nav>

        <div className="border-t border-border p-4 space-y-1">
          <button
            onClick={() => setActiveView('settings')}
            className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors flex items-center ${
              activeView === 'settings' ? 'bg-accent' : 'hover:bg-accent'
            }`}
          >
            <Icon name="settings" />
            Settings
          </button>
          <button
            onClick={() => setActiveView('donate')}
            className={`w-full rounded-md px-3 py-2 text-left text-sm transition-colors flex items-center ${
              activeView === 'donate' ? 'bg-accent' : 'hover:bg-accent'
            }`}
          >
            <Icon name="donate" />
            Donate
          </button>
        </div>
      </div>
    </aside>
  );
}

export default Sidebar;
