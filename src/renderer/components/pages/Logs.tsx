import { useState, useEffect, useRef } from 'react';
import { useAppStore } from '../../store/appStore';

interface SerialCommand {
  command: string;
  description: string;
  example?: string;
}

const AVAILABLE_COMMANDS: SerialCommand[] = [
  {
    command: 'IDENTIFY',
    description: 'Get device identification information (name, model, version, id)',
    example: 'IDENTIFY',
  },
  {
    command: 'PING',
    description: 'Test if the device is responsive',
    example: 'PING',
  },
  {
    command: 'READ_CONFIG:components.json',
    description: 'Read the components configuration file',
    example: 'READ_CONFIG:components.json',
  },
  {
    command: 'READ_CONFIG:actions.json',
    description: 'Read the actions/key mappings configuration file',
    example: 'READ_CONFIG:actions.json',
  },
  {
    command: 'READ_CONFIG:leds.json',
    description: 'Read the LED lighting configuration file',
    example: 'READ_CONFIG:leds.json',
  },
  {
    command: 'READ_CONFIG:info.json',
    description: 'Read the device info configuration file',
    example: 'READ_CONFIG:info.json',
  },
  {
    command: 'READ_CONFIG:reports.json',
    description: 'Read the HID reports configuration file',
    example: 'READ_CONFIG:reports.json',
  },
  {
    command: 'RESET',
    description: 'Reset the device (reboot)',
    example: 'RESET',
  },
  {
    command: 'BOOT_MODE',
    description: 'Enter boot mode (for firmware updates)',
    example: 'BOOT_MODE',
  },
];

function Logs() {
  const { selectedDevice } = useAppStore();
  const [logs, setLogs] = useState<string[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const [command, setCommand] = useState('');
  const [baudRate, setBaudRate] = useState(115200);
  const [sending, setSending] = useState(false);
  const [showCommandsModal, setShowCommandsModal] = useState(false);
  const logEndRef = useRef<HTMLDivElement>(null);
  const commandInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoScroll && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  useEffect(() => {
    if (!selectedDevice || !window.electronAPI?.macropad) {
      setIsConnected(false);
      setLogs(['Electron API not available or device not selected']);
      return;
    }

    // Use serialPort for serial devices, otherwise use id
    const deviceId = selectedDevice.serialPort || selectedDevice.id;
    const isSerial = selectedDevice.capabilities?.serial || selectedDevice.serialPort;

    if (!isSerial) {
      setIsConnected(false);
      setLogs(['Logs are only available for serial devices']);
      return;
    }

    // Start reading logs
    const startLogging = async () => {
      try {
        const result = await window.electronAPI.macropad.startLogs(deviceId);
        if (result.success) {
          setIsConnected(true);
          setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] Connected to ${deviceId}`, 'Waiting for device logs...']);
          
          // Set up log listener
          if (window.electronAPI.onLog) {
            window.electronAPI.onLog((logLine: string) => {
              setLogs((prev) => [...prev, logLine]);
            });
          }
        } else {
          setIsConnected(false);
          setLogs([`Error: ${result.error || 'Failed to start logs'}`]);
        }
      } catch (error) {
        setIsConnected(false);
        setLogs([`Error: ${error instanceof Error ? error.message : 'Unknown error'}`]);
      }
    };

    startLogging();

    return () => {
      if (window.electronAPI?.macropad) {
        window.electronAPI.macropad.stopLogs(deviceId).catch(() => {
          // Ignore errors on cleanup
        });
      }
      setIsConnected(false);
    };
  }, [selectedDevice]);

  const clearLogs = () => {
    setLogs([]);
  };

  const copyLogs = () => {
    const logText = logs.join('\n');
    navigator.clipboard.writeText(logText);
  };

  const sendCommand = async () => {
    if (!command.trim() || !selectedDevice || !window.electronAPI?.macropad || sending) {
      return;
    }

    const deviceId = selectedDevice.serialPort || selectedDevice.id;
    const commandToSend = command.trim();

    console.log('[Logs] 📤 Sending serial command (JSON protocol):');
    console.log('[Logs]    Device:', deviceId);
    console.log('[Logs]    Command:', commandToSend);

    setSending(true);
    setLogs((prev) => [...prev, `> ${commandToSend}`]);

    try {
      const result = await window.electronAPI.macropad.sendSerialCommand(deviceId, commandToSend);
      
      console.log('[Logs] 📥 Received serial command response:');
      console.log('[Logs]    Success:', result.success);
      console.log('[Logs]    Response:', result.response);
      if (result.error) {
        console.error('[Logs]    Error:', result.error);
      }
      
      if (result.success) {
        if (result.response) {
          const responseStr = typeof result.response === 'object' 
            ? JSON.stringify(result.response, null, 2)
            : String(result.response);
          setLogs((prev) => [...prev, responseStr]);
        }
      } else {
        setLogs((prev) => [...prev, `Error: ${result.error || 'Failed to send command'}`]);
      }
    } catch (error) {
      console.error('[Logs] ❌ Exception sending command:', error);
      setLogs((prev) => [...prev, `Error: ${error instanceof Error ? error.message : 'Unknown error'}`]);
    } finally {
      setSending(false);
      setCommand('');
      commandInputRef.current?.focus();
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendCommand();
    }
  };

  const selectCommand = (cmd: string) => {
    setCommand(cmd);
    setShowCommandsModal(false);
    // Focus the input after a short delay to ensure it's updated
    setTimeout(() => {
      commandInputRef.current?.focus();
    }, 10);
  };

  const updateBaudRate = async () => {
    if (!selectedDevice || !window.electronAPI?.macropad) {
      return;
    }

    const deviceId = selectedDevice.serialPort || selectedDevice.id;
    setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] Changing baud rate to ${baudRate}...`]);

    try {
      const result = await window.electronAPI.macropad.setBaudRate(deviceId, baudRate);
      if (result.success) {
        setLogs((prev) => [...prev, `[${new Date().toLocaleTimeString()}] Baud rate changed to ${baudRate}`]);
      } else {
        setLogs((prev) => [...prev, `Error: ${result.error || 'Failed to change baud rate'}`]);
      }
    } catch (error) {
      setLogs((prev) => [...prev, `Error: ${error instanceof Error ? error.message : 'Unknown error'}`]);
    }
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold">Device Logs</h2>
          <p className="text-sm text-muted-foreground">
            {selectedDevice?.serialPort || 'No device selected'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoScroll}
              onChange={(e) => setAutoScroll(e.target.checked)}
              className="rounded"
            />
            Auto-scroll
          </label>
          <button
            onClick={clearLogs}
            className="px-3 py-1.5 text-sm rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80"
          >
            Clear
          </button>
          <button
            onClick={copyLogs}
            className="px-3 py-1.5 text-sm rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80"
          >
            Copy
          </button>
        </div>
      </div>

      <div className="flex-1 rounded-lg border border-border bg-black text-green-400 font-mono text-xs p-4 overflow-auto mb-4">
        {logs.length === 0 ? (
          <div className="text-muted-foreground">No logs available</div>
        ) : (
          <>
            {logs.map((log, index) => (
              <div key={index} className="mb-1">
                {log}
              </div>
            ))}
            <div ref={logEndRef} />
          </>
        )}
      </div>

      {/* Command Input Section */}
      <div className="border-t border-border pt-4">
        <div className="flex items-center gap-2 mb-2">
          <label className="text-sm text-muted-foreground whitespace-nowrap">Baud Rate:</label>
          <select
            value={baudRate}
            onChange={(e) => setBaudRate(Number(e.target.value))}
            className="px-2 py-1 text-sm rounded-md border border-border bg-background"
            disabled={!isConnected || sending}
          >
            <option value={9600}>9600</option>
            <option value={19200}>19200</option>
            <option value={38400}>38400</option>
            <option value={57600}>57600</option>
            <option value={115200}>115200</option>
            <option value={230400}>230400</option>
            <option value={460800}>460800</option>
            <option value={921600}>921600</option>
          </select>
          <button
            onClick={updateBaudRate}
            disabled={!isConnected || sending}
            className="px-3 py-1 text-sm rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50"
          >
            Apply
          </button>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={commandInputRef}
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Enter serial command..."
            disabled={!isConnected || sending}
            className="flex-1 px-3 py-2 rounded-md border border-border bg-background font-mono text-sm disabled:opacity-50"
          />
          <button
            onClick={() => setShowCommandsModal(true)}
            disabled={!isConnected || sending}
            className="px-4 py-2 rounded-md bg-secondary text-secondary-foreground hover:bg-secondary/80 disabled:opacity-50"
            title="Show available commands"
          >
            Commands
          </button>
          <button
            onClick={sendCommand}
            disabled={!isConnected || !command.trim() || sending}
            className="px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Press Enter to send command. Commands are sent as-is with a newline appended.
        </p>
      </div>

      {!isConnected && (
        <div className="mt-4 text-sm text-muted-foreground">
          Connect a serial device to view logs
        </div>
      )}

      {/* Commands Modal */}
      {showCommandsModal && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setShowCommandsModal(false)}
        >
          <div
            className="bg-card border border-border rounded-lg p-6 max-w-4xl w-full mx-4 max-h-[80vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold">Available Serial Commands</h3>
              <button
                onClick={() => setShowCommandsModal(false)}
                className="text-muted-foreground hover:text-foreground"
              >
                ✕
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {AVAILABLE_COMMANDS.map((cmd, index) => (
                <button
                  key={index}
                  onClick={() => selectCommand(cmd.command)}
                  className="text-left p-3 rounded-md border border-border hover:bg-muted transition-colors group"
                >
                  <div className="font-mono text-sm font-semibold text-primary mb-1 group-hover:text-primary/80">
                    {cmd.command}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {cmd.description}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Logs;

