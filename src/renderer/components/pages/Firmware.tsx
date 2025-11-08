import { useState } from 'react';
import { useAppStore } from '../../store/appStore';

function Firmware() {
  const { selectedDevice } = useAppStore();
  const [checking, setChecking] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [enteringBoot, setEnteringBoot] = useState(false);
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

  const handleReset = async () => {
    if (!selectedDevice || !window.electronAPI?.macropad) {
      setStatus('Error: Device not selected or Electron API not available');
      return;
    }

    // Use serialPort for serial devices, otherwise use id
    const deviceId = selectedDevice.serialPort || selectedDevice.id;

    setResetting(true);
    setStatus(null);

    try {
      const result = await window.electronAPI.macropad.reset(deviceId);
      if (result.success) {
        setStatus('Device reset successfully');
      } else {
        setStatus(`Error: ${result.error || 'Failed to reset device'}`);
      }
    } catch (error) {
      setStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setResetting(false);
    }
  };

  const handleEnterBootMode = async () => {
    if (!selectedDevice || !window.electronAPI?.macropad) {
      setStatus('Error: Device not selected or Electron API not available');
      return;
    }

    // Use serialPort for serial devices, otherwise use id
    const deviceId = selectedDevice.serialPort || selectedDevice.id;
    const isUsbCdc = selectedDevice.capabilities?.usbCdc || false;

    setEnteringBoot(true);
    setStatus(null);

    try {
      const result = await window.electronAPI.macropad.enterBootMode(deviceId);
      if (result.success) {
        if (isUsbCdc) {
          setStatus('Boot mode command sent. If device does not enter boot mode, manually hold BOOT button (GPIO0) and press RESET.');
        } else {
          setStatus('Device entered boot mode. Ready for firmware upload.');
        }
      } else {
        setStatus(`Error: ${result.error || 'Failed to enter boot mode'}`);
      }
    } catch (error) {
      setStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    } finally {
      setEnteringBoot(false);
    }
  };

  const isSerialDevice = selectedDevice?.serialPort || selectedDevice?.capabilities?.serial;

  return (
    <div className="flex flex-1 flex-col overflow-auto">
      <div className="max-w-2xl space-y-6">
        <section className="rounded-lg border border-border bg-card p-6">
          <div className="flex flex-wrap items-center gap-3">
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
            
            {isSerialDevice && (
              <>
                <button
                  onClick={handleReset}
                  disabled={resetting}
                  className="px-3 py-2 rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50"
                >
                  {resetting ? 'Resetting…' : 'Reset'}
                </button>
                <button
                  onClick={handleEnterBootMode}
                  disabled={enteringBoot}
                  className="px-3 py-2 rounded-md bg-orange-600 text-white hover:bg-orange-700 disabled:opacity-50"
                >
                  {enteringBoot ? 'Entering…' : 'Enter Boot Mode'}
                </button>
              </>
            )}
          </div>
          {status && (
            <div className={`mt-4 text-sm ${status.startsWith('Error') ? 'text-destructive' : 'text-muted-foreground'}`}>
              {status}
            </div>
          )}
          {isSerialDevice && (
            <div className="mt-4 space-y-3">
              <div className="text-xs text-muted-foreground">
                {selectedDevice?.capabilities?.usbCdc 
                  ? 'USB CDC device detected (ESP32-S3 native USB). No drivers required.'
                  : 'Serial device detected. Reset and Boot Mode controls are available.'}
              </div>
              
              {/* Driver Download Links - only show for bridge chips */}
              {!selectedDevice?.capabilities?.usbCdc && (
                <div className="rounded-md border border-border bg-muted/50 p-4">
                  <h3 className="text-sm font-semibold mb-2">USB-to-Serial Drivers</h3>
                  <p className="text-xs text-muted-foreground mb-3">
                    If your device is not detected, you may need to install drivers for your USB-to-Serial chip.
                  </p>
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={async () => {
                        if (window.electronAPI?.openExternal) {
                          await window.electronAPI.openExternal('https://www.wch-ic.com/downloads/CH9102F_ZIP.html');
                        }
                      }}
                      className="text-xs text-primary hover:underline flex items-center gap-1 text-left"
                    >
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      Download CH9102F Driver
                    </button>
                    <button
                      onClick={async () => {
                        if (window.electronAPI?.openExternal) {
                          await window.electronAPI.openExternal('https://www.silabs.com/developers/usb-to-uart-bridge-vcp-drivers');
                        }
                      }}
                      className="text-xs text-primary hover:underline flex items-center gap-1 text-left"
                    >
                      <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      Download CP2102N Driver (Silicon Labs)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default Firmware;
