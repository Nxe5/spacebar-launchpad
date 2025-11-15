import { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';
import { MacropadProvider } from '../../contexts/MacropadContext';
import { webSerialService } from '../../services/WebSerialService';
import { registerPageLoad, unregisterPageLoad } from '../MainContent';
import type {
  ComponentsConfig,
  ActionsConfig,
  Component,
  Macro,
} from '../../../shared/types/macropad';

// Macropad grid layout: 5 rows x 5 columns
// Display: rows 1-2, columns 1-3 (2x3, top left)
// Button: row 1, column 4 (top right, button to left of encoder)
// Encoder: row 1, column 5 (top rightmost, 1x1)
// Buttons: fill the rest

type ConfigTab = 'keyboard' | 'extended' | 'macros' | 'mouse' | 'special';
type EncoderTab = 'clockwise' | 'counterclockwise' | 'button';

// macOS Keyboard Layout
const keyboardLayout = [
  // Function keys row
  [
    { key: 'esc', label: 'esc', width: 1 },
    { key: 'f1', label: 'F1', width: 1 },
    { key: 'f2', label: 'F2', width: 1 },
    { key: 'f3', label: 'F3', width: 1 },
    { key: 'f4', label: 'F4', width: 1 },
    { key: 'f5', label: 'F5', width: 1 },
    { key: 'f6', label: 'F6', width: 1 },
    { key: 'f7', label: 'F7', width: 1 },
    { key: 'f8', label: 'F8', width: 1 },
    { key: 'f9', label: 'F9', width: 1 },
    { key: 'f10', label: 'F10', width: 1 },
    { key: 'f11', label: 'F11', width: 1 },
    { key: 'f12', label: 'F12', width: 1 },
  ],
  // Numbers row
  [
    { key: '`', label: '`', width: 1 },
    { key: '1', label: '1', width: 1 },
    { key: '2', label: '2', width: 1 },
    { key: '3', label: '3', width: 1 },
    { key: '4', label: '4', width: 1 },
    { key: '5', label: '5', width: 1 },
    { key: '6', label: '6', width: 1 },
    { key: '7', label: '7', width: 1 },
    { key: '8', label: '8', width: 1 },
    { key: '9', label: '9', width: 1 },
    { key: '0', label: '0', width: 1 },
    { key: '-', label: '-', width: 1 },
    { key: '=', label: '=', width: 1 },
    { key: 'backspace', label: '⌫', width: 2 },
  ],
  // First letter row
  [
    { key: 'tab', label: '⇥', width: 1.5 },
    { key: 'q', label: 'Q', width: 1 },
    { key: 'w', label: 'W', width: 1 },
    { key: 'e', label: 'E', width: 1 },
    { key: 'r', label: 'R', width: 1 },
    { key: 't', label: 'T', width: 1 },
    { key: 'y', label: 'Y', width: 1 },
    { key: 'u', label: 'U', width: 1 },
    { key: 'i', label: 'I', width: 1 },
    { key: 'o', label: 'O', width: 1 },
    { key: 'p', label: 'P', width: 1 },
    { key: '[', label: '[', width: 1 },
    { key: ']', label: ']', width: 1 },
    { key: '\\', label: '\\', width: 1.5 },
  ],
  // Second letter row
  [
    { key: 'caps', label: '⇪', width: 1.75 },
    { key: 'a', label: 'A', width: 1 },
    { key: 's', label: 'S', width: 1 },
    { key: 'd', label: 'D', width: 1 },
    { key: 'f', label: 'F', width: 1 },
    { key: 'g', label: 'G', width: 1 },
    { key: 'h', label: 'H', width: 1 },
    { key: 'j', label: 'J', width: 1 },
    { key: 'k', label: 'K', width: 1 },
    { key: 'l', label: 'L', width: 1 },
    { key: ';', label: ';', width: 1 },
    { key: "'", label: "'", width: 1 },
    { key: 'enter', label: '↩', width: 2.25 },
  ],
  // Third letter row
  [
    { key: 'shift-left', label: '⇧', width: 2.25 },
    { key: 'z', label: 'Z', width: 1 },
    { key: 'x', label: 'X', width: 1 },
    { key: 'c', label: 'C', width: 1 },
    { key: 'v', label: 'V', width: 1 },
    { key: 'b', label: 'B', width: 1 },
    { key: 'n', label: 'N', width: 1 },
    { key: 'm', label: 'M', width: 1 },
    { key: ',', label: ',', width: 1 },
    { key: '.', label: '.', width: 1 },
    { key: '/', label: '/', width: 1 },
    { key: 'shift-right', label: '⇧', width: 2.75 },
  ],
  // Bottom row
  [
    { key: 'ctrl-left', label: '⌃', width: 1.25 },
    { key: 'alt-left', label: '⌥', width: 1.25 },
    { key: 'cmd-left', label: '⌘', width: 1.25 },
    { key: 'space', label: 'Space', width: 5 },
    { key: 'cmd-right', label: '⌘', width: 1.25 },
    { key: 'alt-right', label: '⌥', width: 1.25 },
    { key: 'ctrl-right', label: '⌃', width: 1.25 },
  ],
];

// Numpad layout - proper numpad arrangement
const numpadLayout = [
  [
    { key: 'numlock', label: 'Num', width: 1 },
    { key: '/', label: '/', width: 1 },
    { key: '*', label: '*', width: 1 },
    { key: '-', label: '-', width: 1 },
  ],
  [
    { key: '7', label: '7', width: 1 },
    { key: '8', label: '8', width: 1 },
    { key: '9', label: '9', width: 1 },
    { key: '+', label: '+', width: 1, rowSpan: 2 },
  ],
  [
    { key: '4', label: '4', width: 1 },
    { key: '5', label: '5', width: 1 },
    { key: '6', label: '6', width: 1 },
  ],
  [
    { key: '1', label: '1', width: 1 },
    { key: '2', label: '2', width: 1 },
    { key: '3', label: '3', width: 1 },
    { key: 'enter', label: '↩', width: 1, rowSpan: 2 },
  ],
  [
    { key: '0', label: '0', width: 2 },
    { key: '.', label: '.', width: 1 },
  ],
];

// Combined navigation, media, and volume keys layout
const extendedKeysLayout = [
  // Navigation keys section
  [
    { key: 'insert', label: 'Insert', width: 1 },
    { key: 'home', label: 'Home', width: 1 },
    { key: 'pageup', label: 'PgUp', width: 1 },
    { key: '', label: '', width: 0.5, spacer: true },
    { key: 'play/pause', label: '⏯', width: 1 },
    { key: 'stop', label: '⏹', width: 1 },
  ],
  [
    { key: 'delete', label: 'Delete', width: 1 },
    { key: 'end', label: 'End', width: 1 },
    { key: 'pagedown', label: 'PgDn', width: 1 },
    { key: '', label: '', width: 0.5, spacer: true },
    { key: 'prev', label: '⏮', width: 1 },
    { key: 'next', label: '⏭', width: 1 },
  ],
  [
    { key: '', label: '', width: 1, spacer: true },
    { key: 'up', label: '↑', width: 1 },
    { key: '', label: '', width: 1, spacer: true },
    { key: '', label: '', width: 0.5, spacer: true },
    { key: 'mute', label: '🔇', width: 1 },
    { key: '', label: '', width: 1, spacer: true },
  ],
  [
    { key: 'left', label: '←', width: 1 },
    { key: 'down', label: '↓', width: 1 },
    { key: 'right', label: '→', width: 1 },
    { key: '', label: '', width: 0.5, spacer: true },
    { key: 'vol-', label: '🔉', width: 1 },
    { key: 'vol+', label: '🔊', width: 1 },
  ],
];

function Macropad() {
  const { selectedDevice, isConfigLoaded, markConfigLoaded, markConfigUnloaded, activeView } = useAppStore();
  const [serialConnected, setSerialConnected] = useState(false);
  const [connectingSerial, setConnectingSerial] = useState(false);

  // Check connection status on mount and when selectedDevice changes
  useEffect(() => {
    setSerialConnected(webSerialService.isConnected());
  }, [selectedDevice]);

  // Connect to serial port
  const connectSerial = async () => {
    if (!('serial' in navigator)) {
      setError('Web Serial API is not supported in this browser');
      return;
    }

    setConnectingSerial(true);
    setError(null);

    try {
      const port = await webSerialService.requestPort();
      const connected = await webSerialService.connect(port);
      
      if (connected) {
        setSerialConnected(true);
        console.log('[Macropad] ✅ Connected to serial port via Web Serial API');
      } else {
        setError('Failed to connect to serial port');
        setSerialConnected(false);
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Macropad] Error connecting to serial port:', errorMsg);
      setError(`Failed to connect: ${errorMsg}`);
      setSerialConnected(false);
    } finally {
      setConnectingSerial(false);
    }
  };

  // Disconnect from serial port
  const disconnectSerial = async () => {
    try {
      await webSerialService.disconnect();
      setSerialConnected(false);
      console.log('[Macropad] ✅ Disconnected from serial port');
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[Macropad] Error disconnecting from serial port:', errorMsg);
      setError(`Failed to disconnect: ${errorMsg}`);
    }
  };
  // Initialize with mock data so page is always visible
  const getMockComponents = (): ComponentsConfig => ({
    components: [
      // Display (rows 1-2, cols 1-3)
      {
        id: 'display-1',
        type: 'display',
        size: { rows: 2, columns: 3 },
        startLocation: { row: 0, column: 0 },
      },
      // Button to left of encoder (row 1, col 4)
      {
        id: 'button-1',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 0, column: 3 },
      },
      // Encoder (row 1, col 5 - top rightmost)
      {
        id: 'encoder-1',
        type: 'encoder',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 0, column: 4 },
        withButton: true,
      },
      // Buttons filling remaining spaces
      {
        id: 'button-2',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 1, column: 3 },
      },
      {
        id: 'button-3',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 1, column: 4 },
      },
      {
        id: 'button-4',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 0 },
      },
      {
        id: 'button-5',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 1 },
      },
      {
        id: 'button-6',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 2 },
      },
      {
        id: 'button-7',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 3 },
      },
      {
        id: 'button-8',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 4 },
      },
      {
        id: 'button-9',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 0 },
      },
      {
        id: 'button-10',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 1 },
      },
      {
        id: 'button-11',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 2 },
      },
      {
        id: 'button-12',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 3 },
      },
      {
        id: 'button-13',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 4 },
      },
      {
        id: 'button-14',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 0 },
      },
      {
        id: 'button-15',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 1 },
      },
      {
        id: 'button-16',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 2 },
      },
      {
        id: 'button-17',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 3 },
      },
      {
        id: 'button-18',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 4 },
      },
    ],
  });

  const getMockActions = (): ActionsConfig => ({
    actions: {
      'layer-config': {},
    },
  });

  const [components, setComponents] = useState<ComponentsConfig | null>(getMockComponents());
  const [actions, setActions] = useState<ActionsConfig | null>(getMockActions());
  const [originalActions, setOriginalActions] = useState<ActionsConfig | null>(getMockActions());
  const [originalFirmwareConfig, setOriginalFirmwareConfig] = useState<any>(null); // Store original firmware format
  const [macros, setMacros] = useState<Macro[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  
  // Clear selected keys when component changes
  const handleComponentSelect = (componentId: string | null) => {
    setSelectedComponent(componentId);
    setSelectedKeys(new Set()); // Clear selected keys when switching components
  };
  const [activeLayer, setActiveLayer] = useState<string>('default-actions-layer');
  const [activeTab, setActiveTab] = useState<ConfigTab>('keyboard');
  const [activeEncoderTab, setActiveEncoderTab] = useState<EncoderTab>('clockwise');
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [pendingChanges, setPendingChanges] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [saveModal, setSaveModal] = useState<{
    show: boolean;
    success: boolean;
    message: string;
    details?: string;
  }>({ show: false, success: false, message: '' });

  const GRID_ROWS = 5;
  const GRID_COLS = 5;

  // HID to Key name mapping (reverse lookup for display)
  // Maps HID report arrays to human-readable key names
  const hidToKeyName: Record<string, string> = {
    // Create a map from JSON stringified HID reports to key names
    [JSON.stringify(['0x00', '0x00', '0x04', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'A',
    [JSON.stringify(['0x00', '0x00', '0x05', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'B',
    [JSON.stringify(['0x00', '0x00', '0x06', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'C',
    [JSON.stringify(['0x00', '0x00', '0x07', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'D',
    [JSON.stringify(['0x00', '0x00', '0x08', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'E',
    [JSON.stringify(['0x00', '0x00', '0x09', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'F',
    [JSON.stringify(['0x00', '0x00', '0x0A', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'G',
    [JSON.stringify(['0x00', '0x00', '0x0B', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'H',
    [JSON.stringify(['0x00', '0x00', '0x0C', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'I',
    [JSON.stringify(['0x00', '0x00', '0x0D', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'J',
    [JSON.stringify(['0x00', '0x00', '0x0E', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'K',
    [JSON.stringify(['0x00', '0x00', '0x0F', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'L',
    [JSON.stringify(['0x00', '0x00', '0x10', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'M',
    [JSON.stringify(['0x00', '0x00', '0x11', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'N',
    [JSON.stringify(['0x00', '0x00', '0x12', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'O',
    [JSON.stringify(['0x00', '0x00', '0x13', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'P',
    [JSON.stringify(['0x00', '0x00', '0x14', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Q',
    [JSON.stringify(['0x00', '0x00', '0x15', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'R',
    [JSON.stringify(['0x00', '0x00', '0x16', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'S',
    [JSON.stringify(['0x00', '0x00', '0x17', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'T',
    [JSON.stringify(['0x00', '0x00', '0x18', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'U',
    [JSON.stringify(['0x00', '0x00', '0x19', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'V',
    [JSON.stringify(['0x00', '0x00', '0x1A', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'W',
    [JSON.stringify(['0x00', '0x00', '0x1B', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'X',
    [JSON.stringify(['0x00', '0x00', '0x1C', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Y',
    [JSON.stringify(['0x00', '0x00', '0x1D', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Z',
    [JSON.stringify(['0x00', '0x00', '0x1E', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '1',
    [JSON.stringify(['0x00', '0x00', '0x1F', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '2',
    [JSON.stringify(['0x00', '0x00', '0x20', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '3',
    [JSON.stringify(['0x00', '0x00', '0x21', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '4',
    [JSON.stringify(['0x00', '0x00', '0x22', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '5',
    [JSON.stringify(['0x00', '0x00', '0x23', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '6',
    [JSON.stringify(['0x00', '0x00', '0x24', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '7',
    [JSON.stringify(['0x00', '0x00', '0x25', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '8',
    [JSON.stringify(['0x00', '0x00', '0x26', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '9',
    [JSON.stringify(['0x00', '0x00', '0x27', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '0',
    [JSON.stringify(['0x00', '0x00', '0x28', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Enter',
    [JSON.stringify(['0x00', '0x00', '0x29', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Esc',
    [JSON.stringify(['0x00', '0x00', '0x2A', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Backspace',
    [JSON.stringify(['0x00', '0x00', '0x2B', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Tab',
    [JSON.stringify(['0x00', '0x00', '0x2C', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Space',
    [JSON.stringify(['0x00', '0x00', '0x2D', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '-',
    [JSON.stringify(['0x00', '0x00', '0x2E', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '=',
    [JSON.stringify(['0x00', '0x00', '0x2F', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '[',
    [JSON.stringify(['0x00', '0x00', '0x30', '0x00', '0x00', '0x00', '0x00', '0x00'])]: ']',
    [JSON.stringify(['0x00', '0x00', '0x31', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '\\',
    [JSON.stringify(['0x00', '0x00', '0x33', '0x00', '0x00', '0x00', '0x00', '0x00'])]: ';',
    [JSON.stringify(['0x00', '0x00', '0x34', '0x00', '0x00', '0x00', '0x00', '0x00'])]: "'",
    [JSON.stringify(['0x00', '0x00', '0x35', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '`',
    [JSON.stringify(['0x00', '0x00', '0x36', '0x00', '0x00', '0x00', '0x00', '0x00'])]: ',',
    [JSON.stringify(['0x00', '0x00', '0x37', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '.',
    [JSON.stringify(['0x00', '0x00', '0x38', '0x00', '0x00', '0x00', '0x00', '0x00'])]: '/',
    [JSON.stringify(['0x02', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Shift',
    [JSON.stringify(['0x01', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Ctrl',
    [JSON.stringify(['0x04', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Alt',
    [JSON.stringify(['0x08', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Cmd',
    // Navigation keys
    [JSON.stringify(['0x00', '0x00', '0x4A', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Home',
    [JSON.stringify(['0x00', '0x00', '0x4B', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'End',
    [JSON.stringify(['0x00', '0x00', '0x4C', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Delete',
    [JSON.stringify(['0x00', '0x00', '0x4D', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Page Down',
    [JSON.stringify(['0x00', '0x00', '0x4E', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Page Up',
    [JSON.stringify(['0x00', '0x00', '0x4F', '0x00', '0x00', '0x00', '0x00', '0x00'])]:
      'Right Arrow',
    [JSON.stringify(['0x00', '0x00', '0x50', '0x00', '0x00', '0x00', '0x00', '0x00'])]:
      'Left Arrow',
    [JSON.stringify(['0x00', '0x00', '0x51', '0x00', '0x00', '0x00', '0x00', '0x00'])]:
      'Down Arrow',
    [JSON.stringify(['0x00', '0x00', '0x52', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Up Arrow',
    [JSON.stringify(['0x00', '0x00', '0x49', '0x00', '0x00', '0x00', '0x00', '0x00'])]: 'Insert',
  };

  // HID modifier bits
  const HID_MODIFIERS = {
    LEFT_CTRL: 0x01,
    LEFT_SHIFT: 0x02,
    LEFT_ALT: 0x04,
    LEFT_GUI: 0x08,
    RIGHT_CTRL: 0x10,
    RIGHT_SHIFT: 0x20,
    RIGHT_ALT: 0x40,
    RIGHT_GUI: 0x80,
  };

  // Key mappings - lowercase letters and other keys
  // Format: [modifiers, reserved, keycode, ...]
  const keyToHID: Record<string, string[]> = {
    // Letters (lowercase)
    a: ['0x00', '0x00', '0x04', '0x00', '0x00', '0x00', '0x00', '0x00'],
    b: ['0x00', '0x00', '0x05', '0x00', '0x00', '0x00', '0x00', '0x00'],
    c: ['0x00', '0x00', '0x06', '0x00', '0x00', '0x00', '0x00', '0x00'],
    d: ['0x00', '0x00', '0x07', '0x00', '0x00', '0x00', '0x00', '0x00'],
    e: ['0x00', '0x00', '0x08', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f: ['0x00', '0x00', '0x09', '0x00', '0x00', '0x00', '0x00', '0x00'],
    g: ['0x00', '0x00', '0x0A', '0x00', '0x00', '0x00', '0x00', '0x00'],
    h: ['0x00', '0x00', '0x0B', '0x00', '0x00', '0x00', '0x00', '0x00'],
    i: ['0x00', '0x00', '0x0C', '0x00', '0x00', '0x00', '0x00', '0x00'],
    j: ['0x00', '0x00', '0x0D', '0x00', '0x00', '0x00', '0x00', '0x00'],
    k: ['0x00', '0x00', '0x0E', '0x00', '0x00', '0x00', '0x00', '0x00'],
    l: ['0x00', '0x00', '0x0F', '0x00', '0x00', '0x00', '0x00', '0x00'],
    m: ['0x00', '0x00', '0x10', '0x00', '0x00', '0x00', '0x00', '0x00'],
    n: ['0x00', '0x00', '0x11', '0x00', '0x00', '0x00', '0x00', '0x00'],
    o: ['0x00', '0x00', '0x12', '0x00', '0x00', '0x00', '0x00', '0x00'],
    p: ['0x00', '0x00', '0x13', '0x00', '0x00', '0x00', '0x00', '0x00'],
    q: ['0x00', '0x00', '0x14', '0x00', '0x00', '0x00', '0x00', '0x00'],
    r: ['0x00', '0x00', '0x15', '0x00', '0x00', '0x00', '0x00', '0x00'],
    s: ['0x00', '0x00', '0x16', '0x00', '0x00', '0x00', '0x00', '0x00'],
    t: ['0x00', '0x00', '0x17', '0x00', '0x00', '0x00', '0x00', '0x00'],
    u: ['0x00', '0x00', '0x18', '0x00', '0x00', '0x00', '0x00', '0x00'],
    v: ['0x00', '0x00', '0x19', '0x00', '0x00', '0x00', '0x00', '0x00'],
    w: ['0x00', '0x00', '0x1A', '0x00', '0x00', '0x00', '0x00', '0x00'],
    x: ['0x00', '0x00', '0x1B', '0x00', '0x00', '0x00', '0x00', '0x00'],
    y: ['0x00', '0x00', '0x1C', '0x00', '0x00', '0x00', '0x00', '0x00'],
    z: ['0x00', '0x00', '0x1D', '0x00', '0x00', '0x00', '0x00', '0x00'],
    // Numbers
    '1': ['0x00', '0x00', '0x1E', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '2': ['0x00', '0x00', '0x1F', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '3': ['0x00', '0x00', '0x20', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '4': ['0x00', '0x00', '0x21', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '5': ['0x00', '0x00', '0x22', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '6': ['0x00', '0x00', '0x23', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '7': ['0x00', '0x00', '0x24', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '8': ['0x00', '0x00', '0x25', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '9': ['0x00', '0x00', '0x26', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '0': ['0x00', '0x00', '0x27', '0x00', '0x00', '0x00', '0x00', '0x00'],
    // Special keys
    enter: ['0x00', '0x00', '0x28', '0x00', '0x00', '0x00', '0x00', '0x00'],
    esc: ['0x00', '0x00', '0x29', '0x00', '0x00', '0x00', '0x00', '0x00'],
    backspace: ['0x00', '0x00', '0x2A', '0x00', '0x00', '0x00', '0x00', '0x00'],
    tab: ['0x00', '0x00', '0x2B', '0x00', '0x00', '0x00', '0x00', '0x00'],
    space: ['0x00', '0x00', '0x2C', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '-': ['0x00', '0x00', '0x2D', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '=': ['0x00', '0x00', '0x2E', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '[': ['0x00', '0x00', '0x2F', '0x00', '0x00', '0x00', '0x00', '0x00'],
    ']': ['0x00', '0x00', '0x30', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '\\': ['0x00', '0x00', '0x31', '0x00', '0x00', '0x00', '0x00', '0x00'],
    ';': ['0x00', '0x00', '0x33', '0x00', '0x00', '0x00', '0x00', '0x00'],
    "'": ['0x00', '0x00', '0x34', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '`': ['0x00', '0x00', '0x35', '0x00', '0x00', '0x00', '0x00', '0x00'],
    ',': ['0x00', '0x00', '0x36', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '.': ['0x00', '0x00', '0x37', '0x00', '0x00', '0x00', '0x00', '0x00'],
    '/': ['0x00', '0x00', '0x38', '0x00', '0x00', '0x00', '0x00', '0x00'],
    // Modifiers
    'shift-left': ['0x02', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
    'shift-right': ['0x20', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
    'ctrl-left': ['0x01', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
    'ctrl-right': ['0x10', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
    'alt-left': ['0x04', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
    'alt-right': ['0x40', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
    'cmd-left': ['0x08', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
    'cmd-right': ['0x80', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
    caps: ['0x00', '0x00', '0x39', '0x00', '0x00', '0x00', '0x00', '0x00'],
    // Function keys
    f1: ['0x00', '0x00', '0x3A', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f2: ['0x00', '0x00', '0x3B', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f3: ['0x00', '0x00', '0x3C', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f4: ['0x00', '0x00', '0x3D', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f5: ['0x00', '0x00', '0x3E', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f6: ['0x00', '0x00', '0x3F', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f7: ['0x00', '0x00', '0x40', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f8: ['0x00', '0x00', '0x41', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f9: ['0x00', '0x00', '0x42', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f10: ['0x00', '0x00', '0x43', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f11: ['0x00', '0x00', '0x44', '0x00', '0x00', '0x00', '0x00', '0x00'],
    f12: ['0x00', '0x00', '0x45', '0x00', '0x00', '0x00', '0x00', '0x00'],
  };

  const mouseControls = {
    'left-click': { label: 'Left Click', report: ['0x01', '0x00', '0x00', '0x00'] },
    'right-click': { label: 'Right Click', report: ['0x02', '0x00', '0x00', '0x00'] },
    'middle-click': { label: 'Middle Click', report: ['0x04', '0x00', '0x00', '0x00'] },
    'scroll-up': { label: 'Scroll Up', report: ['0x00', '0x00', '0x00', '0x01'] },
    'scroll-down': { label: 'Scroll Down', report: ['0x00', '0x00', '0x00', '0xFF'] },
  };

  // Removed auto-loading - user must click "Load" button to retrieve data

  const loadData = async () => {
    // Always set up mock data FIRST before any async operations
    const mockComponents: Component[] = [
      // Display (rows 1-2, cols 1-3)
      {
        id: 'display-1',
        type: 'display',
        size: { rows: 2, columns: 3 },
        startLocation: { row: 0, column: 0 },
      },
      // Button to left of encoder (row 1, col 4)
      {
        id: 'button-1',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 0, column: 3 },
      },
      // Encoder (row 1, col 5 - top rightmost)
      {
        id: 'encoder-1',
        type: 'encoder',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 0, column: 4 },
        withButton: true,
      },
      // Buttons filling remaining spaces
      {
        id: 'button-2',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 1, column: 3 },
      },
      {
        id: 'button-3',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 1, column: 4 },
      },
      {
        id: 'button-4',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 0 },
      },
      {
        id: 'button-5',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 1 },
      },
      {
        id: 'button-6',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 2 },
      },
      {
        id: 'button-7',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 3 },
      },
      {
        id: 'button-8',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 2, column: 4 },
      },
      {
        id: 'button-9',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 0 },
      },
      {
        id: 'button-10',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 1 },
      },
      {
        id: 'button-11',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 2 },
      },
      {
        id: 'button-12',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 3 },
      },
      {
        id: 'button-13',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 3, column: 4 },
      },
      {
        id: 'button-14',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 0 },
      },
      {
        id: 'button-15',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 1 },
      },
      {
        id: 'button-16',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 2 },
      },
      {
        id: 'button-17',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 3 },
      },
      {
        id: 'button-18',
        type: 'button',
        size: { rows: 1, columns: 1 },
        startLocation: { row: 4, column: 4 },
      },
    ];

    const initialActions: ActionsConfig = {
      actions: {
        'layer-config': {},
      },
    };

    // CRITICAL: Set mock data IMMEDIATELY (synchronously) before any async operations
    // This ensures UI never goes blank, even if errors occur
    setComponents({ components: mockComponents });
    setActions(initialActions);
    setOriginalActions(JSON.parse(JSON.stringify(initialActions)));
    setError(null); // Clear any previous errors
    setLoading(true); // Set loading after data is set

    try {
      // Use Web Serial API if available, otherwise fall back to IPC
      if ('serial' in navigator && webSerialService.isConnected()) {
        // Use Web Serial API directly
        try {
          console.log('[Macropad] Using Web Serial API to load config');
          
          // Load components
          const componentsData = await webSerialService.getConfig('components');
          if (componentsData) {
            // Transform device format (snake_case) to component format (camelCase)
            // This is for display only - components JSON is never modified
            const deviceComponents = componentsData;
            console.log(
              '[Macropad] Raw components data from device:',
              JSON.stringify(deviceComponents, null, 2)
            );

            // Device format: { components: [{ id, type, size: {rows, columns}, start_location: {row, column}, with_button, ... }] }
            // Component format: { components: [{ id, type, size: {rows, columns}, startLocation: {row, column}, withButton, ... }] }
            if (deviceComponents.components && Array.isArray(deviceComponents.components)) {
              const transformedComponents = deviceComponents.components.map((comp: any) => ({
                id: comp.id,
                type: comp.type,
                size: {
                  rows: comp.size?.rows || comp.size?.Rows || 1,
                  columns: comp.size?.columns || comp.size?.Columns || 1,
                },
                startLocation: comp.start_location
                  ? {
                      row: comp.start_location.row ?? comp.start_location.Row ?? 0,
                      column: comp.start_location.column ?? comp.start_location.Column ?? 0,
                    }
                  : comp.startLocation || { row: 0, column: 0 },
                withButton: comp.with_button ?? comp.withButton ?? false,
                ...(comp.configuration && { configuration: comp.configuration }),
                ...(comp.mechanical && { mechanical: comp.mechanical }),
                ...(comp.as5600 && { as5600: comp.as5600 }),
              }));

              setComponents({ components: transformedComponents });
              console.log(
                '[Macropad] Transformed components:',
                transformedComponents.length,
                'components'
              );
            } else if (deviceComponents.components) {
              // Already in correct format, use directly
              setComponents(deviceComponents);
            } else {
              console.warn('[Macropad] Unexpected components data structure, keeping mock data');
            }
          } else {
            // Fallback to mock data if config load fails
            console.warn('Failed to load components, using mock data');
          }

          // Load actions
          const actionsData = await webSerialService.getConfig('actions');
          console.log('[Macropad] Actions getConfig result:', {
            hasData: !!actionsData,
          });
          
          if (actionsData) {
            try {
              // Store the original firmware config (for merging on save)
              const deviceActions = actionsData;
              
              console.log(
                '[Macropad] Raw actions data from device:',
                JSON.stringify(deviceActions, null, 2)
              );

              // CRITICAL: Validate that we actually got actions data, not device info or something else
              // Device info has fields like "name", "manufacturer", "model", "version", "build"
              // Actions should have "actions" property with "layers" array
              const hasDeviceInfoFields = deviceActions.name || deviceActions.manufacturer || deviceActions.model;
              const hasActionsStructure = deviceActions.actions && (deviceActions.actions.layers || typeof deviceActions.actions === 'object');
              
              if (hasDeviceInfoFields && !hasActionsStructure) {
                console.error('[Macropad] ERROR: Received device info instead of actions config!');
                console.error('[Macropad] This usually means the device returned info.json instead of actions.json');
                throw new Error('Device returned device info instead of actions configuration. The actions.json file may be missing or the device is returning the wrong file.');
              }

              setOriginalFirmwareConfig(JSON.parse(JSON.stringify(deviceActions))); // Deep copy of raw firmware format

              const transformedActions: ActionsConfig = {
                actions: {},
              };

              // Device format: { actions: { layers: [{ layer-name, active, layer-config: {...} }] } }
              // Component format: { actions: { 'layer-name': { button-1: {...}, ... } } }

              // Check if deviceActions is the full structure or just the actions part
              const actionsData = deviceActions.actions || deviceActions;

              if (actionsData?.layers && Array.isArray(actionsData.layers)) {
                let foundActiveLayer = false;
                let firstActiveLayerName: string | null = null;

                for (const layer of actionsData.layers) {
                  const layerName = layer['layer-name'] || 'default-actions-layer';
                  if (layer['layer-config']) {
                    // Clean up the layer-config: remove buttonPress from encoder if it exists at wrong level
                    const cleanedLayerConfig: any = {};
                    Object.keys(layer['layer-config']).forEach(componentId => {
                      const action = layer['layer-config'][componentId];
                      if (action.type === 'encoder' && action.buttonPress) {
                        // Encoder buttonPress should be preserved but ensure structure is correct
                        // The firmware expects encoder to have clockwise/counterclockwise, buttonPress is for the button
                        cleanedLayerConfig[componentId] = action;
                      } else {
                        cleanedLayerConfig[componentId] = action;
                      }
                    });
                    transformedActions.actions[layerName] = cleanedLayerConfig;
                  }
                  // Track the first layer name for fallback
                  if (!firstActiveLayerName) {
                    firstActiveLayerName = layerName;
                  }
                  // Set active layer to the first active layer found
                  if (layer.active && !foundActiveLayer) {
                    console.log(`[Macropad] Found active layer: ${layerName}`);
                    setActiveLayer(layerName);
                    foundActiveLayer = true;
                  }
                }
                // If no active layer was found, use the first layer
                if (!foundActiveLayer && firstActiveLayerName) {
                  console.log(`[Macropad] No active layer found, using first layer: ${firstActiveLayerName}`);
                  setActiveLayer(firstActiveLayerName);
                } else if (foundActiveLayer) {
                  // activeLayer was set in the loop, but we need to log the actual value
                  // The setActiveLayer call happens inside the loop, so we'll log after
                }
                
                // Log all available layers for dropdown
                const allLayerNames = Object.keys(transformedActions.actions);
                console.log(`[Macropad] Available layers for dropdown:`, allLayerNames);
              } else if (
                actionsData &&
                typeof actionsData === 'object' &&
                !Array.isArray(actionsData)
              ) {
                // Fallback: if it's already in the expected format (object with layer keys), use it directly
                // Check if it looks like our component format (object with string keys, not layers array)
                const keys = Object.keys(actionsData);
                if (keys.length > 0 && !keys.includes('layers')) {
                  transformedActions.actions = actionsData;
                  // Try to set activeLayer to the first available layer
                  if (keys.length > 0) {
                    setActiveLayer(keys[0]);
                  }
                } else {
                  console.warn('[Macropad] Unexpected actions data structure:', actionsData);
                }
              } else {
                console.warn('[Macropad] Actions data is not in expected format:', deviceActions);
              }

              // Only update actions if transformation was successful and we have at least one layer
              const hasLayers = Object.keys(transformedActions.actions).length > 0;
              if (hasLayers) {
                const layerNames = Object.keys(transformedActions.actions);
                console.log(
                  `[Macropad] Loaded ${layerNames.length} layer(s):`,
                  layerNames,
                  `Active layer: ${activeLayer}`
                );
                // Count total actions across all layers
                const totalActions = layerNames.reduce((count, layer) => {
                  return count + Object.keys(transformedActions.actions[layer] || {}).length;
                }, 0);
                console.log(`[Macropad] Total actions loaded: ${totalActions}`);
                
                // Log the complete transformed actions configuration
                console.log(
                  '[Macropad] Complete loaded actions configuration:',
                  JSON.stringify(transformedActions, null, 2)
                );
                
                // Log a summary of actions per layer
                layerNames.forEach(layerName => {
                  const layerActions = transformedActions.actions[layerName];
                  const actionCount = Object.keys(layerActions || {}).length;
                  console.log(
                    `[Macropad] Layer "${layerName}": ${actionCount} action(s)`,
                    actionCount > 0 ? Object.keys(layerActions) : 'no actions'
                  );
                });
                
                setActions(transformedActions);
                setOriginalActions(JSON.parse(JSON.stringify(transformedActions)));
              } else {
                console.warn(
                  '[Macropad] Transformation resulted in empty actions, keeping mock data'
                );
                // Keep initial actions already set - don't overwrite with empty object
              }
            } catch (transformError) {
              console.error('[Macropad] Error transforming actions data:', transformError);
              console.error('[Macropad] Device actions data:', actionsData);
              setError(transformError instanceof Error ? transformError.message : 'Failed to load actions configuration');
              // Keep initial actions already set - don't overwrite with empty object
            }
          } else {
            // Keep initial actions already set
            console.warn('Failed to load actions, using empty actions');
            setError(`Failed to load actions configuration`);
          }
        } catch (err) {
          console.error('Error loading config via Web Serial, falling back to IPC:', err);
          // Fall through to IPC fallback
        }
      } else if (window.electronAPI?.macropad) {
        // Fallback to IPC if Web Serial not available or not connected
        try {
          // NOTE: Components are READ-ONLY - we only load them for display, never save/reset them
          // Pass serialPort if available, otherwise use deviceId (backend will handle lookup)
          const deviceIdentifier = selectedDevice?.serialPort || selectedDevice?.id;
          
          if (!deviceIdentifier) {
            console.warn('[Macropad] No device identifier available');
            setLoading(false);
            return;
          }
          
          const configResult = await window.electronAPI.macropad.getConfig(
            deviceIdentifier,
            'components'
          );
          
          if (configResult.success && configResult.data) {
            // Transform device format (snake_case) to component format (camelCase)
            // This is for display only - components JSON is never modified
            const deviceComponents = configResult.data;
            
            // Device format: { components: [{ id, type, size: {rows, columns}, start_location: {row, column}, with_button, ... }] }
            // Component format: { components: [{ id, type, size: {rows, columns}, startLocation: {row, column}, withButton, ... }] }
            if (deviceComponents.components && Array.isArray(deviceComponents.components)) {
              const transformedComponents = deviceComponents.components.map((comp: any) => ({
                id: comp.id,
                type: comp.type,
                size: {
                  rows: comp.size?.rows || comp.size?.Rows || 1,
                  columns: comp.size?.columns || comp.size?.Columns || 1,
                },
                startLocation: comp.start_location
                  ? {
                      row: comp.start_location.row ?? comp.start_location.Row ?? 0,
                      column: comp.start_location.column ?? comp.start_location.Column ?? 0,
                    }
                  : comp.startLocation || { row: 0, column: 0 },
                withButton: comp.with_button ?? comp.withButton ?? false,
                ...(comp.configuration && { configuration: comp.configuration }),
                ...(comp.mechanical && { mechanical: comp.mechanical }),
                ...(comp.as5600 && { as5600: comp.as5600 }),
              }));

              setComponents({ components: transformedComponents });
            } else if (deviceComponents.components) {
              // Already in correct format, use directly
              setComponents(deviceComponents);
            }
          }

          // Load actions via IPC
          const actionsResult = await window.electronAPI.macropad.getConfig(
            deviceIdentifier,
            'actions'
          );
          
          if (actionsResult.success && actionsResult.data) {
            const deviceActions = actionsResult.data;
            
            // Transform actions (same logic as Web Serial path)
            setOriginalFirmwareConfig(JSON.parse(JSON.stringify(deviceActions)));
            
            const transformedActions: ActionsConfig = {
              actions: {},
            };
            
            const actionsData = deviceActions.actions || deviceActions;
            
            if (actionsData?.layers && Array.isArray(actionsData.layers)) {
              for (const layer of actionsData.layers) {
                const layerName = layer['layer-name'] || 'default-actions-layer';
                if (layer['layer-config']) {
                  transformedActions.actions[layerName] = layer['layer-config'];
                }
                if (layer.active) {
                  setActiveLayer(layerName);
                }
              }
              
              if (Object.keys(transformedActions.actions).length > 0) {
                setActions(transformedActions);
                setOriginalActions(JSON.parse(JSON.stringify(transformedActions)));
              }
            }
          }
        } catch (err) {
          console.error('Error loading config via IPC, using mock data:', err);
          // Keep mock data already set
        }
      }
      
      // Final summary of loaded configuration
      console.log('========================================');
      console.log('[Macropad] Configuration Load Summary:');
      console.log(`  Components: ${components?.components?.length || 0} loaded`);
      console.log(`  Actions: ${actions ? Object.keys(actions.actions || {}).length : 0} layer(s)`);
      if (actions) {
        const totalActions = Object.values(actions.actions || {}).reduce((count: number, layer: any) => {
          return count + Object.keys(layer || {}).length;
        }, 0);
        console.log(`  Total Actions: ${totalActions} across all layers`);
      }
      console.log(`  Active Layer: ${activeLayer}`);
      console.log('========================================');
      
      // Mark config as loaded on success
      if (selectedDevice && components && actions) {
        markConfigLoaded(selectedDevice.id, 'macropad');
      }
    } catch (err) {
      console.error('Unexpected error in loadData:', err);
      // Keep mock data already set - don't set error state to avoid blank screen
      // Only log the error, don't show it to user since we have fallback data
      // Mark as unloaded on error so user can retry
      if (selectedDevice) {
        markConfigUnloaded(selectedDevice.id, 'macropad');
      }
    } finally {
      setLoading(false);
    }
  };
  
  // Register load function with MainContent
  // Define loadMacropadConfig inside useEffect to avoid dependency issues
  useEffect(() => {
    if (activeView === 'macropad') {
      // Combined load function for MainContent registration
      const loadMacropadConfig = async () => {
        await loadData();
        await loadMacros();
      };
      
      registerPageLoad('macropad', 'macropad', loadMacropadConfig, loading);
      
      return () => {
        unregisterPageLoad('macropad');
      };
    }
  }, [activeView, loading]); // Removed loadMacropadConfig from deps since it's defined inside

  // Auto-load if config was previously loaded (unless there's an error)
  // Note: components is always initialized with mock data, so we check if we've loaded from device
  useEffect(() => {
    const hasLoaded = selectedDevice && isConfigLoaded(selectedDevice.id, 'macropad');
    // Only reload if we haven't successfully loaded from device yet
    // Check if we have real data by checking if originalFirmwareConfig is set
    if (hasLoaded && !originalFirmwareConfig && !loading && !error) {
      // Call loadData and loadMacros directly
      loadData();
      loadMacros();
    }
  }, [selectedDevice?.id, isConfigLoaded, loading, error, originalFirmwareConfig]);

  const loadMacros = async () => {
    if (!window.electronAPI?.macropad) return;

    try {
      const result = await window.electronAPI.macropad.getMacros(selectedDevice?.id || '');
      if (result.success) {
        setMacros(result.macros);
      }
    } catch (err) {
      console.error('Failed to load macros:', err);
    }
  };

  const getComponentAction = (componentId: string) => {
    if (!actions || !actions.actions) {
      return null;
    }

    // First try the active layer
    if (actions.actions[activeLayer] && actions.actions[activeLayer][componentId]) {
      return actions.actions[activeLayer][componentId];
    }

    // Fallback: try to find the action in any available layer
    // This handles cases where activeLayer doesn't match the device's layer names
    const availableLayers = Object.keys(actions.actions);
    for (const layer of availableLayers) {
      if (actions.actions[layer] && actions.actions[layer][componentId]) {
        return actions.actions[layer][componentId];
      }
    }

    return null;
  };

  // Apply action to a component and track changes
  const applyActionToComponent = (componentId: string, action: any) => {
    if (!actions) return;

    const updatedActions = { ...actions };
    if (!updatedActions.actions[activeLayer]) {
      updatedActions.actions[activeLayer] = {};
    }

    // Update the action for this component
    updatedActions.actions[activeLayer][componentId] = action;
    setActions(updatedActions);

    // Track as pending change
    setPendingChanges(prev => new Set(prev).add(componentId));
  };

  // Check if a key is a modifier
  const isModifierKey = (key: string): boolean => {
    return key === 'shift-left' || key === 'shift-right' ||
           key === 'ctrl-left' || key === 'ctrl-right' ||
           key === 'alt-left' || key === 'alt-right' ||
           key === 'cmd-left' || key === 'cmd-right' ||
           key === 'caps';
  };

  // Apply keyboard key with toggle behavior and shift handling
  const applyKeyboardKey = (key: string) => {
    if (!selectedComponent) return;

    const isModifier = isModifierKey(key);

    // Toggle behavior: if key is already selected, remove it
    if (selectedKeys.has(key)) {
      const newSelectedKeys = new Set(selectedKeys);
      newSelectedKeys.delete(key);
      setSelectedKeys(newSelectedKeys);
      
      // If removing the only key, clear the action
      if (newSelectedKeys.size === 0) {
        applyActionToComponent(selectedComponent, {
          type: 'hid',
          buttonPress: ['0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'],
        });
      } else {
        // Regenerate HID report with remaining keys
        generateAndApplyHIDReport(newSelectedKeys);
      }
      return;
    }

    // Create new selected keys set
    const newSelectedKeys = new Set(selectedKeys);
    
    // If selecting a regular key (not a modifier), remove all other regular keys
    // but keep modifiers
    if (!isModifier) {
      // Remove all non-modifier keys
      const keysToRemove: string[] = [];
      newSelectedKeys.forEach(k => {
        if (!isModifierKey(k)) {
          keysToRemove.push(k);
        }
      });
      keysToRemove.forEach(k => newSelectedKeys.delete(k));
    }
    
    // Add the new key
    newSelectedKeys.add(key);
    setSelectedKeys(newSelectedKeys);
    
    // Generate and apply HID report
    generateAndApplyHIDReport(newSelectedKeys);
  };

  // Generate HID report from selected keys and apply it
  const generateAndApplyHIDReport = (keys: Set<string>) => {
    if (!selectedComponent) return;

    // Separate modifiers and regular keys
    const modifiers: string[] = [];
    const regularKeys: string[] = [];
    
    keys.forEach(key => {
      if (isModifierKey(key)) {
        modifiers.push(key);
      } else {
        regularKeys.push(key);
      }
    });

    // Build modifier byte
    let modifierByte = 0x00;
    modifiers.forEach(mod => {
      const modHID = keyToHID[mod];
      if (modHID && modHID[0] !== '0x00') {
        modifierByte |= parseInt(modHID[0], 16);
      }
    });

    // Build HID report
    const hidReport: string[] = [
      `0x${modifierByte.toString(16).padStart(2, '0')}`, // Modifier byte
      '0x00', // Reserved
      '0x00', // Key 1
      '0x00', // Key 2
      '0x00', // Key 3
      '0x00', // Key 4
      '0x00', // Key 5
      '0x00', // Key 6
    ];

    // Add regular keys (up to 6)
    let keyIndex = 2; // Start at byte 2 (after modifier and reserved)
    for (const key of regularKeys) {
      if (keyIndex >= 8) break; // Max 6 keys (bytes 2-7)
      
      const keyHID = keyToHID[key];
      if (keyHID && keyHID[2] !== '0x00') {
        // Check if shift is active and this is a letter - use capital
        const hasShift = modifierByte & (HID_MODIFIERS.LEFT_SHIFT | HID_MODIFIERS.RIGHT_SHIFT);
        const isLetter = /^[a-z]$/.test(key);
        
        if (hasShift && isLetter) {
          // For letters with shift, the key code stays the same (lowercase code)
          // but modifier byte already has shift set
          hidReport[keyIndex] = keyHID[2];
        } else {
          // Regular key or non-letter
          hidReport[keyIndex] = keyHID[2];
        }
        keyIndex++;
      }
    }

    // Apply the HID report to the component
    applyActionToComponent(selectedComponent, {
      type: 'hid',
      buttonPress: hidReport,
    });
  };

  // Apply macro
  const applyMacro = (macroId: string) => {
    if (!selectedComponent) return;

    applyActionToComponent(selectedComponent, {
      type: 'macro',
      macro: macroId,
    });
  };

  // Apply mouse control
  const applyMouseControl = (controlKey: string) => {
    if (!selectedComponent) return;

    const mouseControl = mouseControls[controlKey as keyof typeof mouseControls];
    if (!mouseControl) return;

    applyActionToComponent(selectedComponent, {
      type: 'hid',
      buttonPress: mouseControl.report,
    });
  };

  // Reset configuration to default using actions:defaults command
  const resetConfig = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to reset the actions configuration to default? This will overwrite all current key bindings and layers.'
    );

    if (!confirmed) return;

    if (!selectedDevice) {
      setError('No device selected');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      // Use Web Serial API if connected, otherwise fall back to IPC
      let result;
      if ('serial' in navigator && webSerialService.isConnected()) {
        console.log('[Macropad] 📤 Sending actions:defaults command via Web Serial API');
        try {
          await webSerialService.resetActionsToDefaults();
          result = { success: true };
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : 'Unknown error';
          result = { success: false, error: errorMsg };
        }
      } else if (window.electronAPI?.macropad) {
        // Get device identifier (prefer serialPort for serial devices)
        const deviceIdentifier = selectedDevice.serialPort || selectedDevice.id || '';
        
        console.log('[Macropad] 📤 Sending actions:defaults command (JSON protocol)');
        console.log('[Macropad]    Device:', deviceIdentifier);
        console.log('[Macropad]    Command: actions:defaults');
        
        // Use sendSerialCommand to send actions:defaults command
        // This will load actions from the defaults folder on the device
        result = await window.electronAPI.macropad.sendSerialCommand(
          deviceIdentifier,
          'actions:defaults'
        );
      } else {
        setError('No serial connection available');
        setSaving(false);
        return;
      }

      console.log('[Macropad] 📥 Received actions:defaults response:');
      console.log('[Macropad]    Success:', result.success);
      console.log('[Macropad]    Response:', result.response);
      if (result.error) {
        console.error('[Macropad]    Error:', result.error);
      }

      if (result.success) {
        console.log('[Macropad] Actions reset to defaults successfully, reloading data...');
        
        // Wait a moment for the device to process the command
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Reload configuration to get the new default actions
        try {
          console.log('[Macropad] Starting loadData() to reload configuration...');
          await loadData();
          setPendingChanges(new Set());
          
          console.log('[Macropad] Configuration reloaded successfully');
          
          setSaveModal({
            show: true,
            success: true,
            message: 'Configuration reset successfully!',
            details: 'The actions configuration has been reset to default values from the device defaults folder and reloaded. All key bindings and layers have been restored.',
          });
        } catch (reloadError) {
          console.error('[Macropad] Error reloading after reset:', reloadError);
          setSaveModal({
            show: true,
            success: true,
            message: 'Configuration reset, but reload failed',
            details: `The configuration was reset to default, but we couldn't reload it to verify. Error: ${reloadError instanceof Error ? reloadError.message : 'Unknown error'}. You may need to manually reload the configuration.`,
          });
        }
      } else {
        const errorMsg = result.error || 'Failed to reset configuration';
        console.error('[Macropad] Failed to reset config:', errorMsg);
        setError(errorMsg);
        setSaveModal({
          show: true,
          success: false,
          message: 'Failed to reset configuration',
          details: errorMsg,
        });
      }
    } catch (err) {
      console.error('[Macropad] ❌ Error resetting config:', err);
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMsg);
      setSaveModal({
        show: true,
        success: false,
        message: 'Error resetting configuration',
        details: errorMsg,
      });
    } finally {
      setSaving(false);
    }
  };

  // Save configuration
  const saveConfig = async () => {
    if (!actions || pendingChanges.size === 0) return;

    setSaving(true);
    setError(null);

    try {
      if (window.electronAPI?.macropad) {
        // Start with the original firmware config to preserve all fields
        const firmwareFormat: any = originalFirmwareConfig
          ? JSON.parse(JSON.stringify(originalFirmwareConfig)) // Deep copy
          : {
              actions: {
                layers: [],
              },
            };

        // Ensure actions.layers structure exists
        if (!firmwareFormat.actions) {
          firmwareFormat.actions = {};
        }
        if (!firmwareFormat.actions.layers) {
          firmwareFormat.actions.layers = [];
        }

        // CRITICAL: Preserve ALL layers from original config, only update the ones we've edited
        // Create a map of layer-name to layer config for quick lookup
        const layerMap = new Map<string, any>();
        firmwareFormat.actions.layers.forEach((layer: any) => {
          const layerName = layer['layer-name'];
          if (layerName) {
            layerMap.set(layerName, layer);
            // Log how many actions each layer has in the original config
            const actionCount = Object.keys(layer['layer-config'] || {}).length;
            console.log(`[Macropad] Original layer "${layerName}" has ${actionCount} actions:`, Object.keys(layer['layer-config'] || {}));
          }
        });

        // Track which layers we're updating (from UI state)
        const updatedLayerNames = new Set<string>();

        // CRITICAL: Like v2, we need to update ONLY the components that were actually changed
        // But we must preserve ALL other components from the original config
        // The UI state (actions.actions) might not have all components if they weren't loaded or edited
        
        // Process only layers that exist in UI state (these are the ones we might have edited)
        if (actions.actions) {
          Object.keys(actions.actions).forEach((layerName, index) => {
            updatedLayerNames.add(layerName);
            const layerConfig = actions.actions[layerName];

            // Find existing layer or create new one
            let layer = layerMap.get(layerName);
            if (!layer) {
              // Create new layer if it doesn't exist
              layer = {
                'layer-name': layerName,
                active: index === 0, // First layer is active by default
                'layer-config': {},
              };
              firmwareFormat.actions.layers.push(layer);
              layerMap.set(layerName, layer);
            }

            // CRITICAL: Start with ALL existing actions from original config
            // This ensures we preserve ALL actions, not just the ones in UI state
            const existingLayerConfig = layer['layer-config'] || {};
            const mergedLayerConfig: any = {};
            
            // First, copy ALL existing actions to preserve order and unedited actions
            Object.keys(existingLayerConfig).forEach(componentId => {
              mergedLayerConfig[componentId] = JSON.parse(JSON.stringify(existingLayerConfig[componentId])); // Deep copy
            });
            
            // Then, update ONLY the components that exist in UI state (these are the ones we might have edited)
            // Transform action format: buttonPress -> report for each component
            Object.keys(layerConfig).forEach(componentId => {
              const action = layerConfig[componentId];
              const transformedAction: any = { ...action };

              // For encoders, preserve the structure - encoders have clockwise, counterclockwise, and buttonPress
              if (transformedAction.type === 'encoder') {
                // Encoder structure is correct - just ensure nested actions use 'report' not 'buttonPress'
                if (transformedAction.clockwise && transformedAction.clockwise.buttonPress) {
                  transformedAction.clockwise.report = transformedAction.clockwise.buttonPress;
                  delete transformedAction.clockwise.buttonPress;
                }
                if (transformedAction.counterclockwise && transformedAction.counterclockwise.buttonPress) {
                  transformedAction.counterclockwise.report = transformedAction.counterclockwise.buttonPress;
                  delete transformedAction.counterclockwise.buttonPress;
                }
                if (transformedAction.buttonPress && transformedAction.buttonPress.buttonPress) {
                  transformedAction.buttonPress.report = transformedAction.buttonPress.buttonPress;
                  delete transformedAction.buttonPress.buttonPress;
                }
                // buttonPress at encoder level is correct - don't convert it
                
                // Deep merge encoder actions to preserve nested structure
                const existingAction = existingLayerConfig[componentId];
                if (existingAction && existingAction.type === 'encoder') {
                  mergedLayerConfig[componentId] = {
                    ...existingAction, // Keep existing encoder structure
                    ...transformedAction, // Override with our changes
                    // Deep merge nested actions - prefer new if exists, otherwise keep existing
                    clockwise: transformedAction.clockwise || existingAction.clockwise,
                    counterclockwise: transformedAction.counterclockwise || existingAction.counterclockwise,
                    buttonPress: transformedAction.buttonPress || existingAction.buttonPress,
                  };
                } else {
                  mergedLayerConfig[componentId] = transformedAction;
                }
              } else {
                // For non-encoders (buttons), convert buttonPress to report
                if (transformedAction.buttonPress) {
                  transformedAction.report = transformedAction.buttonPress;
                  delete transformedAction.buttonPress;
                }
                // Update this component in the merged config
                mergedLayerConfig[componentId] = transformedAction;
              }
            });
            
            // Verify we haven't lost any actions
            const originalCount = Object.keys(existingLayerConfig).length;
            const mergedCount = Object.keys(mergedLayerConfig).length;
            if (mergedCount < originalCount) {
              console.error(`[Macropad] WARNING: Lost ${originalCount - mergedCount} actions when merging layer ${layerName}!`);
              console.error(`[Macropad] Original actions:`, Object.keys(existingLayerConfig));
              console.error(`[Macropad] Merged actions:`, Object.keys(mergedLayerConfig));
            } else {
              console.log(`[Macropad] Layer ${layerName}: Preserved ${originalCount} actions, updated ${Object.keys(layerConfig).length} from UI state`);
            }
            
            layer['layer-config'] = mergedLayerConfig;
          });
        }

        // CRITICAL: Preserve layers from original config that we haven't edited
        // Only update layers we've actually changed, keep all others intact
        console.log(`[Macropad] Preserving ${firmwareFormat.actions.layers.length} total layers, updating ${updatedLayerNames.size} layers`);
        
        // Update active status for ALL layers based on UI's activeLayer selection
        // This ensures the saved config matches what the user sees in the UI
        firmwareFormat.actions.layers.forEach((layer: any) => {
          const layerName = layer['layer-name'];
          layer.active = (layerName === activeLayer);
        });
        
        // Ensure at least one layer is marked as active (safety check)
        const hasActiveLayer = firmwareFormat.actions.layers.some((layer: any) => layer.active);
        if (!hasActiveLayer && firmwareFormat.actions.layers.length > 0) {
          // Find the layer matching activeLayer, or use first layer
          const matchingLayer = firmwareFormat.actions.layers.find((layer: any) => layer['layer-name'] === activeLayer);
          if (matchingLayer) {
            matchingLayer.active = true;
            console.log(`[Macropad] Set active layer to: ${activeLayer} (found in firmware layers)`);
          } else {
            firmwareFormat.actions.layers[0].active = true;
            console.log(`[Macropad] Active layer ${activeLayer} not found in firmware, using first layer: ${firmwareFormat.actions.layers[0]['layer-name']}`);
          }
        }

        // Log detailed information about what we're saving
        console.log('[Macropad] ========== SAVE CONFIGURATION ==========');
        console.log(`[Macropad] Total layers to save: ${firmwareFormat.actions.layers.length}`);
        firmwareFormat.actions.layers.forEach((layer: any, idx: number) => {
          const layerName = layer['layer-name'];
          const actionCount = Object.keys(layer['layer-config'] || {}).length;
          console.log(`[Macropad] Layer ${idx + 1}: "${layerName}" (active: ${layer.active}), ${actionCount} actions`);
        });
        console.log(`[Macropad] Active layer in UI: ${activeLayer}`);
        
        // Validate the format matches what firmware expects
        console.log(
          '[Macropad] Complete firmware format being saved:',
          JSON.stringify(firmwareFormat, null, 2)
        );
        console.log('[Macropad] ========================================');
        
        // Verify all actions use 'report' not 'buttonPress' (except encoders which correctly have buttonPress)
        let hasButtonPress = false;
        firmwareFormat.actions?.layers?.forEach((layer: any) => {
          if (layer['layer-config']) {
            Object.keys(layer['layer-config']).forEach(componentId => {
              const action = layer['layer-config'][componentId];
              // Encoders correctly have buttonPress at the top level - this is expected
              if (action.type === 'encoder') {
                // Encoder buttonPress is correct - check nested actions use 'report'
                if (action.clockwise && action.clockwise.buttonPress) {
                  console.error(`[Macropad] ERROR: Encoder ${componentId}.clockwise has buttonPress, should be 'report'`);
                  hasButtonPress = true;
                }
                if (action.counterclockwise && action.counterclockwise.buttonPress) {
                  console.error(`[Macropad] ERROR: Encoder ${componentId}.counterclockwise has buttonPress, should be 'report'`);
                  hasButtonPress = true;
                }
                if (action.buttonPress && action.buttonPress.buttonPress) {
                  console.error(`[Macropad] ERROR: Encoder ${componentId}.buttonPress has nested buttonPress, should be 'report'`);
                  hasButtonPress = true;
                }
              } else if (action.buttonPress) {
                // Non-encoder actions should use 'report', not 'buttonPress'
                console.error(`[Macropad] ERROR: Found buttonPress in ${componentId}, should be 'report'`);
                hasButtonPress = true;
              }
            });
          }
        });
        
        if (hasButtonPress) {
          console.error('[Macropad] Configuration contains buttonPress where report is expected - this may break the firmware!');
        }

        // CRITICAL: Only save actions, never save components
        // Components JSON is read-only and should never be modified by this UI
        // Pass serialPort if available, otherwise use deviceId
        const deviceIdentifier = selectedDevice?.serialPort || selectedDevice?.id || '';
        console.log('[Macropad] 📤 Sending actions configuration update (JSON protocol)');
        console.log('[Macropad]    Device:', deviceIdentifier);
        console.log('[Macropad]    Config Type: actions');
        console.log('[Macropad]    Config Size:', JSON.stringify(firmwareFormat).length, 'bytes');
        console.log('[Macropad]    Config Preview:', JSON.stringify(firmwareFormat, null, 2).substring(0, 500) + '...');
        
        // Validate that actions object exists
        if (!firmwareFormat.actions) {
          const errorMsg = 'Invalid configuration: actions object is missing';
          console.error('[Macropad] ❌', errorMsg);
          setError(errorMsg);
          setSaving(false);
          return;
        }
        
        // Use individual actions:set commands for each changed component (more reliable than actions:load)
        // This avoids large JSON parsing issues and matches the working serial monitor approach
        let result: { success: boolean; error?: string } = { success: true };
        
        if ('serial' in navigator && webSerialService.isConnected()) {
          console.log('[Macropad] Using Web Serial API to save config with individual actions:set commands');
          try {
            // Find the layer index for the active layer
            const layerIndex = firmwareFormat.actions.layers.findIndex(
              (layer: any) => layer['layer-name'] === activeLayer
            );
            
            if (layerIndex === -1) {
              throw new Error(`Active layer "${activeLayer}" not found in firmware config`);
            }
            
            // Send individual actions:set commands for each changed component
            const changedComponents = Array.from(pendingChanges);
            console.log(`[Macropad] Saving ${changedComponents.length} changed components using actions:set`);
            
            // Get the layer from firmwareFormat (which has the merged UI changes)
            const layer = firmwareFormat.actions.layers[layerIndex];
            if (!layer || !layer['layer-config']) {
              throw new Error(`Layer ${layerIndex} (${activeLayer}) not found or has no layer-config`);
            }
            
            for (let i = 0; i < changedComponents.length; i++) {
              const componentId = changedComponents[i];
              
              // Verify connection is still alive before each command
              if (!webSerialService.isConnected()) {
                console.warn(`[Macropad] Connection lost, attempting to reconnect...`);
                try {
                  await webSerialService.connect();
                  console.log(`[Macropad] ✅ Reconnected successfully`);
                } catch (reconnectError) {
                  const errorMsg = reconnectError instanceof Error ? reconnectError.message : 'Unknown error';
                  console.error(`[Macropad] ❌ Failed to reconnect:`, errorMsg);
                  result.success = false;
                  result.error = `Connection lost and reconnection failed: ${errorMsg}`;
                  break;
                }
              }
              
              // Get action from the merged firmwareFormat (includes UI changes)
              const action = layer['layer-config'][componentId];
              
              if (!action) {
                console.warn(`[Macropad] Component ${componentId} not found in layer config, skipping`);
                continue;
              }
              
              // Normalize report arrays: convert hex strings to integers
              const normalizedAction = { ...action };
              if (normalizedAction.report && Array.isArray(normalizedAction.report)) {
                normalizedAction.report = normalizedAction.report.map((item: any) => {
                  if (typeof item === 'string' && item.startsWith('0x')) {
                    return parseInt(item, 16);
                  }
                  return item;
                });
              }
              
              // Normalize encoder nested actions
              if (normalizedAction.type === 'encoder') {
                ['clockwise', 'counterclockwise', 'buttonPress'].forEach(key => {
                  if (normalizedAction[key]?.report) {
                    normalizedAction[key].report = normalizedAction[key].report.map((item: any) => {
                      if (typeof item === 'string' && item.startsWith('0x')) {
                        return parseInt(item, 16);
                      }
                      return item;
                    });
                  }
                });
              }
              
              const key = `actions.layers.${layerIndex}.layer-config.${componentId}`;
              console.log(`[Macropad] Setting ${componentId} in layer ${layerIndex} (${i + 1}/${changedComponents.length}):`, normalizedAction);
              
              try {
                await webSerialService.setActionValue(key, normalizedAction);
                console.log(`[Macropad] ✅ Successfully set ${componentId}`);
                
                // Small delay between commands to avoid overwhelming the device
                // This helps prevent connection issues and gives the firmware time to process
                if (i < changedComponents.length - 1) {
                  await new Promise(resolve => setTimeout(resolve, 100));
                }
              } catch (error) {
                const errorMsg = error instanceof Error ? error.message : 'Unknown error';
                console.error(`[Macropad] ❌ Failed to set ${componentId}:`, errorMsg);
                
                // If it's a connection error, try to reconnect and retry once
                if (errorMsg.includes('Not connected') || errorMsg.includes('connection') || errorMsg.includes('timeout')) {
                  console.log(`[Macropad] Connection issue detected, attempting to reconnect and retry...`);
                  try {
                    await webSerialService.disconnect();
                    await new Promise(resolve => setTimeout(resolve, 500));
                    await webSerialService.connect();
                    await new Promise(resolve => setTimeout(resolve, 200));
                    
                    // Retry the command once
                    await webSerialService.setActionValue(key, normalizedAction);
                    console.log(`[Macropad] ✅ Successfully set ${componentId} after reconnection`);
                    continue; // Success, continue to next component
                  } catch (retryError) {
                    const retryErrorMsg = retryError instanceof Error ? retryError.message : 'Unknown error';
                    console.error(`[Macropad] ❌ Retry failed:`, retryErrorMsg);
                    result.success = false;
                    result.error = `Failed to set ${componentId} even after reconnection: ${retryErrorMsg}`;
                    break;
                  }
                } else {
                  result.success = false;
                  result.error = `Failed to set ${componentId}: ${errorMsg}`;
                  break; // Stop on first error
                }
              }
            }
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            result = { success: false, error: errorMsg };
          }
        } else {
          // Fallback to IPC handler - use individual actions:set commands (more reliable than actions:load)
          console.log('[Macropad] Using IPC handler to save config with individual actions:set commands');
          try {
            // Find the layer index for the active layer
            const layerIndex = firmwareFormat.actions.layers.findIndex(
              (layer: any) => layer['layer-name'] === activeLayer
            );
            
            if (layerIndex === -1) {
              throw new Error(`Active layer "${activeLayer}" not found in firmware config`);
            }
            
            // Send individual actions:set commands for each changed component
            const changedComponents = Array.from(pendingChanges);
            console.log(`[Macropad] Saving ${changedComponents.length} changed components using actions:set via IPC`);
            
            // Get the layer from firmwareFormat (which has the merged UI changes)
            const layer = firmwareFormat.actions.layers[layerIndex];
            if (!layer || !layer['layer-config']) {
              throw new Error(`Layer ${layerIndex} (${activeLayer}) not found or has no layer-config`);
            }
            
            for (let i = 0; i < changedComponents.length; i++) {
              const componentId = changedComponents[i];
              
              // Get action from the merged firmwareFormat (includes UI changes)
              const action = layer['layer-config'][componentId];
              
              if (!action) {
                console.warn(`[Macropad] Component ${componentId} not found in layer config, skipping`);
                continue;
              }
              
              // Normalize report arrays: convert hex strings to integers
              const normalizedAction = { ...action };
              if (normalizedAction.report && Array.isArray(normalizedAction.report)) {
                normalizedAction.report = normalizedAction.report.map((item: any) => {
                  if (typeof item === 'string' && item.startsWith('0x')) {
                    return parseInt(item, 16);
                  }
                  return item;
                });
              }
              
              // Normalize encoder nested actions
              if (normalizedAction.type === 'encoder') {
                ['clockwise', 'counterclockwise', 'buttonPress'].forEach(key => {
                  if (normalizedAction[key]?.report) {
                    normalizedAction[key].report = normalizedAction[key].report.map((item: any) => {
                      if (typeof item === 'string' && item.startsWith('0x')) {
                        return parseInt(item, 16);
                      }
                      return item;
                    });
                  }
                });
              }
              
              const key = `actions.layers.${layerIndex}.layer-config.${componentId}`;
              console.log(`[Macropad] Setting ${componentId} in layer ${layerIndex} via IPC (${i + 1}/${changedComponents.length}):`, normalizedAction);
              
              try {
                const setResult = await window.electronAPI.macropad.sendSerialCommand(
            deviceIdentifier,
                  'actions:set',
                  { key, value: normalizedAction }
                );
                
                if (!setResult?.success) {
                  throw new Error(setResult?.error || `Failed to set ${componentId}`);
                }
                console.log(`[Macropad] ✅ Successfully set ${componentId} via IPC`);
                
                // Small delay between commands to avoid overwhelming the device
                // This helps prevent connection issues and gives the firmware time to process
                if (i < changedComponents.length - 1) {
                  await new Promise(resolve => setTimeout(resolve, 100));
                }
              } catch (error) {
                const errorMsg = error instanceof Error ? error.message : 'Unknown error';
                console.error(`[Macropad] ❌ Failed to set ${componentId} via IPC:`, errorMsg);
                
                // If it's a connection error, try to reconnect and retry once
                if (errorMsg.includes('Not connected') || errorMsg.includes('connection') || errorMsg.includes('timeout')) {
                  console.log(`[Macropad] Connection issue detected, attempting to reconnect and retry...`);
                  try {
                    // Force reconnect by disconnecting and reconnecting
                    await window.electronAPI.macropad.forceReconnect(deviceIdentifier);
                    await new Promise(resolve => setTimeout(resolve, 500));
                    
                    // Retry the command once
                    const retryResult = await window.electronAPI.macropad.sendSerialCommand(
                      deviceIdentifier,
                      'actions:set',
                      { key, value: normalizedAction }
                    );
                    
                    if (!retryResult?.success) {
                      throw new Error(retryResult?.error || `Failed to set ${componentId} after reconnection`);
                    }
                    console.log(`[Macropad] ✅ Successfully set ${componentId} via IPC after reconnection`);
                    continue; // Success, continue to next component
                  } catch (retryError) {
                    const retryErrorMsg = retryError instanceof Error ? retryError.message : 'Unknown error';
                    console.error(`[Macropad] ❌ Retry failed:`, retryErrorMsg);
                    result.success = false;
                    result.error = `Failed to set ${componentId} even after reconnection: ${retryErrorMsg}`;
                    break;
                  }
                } else {
                  result.success = false;
                  result.error = `Failed to set ${componentId}: ${errorMsg}`;
                  break; // Stop on first error
                }
              }
            }
          } catch (error) {
            const errorMsg = error instanceof Error ? error.message : 'Unknown error';
            result = { success: false, error: errorMsg };
          }
        }
        
        console.log('[Macropad] 📥 Save operation completed:');
        console.log('[Macropad]    Success:', result.success);
        if (result.error) {
          console.error('[Macropad]    Error:', result.error);
        }

        // Verify connection is still alive after save operations
        if (result.success) {
          try {
            if ('serial' in navigator && webSerialService.isConnected()) {
              // Quick ping to verify connection is still alive
              await webSerialService.sendCommand({ command: 'ping' });
              console.log('[Macropad] ✅ Connection verified after save');
            } else {
              // For IPC, verify connection with a ping
              const pingResult = await window.electronAPI.macropad.sendSerialCommand(
                deviceIdentifier,
                'ping'
              );
              if (pingResult?.success) {
                console.log('[Macropad] ✅ Connection verified after save via IPC');
              } else {
                console.warn('[Macropad] ⚠️  Connection check failed after save, but save succeeded');
              }
            }
          } catch (verifyError) {
            console.warn('[Macropad] ⚠️  Could not verify connection after save:', verifyError);
            // Don't fail the save operation if verification fails - save already succeeded
          }
        }

        if (result.success) {
          // Check for warning (e.g., reload failed)
          const hasWarning = (result as any).warning;
          
          // Reload configuration to ensure UI is in sync with device
          try {
            await loadData();
            // Update original actions to match current
            setOriginalActions(JSON.parse(JSON.stringify(actions)));
            setPendingChanges(new Set());
            
            // Show success modal
            setSaveModal({
              show: true,
              success: true,
              message: 'Configuration saved successfully!',
              details: hasWarning 
                ? `The key bindings have been saved to the device. ${(result as any).warning}`
                : 'The key bindings have been updated on the device. The configuration has been reloaded to reflect the changes.',
            });
          } catch (reloadError) {
            console.error('[Macropad] Error reloading after save:', reloadError);
            // Show warning modal - saved but reload failed
            setSaveModal({
              show: true,
              success: true,
              message: 'Configuration saved, but reload failed',
              details: `The configuration was saved to the device, but we couldn't reload it to verify. Error: ${reloadError instanceof Error ? reloadError.message : 'Unknown error'}. You may need to manually reload the configuration or restart the device.`,
            });
          }
        } else {
          const errorMsg = result.error || 'Failed to save configuration';
          setError(errorMsg);
          
          // Show error modal
          setSaveModal({
            show: true,
            success: false,
            message: 'Failed to save configuration',
            details: errorMsg,
          });
        }
      } else {
        // Development mode - just clear pending changes
        setOriginalActions(JSON.parse(JSON.stringify(actions)));
        setPendingChanges(new Set());
      }
    } catch (err) {
      console.error('[Macropad] Error saving config:', err);
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(errorMsg);
      
      // Show error modal
      setSaveModal({
        show: true,
        success: false,
        message: 'Error saving configuration',
        details: errorMsg,
      });
    } finally {
      setSaving(false);
    }
  };

  const getGridPosition = (component: Component) => {
    return {
      row: component.startLocation.row + 1,
      col: component.startLocation.column + 1,
      rowSpan: component.size.rows,
      colSpan: component.size.columns,
    };
  };

  const selectedComponentData = components?.components.find(c => c.id === selectedComponent);

  // Always use components (either loaded or mock)
  const displayComponents = components || getMockComponents();
  const displayActions = actions || getMockActions();

  return (
    <MacropadProvider
      pendingChangesCount={pendingChanges.size}
      saveConfig={saveConfig}
      saving={saving}
    >
      <div className="flex flex-1 flex-col overflow-auto">
        {displayComponents && (
          <div className="flex flex-col gap-6">
            {/* Layer Dropdown - Above Macropad Grid */}
            {displayActions && displayActions.actions && Object.keys(displayActions.actions).length > 0 && (
              <div className="flex justify-center">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-muted-foreground">Layer:</label>
                  <select
                    value={activeLayer}
                    onChange={e => setActiveLayer(e.target.value)}
                    className="px-3 py-1.5 text-sm rounded-md border border-border bg-background hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {Object.keys(displayActions.actions).map(layer => (
                      <option key={layer} value={layer}>
                        {layer}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Macropad Grid and Button Configuration - Side by Side */}
            <div className="flex justify-center gap-6 items-start">
              {/* Macropad Grid */}
              <div className="rounded-lg border border-border bg-card p-4 inline-block">
                <div
                  className="grid gap-1.5"
                  style={{
                    gridTemplateRows: `repeat(${GRID_ROWS}, 40px)`,
                    gridTemplateColumns: `repeat(${GRID_COLS}, 40px)`,
                  }}
                >
                  {displayComponents.components
                    .filter(component => component && component.startLocation) // Filter out invalid components
                    .map(component => {
                      const pos = getGridPosition(component);
                      const action = getComponentAction(component.id);
                      const isSelected = selectedComponent === component.id;

                      return (
                        <div
                          key={component.id}
                          className={`rounded border-2 transition-all cursor-pointer flex items-center justify-center text-xs ${
                            isSelected
                              ? 'border-primary bg-primary/10 shadow-lg scale-105 z-10'
                              : 'border-border hover:border-primary/50'
                          }`}
                          style={{
                            gridRow: `${pos.row} / span ${pos.rowSpan}`,
                            gridColumn: `${pos.col} / span ${pos.colSpan}`,
                          }}
                          onClick={() => handleComponentSelect(component.id)}
                        >
                          {component.type === 'display' ? (
                            <div className="w-full h-full flex items-center justify-center bg-black rounded text-green-400 font-mono text-[10px] p-1">
                              Display
                            </div>
                          ) : component.type === 'encoder' ? (
                            <div className="w-full h-full flex flex-col items-center justify-center">
                              <div className="text-[8px] mb-0.5">↺</div>
                              <div className="w-6 h-6 rounded-full border border-border flex items-center justify-center bg-muted text-[10px]">
                                E
                              </div>
                              <div className="text-[8px] mt-0.5">↻</div>
                            </div>
                          ) : (
                            <div className="relative w-full h-full flex items-center justify-center">
                              <div className="text-[10px] font-medium">
                                {component.id.replace('button-', 'B')}
                              </div>
                              {action && (
                                <div className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-green-500" />
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>

              {/* Button Configuration - Right of Macropad Grid */}
              {selectedComponent && (
                <div className="rounded-lg border border-border bg-card p-4 w-64 flex-shrink-0">
                  <div className="mb-4">
                    <h3 className="font-semibold text-lg">Button Configuration</h3>
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-col gap-2">
                      <span className="text-sm font-medium text-muted-foreground">
                        Selected Key:
                      </span>
                      <span className="text-sm font-semibold">{selectedComponent}</span>
                    </div>
                    <div className="flex flex-col gap-2">
                      <span className="text-sm font-medium text-muted-foreground">
                        Key Binding:
                      </span>
                      <span className="text-sm">
                        {(() => {
                          const action = getComponentAction(selectedComponent) as any;
                          if (!action) {
                            return <span className="text-muted-foreground italic">No binding</span>;
                          }

                          // Format the action for display
                          if (action.type === 'hid' && (action.report || action.buttonPress)) {
                            const report = action.report || action.buttonPress;
                            // Try to find the key name from the HID report
                            const reportStr = JSON.stringify(report);
                            const keyName = hidToKeyName[reportStr];

                            if (keyName) {
                              return <span className="font-mono">{keyName}</span>;
                            }
                            // If not found, try to extract the key code from the report
                            // HID reports are 8 bytes, key code is typically at index 2
                            if (Array.isArray(report) && report.length >= 3) {
                              const keyCode = report[2];
                              // Try to convert hex string to decimal
                              let keyCodeNum: number;
                              if (typeof keyCode === 'string') {
                                // Handle "0x04" format
                                keyCodeNum = parseInt(keyCode, 16);
                              } else {
                                keyCodeNum = keyCode;
                              }
                              
                              // Letters A-Z (0x04-0x1D)
                              if (keyCodeNum >= 4 && keyCodeNum <= 29) {
                                const letter = String.fromCharCode(65 + (keyCodeNum - 4));
                                return <span className="font-mono">{letter}</span>;
                              }
                              // Numbers 1-9 (0x1E-0x26)
                              if (keyCodeNum >= 30 && keyCodeNum <= 38) {
                                const number = String(keyCodeNum - 29);
                                return <span className="font-mono">{number}</span>;
                              }
                              // Number 0 (0x27)
                              if (keyCodeNum === 39) {
                                return <span className="font-mono">0</span>;
                              }
                            }
                            // Fallback: show the raw report
                            return <span className="font-mono text-xs">HID: {JSON.stringify(report).substring(0, 30)}...</span>;
                          }

                          if (action.type === 'macro' && action.macro) {
                            return <span className="font-mono">Macro</span>;
                          }

                          if (action.type === 'mouse') {
                            return <span className="font-mono">Mouse Control</span>;
                          }

                          if (action.type === 'cycle-layer') {
                            return <span className="font-mono">Cycle Layer</span>;
                          }

                          if (action.type === 'display-mode') {
                            return (
                              <span className="font-mono">
                                Display Mode: {action.targetLayer || 'N/A'}
                              </span>
                            );
                          }

                          if (action.type === 'multimedia' && action.report) {
                            return (
                              <span className="font-mono">
                                Multimedia: {JSON.stringify(action.report)}
                              </span>
                            );
                          }

                          if (action.type === 'encoder') {
                            return <span className="font-mono">Encoder</span>;
                          }

                          return (
                            <span className="font-mono text-xs">{JSON.stringify(action)}</span>
                          );
                        })()}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Save Config and Reset Buttons - Far Right of Screen */}
            <div className="fixed right-6 bottom-6 z-50 flex gap-2">
              <button
                onClick={resetConfig}
                disabled={saving || !selectedDevice?.connected || !window.electronAPI?.macropad}
                className="flex items-center gap-2 px-4 py-2 rounded-md bg-destructive text-destructive-foreground hover:bg-destructive/90 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium shadow-lg"
                title="Reset actions configuration to default"
              >
                Reset Config
              </button>
              <button
                onClick={saveConfig}
                disabled={saving || pendingChanges.size === 0}
                className="flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium shadow-lg"
              >
                {pendingChanges.size > 0 && (
                  <span className="flex items-center justify-center w-5 h-5 rounded-full bg-primary-foreground/20 text-primary-foreground text-xs font-semibold">
                    {pendingChanges.size}
                  </span>
                )}
                {saving ? 'Saving...' : 'Save Config'}
              </button>
            </div>

            {/* Configuration Panel - Appears Below */}
            {selectedComponent && selectedComponentData && (
              <div className="rounded-lg border border-border bg-card p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="font-semibold text-lg">Configure {selectedComponentData.id}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      Type: {selectedComponentData.type}
                      {selectedComponentData.type === 'encoder' &&
                        selectedComponentData.withButton &&
                        ' (with button)'}
                    </p>
                  </div>
                  <button
                    onClick={() => handleComponentSelect(null)}
                    className="px-3 py-1.5 text-sm rounded-md bg-muted hover:bg-muted/80"
                  >
                    Close
                  </button>
                </div>

                {/* Tab Navigation */}
                <div className="flex gap-2 mb-6 border-b border-border">
                  {(['keyboard', 'extended', 'macros', 'mouse'] as ConfigTab[]).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`px-4 py-2 text-sm font-medium transition-colors ${
                        activeTab === tab
                          ? 'border-b-2 border-primary text-primary'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {tab.charAt(0).toUpperCase() + tab.slice(1)}
                    </button>
                  ))}
                </div>

                {/* Encoder Parts Tabs (if encoder is selected) */}
                {selectedComponentData.type === 'encoder' && (
                  <div className="flex gap-2 mb-4">
                    {(['clockwise', 'counterclockwise', 'button'] as EncoderTab[]).map(tab => (
                      <button
                        key={tab}
                        onClick={() => setActiveEncoderTab(tab)}
                        className={`px-3 py-1.5 text-sm rounded-md ${
                          activeEncoderTab === tab
                            ? 'bg-primary text-primary-foreground'
                            : 'bg-muted hover:bg-muted/80'
                        }`}
                      >
                        {tab === 'button'
                          ? 'Button Press'
                          : tab.charAt(0).toUpperCase() + tab.slice(1)}
                      </button>
                    ))}
                  </div>
                )}

                {/* Tab Content */}
                <div className="space-y-4">
                  {activeTab === 'keyboard' && (
                    <div>
                      <h4 className="font-semibold mb-4">Keyboard Keys</h4>
                      <div className="flex justify-center">
                        <div className="inline-block border border-border rounded-lg p-4 bg-muted/20">
                          {keyboardLayout.map((row, rowIndex) => (
                            <div key={rowIndex} className="flex gap-1 mb-1">
                              {row.map(key => (
                                <button
                                  key={key.key}
                                  onClick={() => {
                                    applyKeyboardKey(key.key);
                                  }}
                                  className={`px-2 py-2 text-xs font-medium rounded border transition-all ${
                                    selectedKeys.has(key.key)
                                      ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                      : 'border-border hover:border-primary/50 bg-background'
                                  }`}
                                  style={{ width: `${key.width * 40}px`, minWidth: '40px' }}
                                >
                                  {key.label}
                                </button>
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-4 text-center">
                        Selected: {selectedKeys.size > 0 ? Array.from(selectedKeys).join(', ') : 'None'} - Click a key to assign it (click again to remove)
                      </p>
                    </div>
                  )}

                  {activeTab === 'extended' && (
                    <div className="flex justify-center">
                      <div className="flex gap-6 items-start">
                        {/* Numpad Section */}
                        <div>
                          <h4 className="font-semibold mb-3 text-center">Numpad</h4>
                          <div className="inline-block border border-border rounded-lg p-4 bg-muted/20">
                            <div
                              className="grid grid-cols-4 gap-1.5"
                              style={{ width: 'fit-content' }}
                            >
                              {/* Row 1: Num, /, *, - */}
                              <button
                                onClick={() => {
                                  applyKeyboardKey('numlock');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('numlock')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{ gridColumn: '1', minWidth: '50px', minHeight: '50px' }}
                              >
                                Num
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('/');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('/')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{ gridColumn: '2', minWidth: '50px', minHeight: '50px' }}
                              >
                                /
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('*');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('*')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{ gridColumn: '3', minWidth: '50px', minHeight: '50px' }}
                              >
                                *
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('-');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('-')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{ gridColumn: '4', minWidth: '50px', minHeight: '50px' }}
                              >
                                -
                              </button>

                              {/* Row 2: 7, 8, 9, + (spanning 2 rows) */}
                              <button
                                onClick={() => {
                                  applyKeyboardKey('7');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('7')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '1',
                                  gridRow: '2',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                7
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('8');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('8')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '2',
                                  gridRow: '2',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                8
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('9');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('9')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '3',
                                  gridRow: '2',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                9
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('+');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('+')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '4',
                                  gridRow: '2 / span 2',
                                  minWidth: '50px',
                                  minHeight: '105px',
                                }}
                              >
                                +
                              </button>

                              {/* Row 3: 4, 5, 6 */}
                              <button
                                onClick={() => {
                                  applyKeyboardKey('4');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('4')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '1',
                                  gridRow: '3',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                4
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('5');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('5')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '2',
                                  gridRow: '3',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                5
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('6');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('6')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '3',
                                  gridRow: '3',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                6
                              </button>

                              {/* Row 4: 1, 2, 3, Enter (spanning 2 rows) */}
                              <button
                                onClick={() => {
                                  applyKeyboardKey('1');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('1')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '1',
                                  gridRow: '4',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                1
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('2');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('2')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '2',
                                  gridRow: '4',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                2
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('3');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('3')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '3',
                                  gridRow: '4',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                3
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('enter');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('enter')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '4',
                                  gridRow: '4 / span 2',
                                  minWidth: '50px',
                                  minHeight: '105px',
                                }}
                              >
                                ↩
                              </button>

                              {/* Row 5: 0 (spanning 2 cols), . */}
                              <button
                                onClick={() => {
                                  applyKeyboardKey('0');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('0')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '1 / span 2',
                                  gridRow: '5',
                                  minWidth: '105px',
                                  minHeight: '50px',
                                }}
                              >
                                0
                              </button>
                              <button
                                onClick={() => {
                                  applyKeyboardKey('.');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKeys.has('.')
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{
                                  gridColumn: '3',
                                  gridRow: '5',
                                  minWidth: '50px',
                                  minHeight: '50px',
                                }}
                              >
                                .
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Combined Navigation, Media, and Volume Keys - To the right of numpad */}
                        <div>
                          <h4 className="font-semibold mb-3 text-center">
                            Navigation, Media & Volume Keys
                          </h4>
                          <div className="inline-block border border-border rounded-lg p-4 bg-muted/20">
                            {extendedKeysLayout.map((row, rowIndex) => (
                              <div key={rowIndex} className="flex gap-1.5 mb-1.5">
                                {row.map((key, keyIndex) =>
                                  key.spacer ? (
                                    <div
                                      key={`spacer-${rowIndex}-${keyIndex}`}
                                      style={{
                                        width: `${key.width * 50}px`,
                                        minWidth: key.width > 0 ? `${key.width * 50}px` : '20px',
                                      }}
                                    />
                                  ) : (
                                    <button
                                      key={key.key || `${rowIndex}-${keyIndex}`}
                                      onClick={() => {
                                        if (key.key) {
                                          applyKeyboardKey(key.key);
                                        }
                                      }}
                                      className={`px-2 py-2 text-xs font-medium rounded border transition-all ${
                                        key.key && selectedKeys.has(key.key)
                                          ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                          : 'border-border hover:border-primary/50 bg-background'
                                      }`}
                                      style={{
                                        width: `${key.width * 50}px`,
                                        minWidth: '50px',
                                        minHeight: '50px',
                                        fontSize: '0.7rem',
                                        lineHeight: '1.2',
                                      }}
                                    >
                                      {key.label}
                                    </button>
                                  )
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeTab === 'macros' && (
                    <div>
                      <h4 className="font-semibold mb-4">Available Macros</h4>
                      {macros.length === 0 ? (
                        <div className="text-sm text-muted-foreground">
                          <p>No macros available.</p>
                          <p className="mt-2">Go to the Macros page to create some macros.</p>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3">
                          {macros.map(macro => (
                            <div
                              key={macro.id}
                              className="p-4 rounded-lg border border-border bg-muted/50"
                            >
                              <h5 className="font-medium mb-1">{macro.name}</h5>
                              <p className="text-xs text-muted-foreground mb-3 line-clamp-2">
                                {macro.description}
                              </p>
                              <button
                                className="w-full px-3 py-1.5 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
                                onClick={() => {
                                  applyMacro(macro.id);
                                }}
                              >
                                Assign
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'mouse' && (
                    <div>
                      <h4 className="font-semibold mb-4">Mouse Controls</h4>
                      <div className="mb-6">
                        <h5 className="text-sm font-medium mb-3">Mouse Buttons</h5>
                        <div className="grid grid-cols-3 gap-3">
                          {['left-click', 'right-click', 'middle-click'].map(controlKey => (
                            <button
                              key={controlKey}
                              className="px-4 py-3 rounded-md border border-border hover:border-primary/50 bg-muted/50 hover:bg-muted"
                              onClick={() => {
                                applyMouseControl(controlKey);
                              }}
                            >
                              {mouseControls[controlKey as keyof typeof mouseControls].label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <h5 className="text-sm font-medium mb-3">Scrolling</h5>
                        <div className="grid grid-cols-2 gap-3">
                          {['scroll-up', 'scroll-down'].map(controlKey => (
                            <button
                              key={controlKey}
                              className="px-4 py-3 rounded-md border border-border hover:border-primary/50 bg-muted/50 hover:bg-muted"
                              onClick={() => {
                                applyMouseControl(controlKey);
                              }}
                            >
                              {mouseControls[controlKey as keyof typeof mouseControls].label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Save Status Modal */}
      {saveModal.show && (
        <div
          className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
          onClick={() => setSaveModal({ show: false, success: false, message: '' })}
        >
          <div
            className="bg-card border border-border rounded-lg p-6 max-w-md w-full mx-4 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-4">
              {saveModal.success ? (
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center">
                  <svg
                    className="w-6 h-6 text-green-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
              ) : (
                <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-500/20 flex items-center justify-center">
                  <svg
                    className="w-6 h-6 text-red-500"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </div>
              )}
              <div className="flex-1 min-w-0">
                <h3
                  className={`text-lg font-semibold mb-2 ${
                    saveModal.success ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {saveModal.message}
                </h3>
                {saveModal.details && (
                  <p className="text-sm text-muted-foreground mb-4 whitespace-pre-wrap">
                    {saveModal.details}
                  </p>
                )}
                <button
                  onClick={() => setSaveModal({ show: false, success: false, message: '' })}
                  className={`w-full px-4 py-2 rounded-md font-medium transition-colors ${
                    saveModal.success
                      ? 'bg-green-500 text-white hover:bg-green-600'
                      : 'bg-red-500 text-white hover:bg-red-600'
                  }`}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </MacropadProvider>
  );
}

export default Macropad;
