import { useAppStore } from '../store/appStore';
import Settings from './pages/Settings';
import Donation from './pages/Donation';
import Pentesting from './pages/Pentesting';
import Music from './pages/Music';
import Applications from './pages/Applications';
import Firmware from './pages/Firmware';
import Data from './pages/Data';

function MainContent() {
  const { selectedDevice, activeView, navigation } = useAppStore();

  // Handle settings page (available regardless of device selection)
  if (activeView === 'settings') {
    return <Settings />;
  }

  // Handle donation page (available regardless of device selection)
  if (activeView === 'donate') {
    return <Donation />;
  }

  // If no device is selected, show placeholder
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

  // Get the current navigation item details
  const currentNavItem = navigation.find((item) => item.id === activeView);
  const navLabel = currentNavItem?.label || activeView;
  const isRoutedView = ['applications', 'music', 'firmware', 'data', 'pentesting', 'wifi', 'bluetooth'].includes(activeView);

  // Render device-specific component based on active view
  // For now, show a placeholder with device info
  return (
    <main className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">{selectedDevice.name}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {selectedDevice.type} • {selectedDevice.connected ? 'Connected' : 'Simulated Mode'}
            </p>
          </div>
          {!selectedDevice.connected && (
            <div className="rounded-md bg-yellow-500/10 border border-yellow-500/20 px-3 py-1.5">
              <span className="text-xs text-yellow-600 dark:text-yellow-400">
                Development Mode
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 rounded-lg border border-border bg-card p-6">
        {!isRoutedView && (
          <div className="mb-4">
            <h2 className="text-xl font-semibold mb-2">{navLabel}</h2>
            <p className="text-sm text-muted-foreground">
              View: <span className="font-mono">{activeView}</span>
            </p>
          </div>
        )}

        {/* Device-specific routed content */}
        {activeView === 'pentesting' && <Pentesting />}
        {activeView === 'firmware' && <Firmware />}
        {activeView === 'data' && <Data />}
        {activeView === 'music' && <Music />}
        {activeView === 'applications' && <Applications />}

        {/* Fallback placeholder */}
        {activeView !== 'pentesting' && activeView !== 'music' && activeView !== 'applications' && (
          <div className="mt-6 p-4 rounded-md bg-muted/50">
            <p className="text-sm text-muted-foreground">
              Device module component for <strong>{navLabel}</strong> will be loaded here.
              This is a placeholder for the {selectedDevice.name} device configuration interface.
            </p>
          </div>
        )}
      </div>
    </main>
  );
}

export default MainContent;

