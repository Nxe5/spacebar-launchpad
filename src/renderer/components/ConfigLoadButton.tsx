import { useAppStore } from '../store/appStore';

interface ConfigLoadButtonProps {
  configType: string;
  onLoad: () => Promise<void>;
  loading?: boolean;
  disabled?: boolean;
}

export default function ConfigLoadButton({
  configType,
  onLoad,
  loading = false,
  disabled = false,
}: ConfigLoadButtonProps) {
  const { selectedDevice, isConfigLoaded, markConfigUnloaded } = useAppStore();
  
  if (!selectedDevice) {
    return null;
  }

  const isLoaded = isConfigLoaded(selectedDevice.id, configType);
  const isDisabled = disabled || loading || !selectedDevice?.connected || !selectedDevice?.serialPort;

  const handleClick = async () => {
    if (isLoaded) {
      // Refresh: mark as unloaded first, then reload
      markConfigUnloaded(selectedDevice.id, configType);
    }
    await onLoad();
  };

  return (
    <button
      onClick={handleClick}
      disabled={isDisabled}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-medium transition-colors"
      title={isLoaded ? 'Refresh configuration from device' : 'Load configuration from device'}
    >
      {loading ? (
        <>
          <svg className="animate-spin h-3.5 w-3.5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <span>{isLoaded ? 'Refreshing...' : 'Loading...'}</span>
        </>
      ) : isLoaded ? (
        <>
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <span>Refresh</span>
        </>
      ) : (
        <>
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
          </svg>
          <span>Load</span>
        </>
      )}
    </button>
  );
}

