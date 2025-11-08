/**
 * TypeScript definitions for ESP32 macropad devices and configurations
 * Based on the existing ESP32 firmware API and Svelte frontend
 */

// Device Discovery and Connection
export interface MacropadDevice {
  id: string;
  name: string;
  ip?: string; // Optional for WiFi devices
  port?: number; // Optional for WiFi devices
  serialPort?: string; // Serial port path for serial devices
  version: string;
  status: 'connected' | 'disconnected' | 'error' | 'connecting';
  lastSeen: number;
  capabilities: DeviceCapabilities;
  info?: DeviceInfo;
}

export interface DeviceCapabilities {
  buttons: number;
  encoders: number;
  leds: boolean;
  display: boolean;
  layers: number;
  wifi: boolean;
  ota: boolean;
  serial?: boolean; // Serial communication support
  usbCdc?: boolean; // Native USB CDC (ESP32-S3) vs bridge chip
}

export interface DeviceInfo {
  name: string;
  version: string;
  author: string;
  description: string;
  moduleSize: string;
  gridSize: {
    rows: number;
    columns: number;
  };
  defaults: {
    layer: string;
    brightness: number;
  };
  settings: {
    debounceTime: number;
    pollingRate: number;
  };
  supportedComponentTypes: string[];
}

// System Status and Monitoring
export interface SystemStatus {
  status: 'ok' | 'error' | 'warning';
  version: string;
  uptime: number;
  memory: {
    free: number;
    total: number;
  };
  wifi: {
    connected: boolean;
    ssid?: string;
    rssi?: number;
    ip?: string;
  };
  storage: {
    used: number;
    total: number;
  };
}

// Macro System
export interface Macro {
  id: string;
  name: string;
  description: string;
  commands: MacroCommand[];
  layer?: string;
  createdAt?: number;
  updatedAt?: number;
}

export interface MacroCommand {
  type: 'key_press' | 'key_release' | 'delay' | 'type_text' | 'layer_switch' | 'media_key';
  data: KeyPressData | DelayData | TypeTextData | LayerSwitchData | MediaKeyData;
}

export interface KeyPressData {
  report: string[]; // HID report bytes
  modifiers?: string[];
  keyCode?: string;
}

export interface DelayData {
  ms: number;
}

export interface TypeTextData {
  text: string;
  delay?: number; // Delay between characters
}

export interface LayerSwitchData {
  layer: string;
  temporary?: boolean;
}

export interface MediaKeyData {
  key: 'play_pause' | 'volume_up' | 'volume_down' | 'mute' | 'next_track' | 'prev_track';
}

// Configuration System
export interface DeviceConfiguration {
  info: InfoConfig;
  components: ComponentsConfig;
  actions: ActionsConfig;
  leds: LedsConfig;
  reports: ReportsConfig;
  display?: DisplayConfig;
}

export interface InfoConfig {
  name: string;
  version: string;
  author: string;
  description: string;
  moduleSize: string;
  gridSize: {
    rows: number;
    columns: number;
  };
  defaults: {
    layer: string;
    brightness: number;
  };
  settings: {
    debounceTime: number;
    pollingRate: number;
  };
  supportedComponentTypes: string[];
}

export interface ComponentsConfig {
  components: Component[];
}

export interface Component {
  id: string;
  type: 'button' | 'encoder' | 'slider' | 'display';
  size: {
    rows: number;
    columns: number;
  };
  startLocation: {
    row: number;
    column: number;
  };
  withButton?: boolean; // For encoders
  label?: string;
}

export interface ActionsConfig {
  actions: Record<string, LayerActions>; // Key is layer name
}

export interface LayerActions {
  [componentId: string]: ComponentAction;
}

export interface ComponentAction {
  type: 'hid' | 'encoder' | 'macro' | 'layer_switch' | 'none';
  buttonPress?: string[]; // HID report for button press
  buttonRelease?: string[]; // HID report for button release
  clockwise?: string[]; // For encoders
  counterclockwise?: string[]; // For encoders
  macro?: string; // Macro ID
  layer?: string; // Layer to switch to
}

export interface LedsConfig {
  leds: {
    config: LedConfiguration[];
  };
}

export interface LedConfiguration {
  id: string;
  position: {
    row: number;
    column: number;
  };
  layers: Record<string, LayerLedConfig>;
}

export interface LayerLedConfig {
  normal: {
    r: number;
    g: number;
    b: number;
  };
  pressed: {
    r: number;
    g: number;
    b: number;
  };
  animation?: {
    type: 'solid' | 'breathing' | 'wave' | 'reactive';
    speed: number;
    brightness: number;
  };
}

export interface ReportsConfig {
  reports: {
    keyboard: Record<string, string[]>; // Key name -> HID report
    consumer: Record<string, string[]>; // Media key name -> HID report
    mouse?: Record<string, string[]>; // Mouse action -> HID report
  };
}

export interface DisplayConfig {
  brightness: number;
  timeout: number;
  screens: DisplayScreen[];
  defaultScreen: string;
}

export interface DisplayScreen {
  id: string;
  name: string;
  content: string;
  type: 'text' | 'image' | 'status';
}

// Lighting System
export interface LightingConfig {
  layers: Record<string, LayerLighting>;
  animations: AnimationConfig[];
  brightness: number;
  enabled: boolean;
}

export interface LayerLighting {
  name: string;
  active: boolean;
  leds: Record<string, LedColor>;
}

export interface LedColor {
  normal: RGBColor;
  pressed: RGBColor;
}

export interface RGBColor {
  r: number;
  g: number;
  b: number;
}

export interface AnimationConfig {
  id: string;
  name: string;
  type: 'solid' | 'breathing' | 'wave' | 'reactive' | 'rainbow';
  speed: number;
  brightness: number;
  colors?: RGBColor[];
  enabled: boolean;
}

// Key Binding System
export interface KeymapConfig {
  layers: Record<string, KeymapLayer>;
  defaultLayer: string;
  layerSwitchKey?: string;
}

export interface KeymapLayer {
  name: string;
  keys: Record<string, KeyAction>;
  encoders?: Record<string, EncoderAction>;
}

export interface KeyAction {
  type: 'key' | 'macro' | 'layer' | 'media' | 'none';
  key?: string;
  modifiers?: KeyModifier[];
  macro?: string;
  layer?: string;
  mediaKey?: string;
  label?: string;
}

export interface EncoderAction {
  clockwise: KeyAction;
  counterclockwise: KeyAction;
  press?: KeyAction;
}

export type KeyModifier = 'ctrl' | 'alt' | 'shift' | 'gui' | 'cmd';

// Real-time Events
export interface DeviceEvent {
  type: 'button' | 'encoder' | 'layer' | 'status';
  deviceId: string;
  timestamp: number;
  data: ButtonEvent | EncoderEvent | LayerEvent | StatusEvent;
}

export interface ButtonEvent {
  id: string;
  state: 'pressed' | 'released';
  layer: string;
}

export interface EncoderEvent {
  id: string;
  direction: 'clockwise' | 'counterclockwise';
  steps: number;
  pressed?: boolean;
  layer: string;
}

export interface LayerEvent {
  previousLayer: string;
  currentLayer: string;
  temporary: boolean;
}

export interface StatusEvent {
  type: 'error' | 'warning' | 'info';
  message: string;
  code?: string;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: number;
}

export interface MacroListResponse {
  macros: Array<{
    id: string;
    name: string;
    description: string;
  }>;
}

// WiFi and Network
export interface WiFiNetwork {
  ssid: string;
  rssi: number;
  encryption: string;
  connected: boolean;
}

export interface WiFiConfig {
  mode: 'ap' | 'station' | 'both';
  ap?: {
    ssid: string;
    password: string;
    ip: string;
    gateway: string;
    subnet: string;
  };
  station?: {
    ssid: string;
    password: string;
    dhcp: boolean;
    ip?: string;
    gateway?: string;
    dns?: string;
  };
}

// Firmware Update
export interface FirmwareInfo {
  currentVersion: string;
  latestVersion?: string;
  updateAvailable: boolean;
  changelog?: string;
  downloadUrl?: string;
  size?: number;
}

export interface UpdateProgress {
  stage: 'downloading' | 'verifying' | 'flashing' | 'rebooting';
  progress: number; // 0-100
  message: string;
  error?: string;
}

// Device Discovery
export interface DeviceDiscoveryResult {
  devices: MacropadDevice[];
  scanning: boolean;
  lastScanTime?: number;
  error?: string;
}

// Connection Management
export interface ConnectionOptions {
  timeout: number;
  retries: number;
  keepAlive: boolean;
  autoReconnect: boolean;
}

export interface ConnectionState {
  device: MacropadDevice | null;
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  error?: string;
  lastActivity?: number;
}

// Backup and Restore
export interface DeviceBackup {
  deviceInfo: DeviceInfo;
  configuration: DeviceConfiguration;
  macros: Macro[];
  timestamp: number;
  version: string;
}

// Error Types
export class MacropadError extends Error {
  constructor(
    message: string,
    public code: string,
    public deviceId?: string,
    public details?: any
  ) {
    super(message);
    this.name = 'MacropadError';
  }
}

export class ConnectionError extends MacropadError {
  constructor(message: string, deviceId?: string, details?: any) {
    super(message, 'CONNECTION_ERROR', deviceId, details);
    this.name = 'ConnectionError';
  }
}

export class ConfigurationError extends MacropadError {
  constructor(message: string, deviceId?: string, details?: any) {
    super(message, 'CONFIGURATION_ERROR', deviceId, details);
    this.name = 'ConfigurationError';
  }
}
