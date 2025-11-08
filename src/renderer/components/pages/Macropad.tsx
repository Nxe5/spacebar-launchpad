import { useState } from 'react';
import { useAppStore } from '../../store/appStore';
import { MacropadProvider } from '../../contexts/MacropadContext';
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
    { key: 'shift', label: '⇧', width: 2.25 },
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
    { key: 'shift', label: '⇧', width: 2.75 },
  ],
  // Bottom row
  [
    { key: 'ctrl', label: '⌃', width: 1.25 },
    { key: 'alt', label: '⌥', width: 1.25 },
    { key: 'cmd', label: '⌘', width: 1.25 },
    { key: 'space', label: 'Space', width: 5 },
    { key: 'cmd', label: '⌘', width: 1.25 },
    { key: 'alt', label: '⌥', width: 1.25 },
    { key: 'ctrl', label: '⌃', width: 1.25 },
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
  const { selectedDevice } = useAppStore();
  const [components, setComponents] = useState<ComponentsConfig | null>(null);
  const [actions, setActions] = useState<ActionsConfig | null>(null);
  const [originalActions, setOriginalActions] = useState<ActionsConfig | null>(null);
  const [macros, setMacros] = useState<Macro[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);
  const [activeLayer, setActiveLayer] = useState<string>('layer-config');
  const [activeTab, setActiveTab] = useState<ConfigTab>('keyboard');
  const [activeEncoderTab, setActiveEncoderTab] = useState<EncoderTab>('clockwise');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [pendingChanges, setPendingChanges] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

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

  // Key mappings (simplified - full version would have all keys)
  const keyToHID: Record<string, string[]> = {
    a: ['0x00', '0x00', '0x04', '0x00', '0x00', '0x00', '0x00', '0x00'],
    b: ['0x00', '0x00', '0x05', '0x00', '0x00', '0x00', '0x00', '0x00'],
    enter: ['0x00', '0x00', '0x28', '0x00', '0x00', '0x00', '0x00', '0x00'],
    esc: ['0x00', '0x00', '0x29', '0x00', '0x00', '0x00', '0x00', '0x00'],
    space: ['0x00', '0x00', '0x2C', '0x00', '0x00', '0x00', '0x00', '0x00'],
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
      // Check if device is connected
      if (!selectedDevice?.connected || !selectedDevice?.serialPort) {
        // Device not connected - keep mock data, don't show error
        setLoading(false);
        return;
      }

      if (window.electronAPI?.macropad) {
        // Try to load config from device
        try {
          const configResult = await window.electronAPI.macropad.getConfig(
            selectedDevice.id,
            'components'
          );
          if (configResult.success && configResult.data) {
            // Transform device format (snake_case) to component format (camelCase)
            const deviceComponents = configResult.data;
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
              // Keep mock data already set
            }
          } else {
            // Fallback to mock data if config load fails
            console.warn('Failed to load components, using mock data:', configResult.error);
            // Keep mock data already set
          }

          const actionsResult = await window.electronAPI.macropad.getConfig(
            selectedDevice.id,
            'actions'
          );
          if (actionsResult.success && actionsResult.data) {
            try {
              // Transform device format to component format
              const deviceActions = actionsResult.data;
              console.log(
                '[Macropad] Raw actions data from device:',
                JSON.stringify(deviceActions, null, 2)
              );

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
                    transformedActions.actions[layerName] = layer['layer-config'];
                  }
                  // Track the first layer name for fallback
                  if (!firstActiveLayerName) {
                    firstActiveLayerName = layerName;
                  }
                  // Set active layer to the first active layer found
                  if (layer.active && !foundActiveLayer) {
                    setActiveLayer(layerName);
                    foundActiveLayer = true;
                  }
                }
                // If no active layer was found, use the first layer
                if (!foundActiveLayer && firstActiveLayerName) {
                  setActiveLayer(firstActiveLayerName);
                }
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
                console.log(
                  '[Macropad] Transformed actions:',
                  Object.keys(transformedActions.actions)
                );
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
              console.error('[Macropad] Device actions data:', actionsResult.data);
              // Keep initial actions already set - don't overwrite with empty object
            }
          } else {
            // Keep initial actions already set
            console.warn('Failed to load actions, using empty actions:', actionsResult.error);
          }
        } catch (err) {
          console.error('Error loading config, using mock data:', err);
          // Keep mock data already set - don't set error state to avoid blank screen
        }
      }
      // If no Electron API, mock data is already set
    } catch (err) {
      console.error('Unexpected error in loadData:', err);
      // Keep mock data already set - don't set error state to avoid blank screen
      // Only log the error, don't show it to user since we have fallback data
    } finally {
      setLoading(false);
    }
  };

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
    if (!actions || !actions.actions) return null;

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

  // Apply keyboard key
  const applyKeyboardKey = (key: string) => {
    if (!selectedComponent) return;

    // Get HID report for the key (simplified - would need full mapping)
    const hidReport = keyToHID[key] || [
      '0x00',
      '0x00',
      '0x00',
      '0x00',
      '0x00',
      '0x00',
      '0x00',
      '0x00',
    ];

    applyActionToComponent(selectedComponent, {
      type: 'hid',
      buttonPress: hidReport,
    });

    setSelectedKey(null);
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

  // Save configuration
  const saveConfig = async () => {
    if (!actions || pendingChanges.size === 0) return;

    setSaving(true);
    setError(null);

    try {
      if (window.electronAPI?.macropad) {
        // TODO: Implement serial communication
        const result = await window.electronAPI.macropad.updateConfig(
          selectedDevice?.id || '',
          'actions',
          actions
        );
        if (result.success) {
          // Update original actions to match current
          setOriginalActions(JSON.parse(JSON.stringify(actions)));
          setPendingChanges(new Set());
        } else {
          setError(result.error || 'Failed to save configuration');
        }
      } else {
        // Development mode - just clear pending changes
        setOriginalActions(JSON.parse(JSON.stringify(actions)));
        setPendingChanges(new Set());
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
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

  // Show load button if data hasn't been loaded yet
  if (!components && !loading && !error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="text-muted-foreground text-center">
          <p className="mb-2">Click "Load Configuration" to retrieve data from the device.</p>
          <p className="text-sm">This prevents unnecessary serial communication.</p>
        </div>
        <button
          onClick={() => {
            loadData();
            loadMacros();
          }}
          disabled={!selectedDevice?.connected || !selectedDevice?.serialPort}
          className="px-6 py-3 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Load Configuration
        </button>
        {(!selectedDevice?.connected || !selectedDevice?.serialPort) && (
          <p className="text-sm text-muted-foreground">
            Device must be connected to load configuration.
          </p>
        )}
      </div>
    );
  }

  // Don't show loading screen if we have data - show data with loading overlay instead
  // This prevents blank screens during loading
  if (loading && !components) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-muted-foreground">Loading macropad configuration...</div>
      </div>
    );
  }

  // Only show error screen if we don't have any data to display
  // If we have components, show them even if there was an error
  if (error && !components) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-4">
        <div className="text-destructive mb-4">{error}</div>
        <button
          onClick={() => {
            loadData();
            loadMacros();
          }}
          className="px-4 py-2 rounded-md bg-primary text-primary-foreground"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <MacropadProvider
      pendingChangesCount={pendingChanges.size}
      saveConfig={saveConfig}
      saving={saving}
    >
      <div className="flex flex-1 flex-col overflow-auto">
        {components && (
          <div className="flex flex-col gap-6">
            {/* Layer Dropdown - Above Macropad Grid */}
            {actions && actions.actions && Object.keys(actions.actions).length > 0 && (
              <div className="flex justify-center">
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-muted-foreground">Layer:</label>
                  <select
                    value={activeLayer}
                    onChange={e => setActiveLayer(e.target.value)}
                    className="px-3 py-1.5 text-sm rounded-md border border-border bg-background hover:bg-muted focus:outline-none focus:ring-2 focus:ring-primary"
                  >
                    {Object.keys(actions.actions).map(layer => (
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
                  {components.components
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
                          onClick={() => setSelectedComponent(component.id)}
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
                              // Try to convert hex to decimal and look up
                              const keyCodeNum = parseInt(keyCode, 16);
                              if (keyCodeNum >= 4 && keyCodeNum <= 29) {
                                // Letters A-Z (0x04-0x1D)
                                const letter = String.fromCharCode(65 + (keyCodeNum - 4));
                                return <span className="font-mono">{letter}</span>;
                              }
                            }
                            return <span className="font-mono text-xs">HID Key</span>;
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

            {/* Save Config Button - Far Right of Screen */}
            <div className="fixed right-6 bottom-6 z-50">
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
                    onClick={() => setSelectedComponent(null)}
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
                                    setSelectedKey(key.key);
                                    applyKeyboardKey(key.key);
                                  }}
                                  className={`px-2 py-2 text-xs font-medium rounded border transition-all ${
                                    selectedKey === key.key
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
                        Selected: {selectedKey || 'None'} - Click a key to assign it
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
                                  setSelectedKey('numlock');
                                  applyKeyboardKey('numlock');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === 'numlock'
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{ gridColumn: '1', minWidth: '50px', minHeight: '50px' }}
                              >
                                Num
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedKey('/');
                                  applyKeyboardKey('/');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '/'
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{ gridColumn: '2', minWidth: '50px', minHeight: '50px' }}
                              >
                                /
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedKey('*');
                                  applyKeyboardKey('*');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '*'
                                    ? 'border-primary bg-primary text-primary-foreground shadow-md scale-105'
                                    : 'border-border hover:border-primary/50 bg-background'
                                }`}
                                style={{ gridColumn: '3', minWidth: '50px', minHeight: '50px' }}
                              >
                                *
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedKey('-');
                                  applyKeyboardKey('-');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '-'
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
                                  setSelectedKey('7');
                                  applyKeyboardKey('7');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '7'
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
                                  setSelectedKey('8');
                                  applyKeyboardKey('8');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '8'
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
                                  setSelectedKey('9');
                                  applyKeyboardKey('9');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '9'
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
                                  setSelectedKey('+');
                                  applyKeyboardKey('+');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '+'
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
                                  setSelectedKey('4');
                                  applyKeyboardKey('4');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '4'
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
                                  setSelectedKey('5');
                                  applyKeyboardKey('5');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '5'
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
                                  setSelectedKey('6');
                                  applyKeyboardKey('6');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '6'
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
                                  setSelectedKey('1');
                                  applyKeyboardKey('1');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '1'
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
                                  setSelectedKey('2');
                                  applyKeyboardKey('2');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '2'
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
                                  setSelectedKey('3');
                                  applyKeyboardKey('3');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '3'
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
                                  setSelectedKey('enter');
                                  applyKeyboardKey('enter');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === 'enter'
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
                                  setSelectedKey('0');
                                  applyKeyboardKey('0');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '0'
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
                                  setSelectedKey('.');
                                  applyKeyboardKey('.');
                                }}
                                className={`px-3 py-3 text-sm font-medium rounded border transition-all ${
                                  selectedKey === '.'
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
                                          setSelectedKey(key.key);
                                          applyKeyboardKey(key.key);
                                        }
                                      }}
                                      className={`px-2 py-2 text-xs font-medium rounded border transition-all ${
                                        selectedKey === key.key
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
    </MacropadProvider>
  );
}

export default Macropad;
