/**
 * Serial Discovery Service for finding ESP32 macropad devices via USB Serial
 */

import { SerialPort } from 'serialport';
import type { MacropadDevice } from '../../shared/types/macropad';

export interface SerialDeviceInfo {
  name: string;
  manufacturer: string;
  model: string;
  version: string;
  build?: string;
  id?: string; // Device ID from info.json (e.g., "mp-01")
  vid?: string;
  pid?: string;
  serial?: string;
}

export type SerialConnectionType = 'usb-cdc' | 'bridge-chip' | 'unknown';

export interface SerialPortInfo {
  path: string;
  manufacturer?: string;
  vendorId?: string;
  productId?: string;
  serialNumber?: string;
  connectionType: SerialConnectionType;
}

export class SerialDiscovery {
  private static readonly BAUD_RATE = 115200;
  private static readonly IDENTIFY_TIMEOUT = 2000;
  private static readonly COMMAND_TIMEOUT = 5000;

  // ESP32-S3 USB CDC VID/PID patterns
  private static readonly ESP32_S3_VID = '303A'; // Standard Espressif VID
  private static readonly ESP32_S3_PID_PATTERN = /^00[0-9A-F]{2}$/i; // ESP32-S3 USB CDC PIDs typically start with 00

  // Adafruit ESP32-S3 boards (QT Py, Feather, etc.)
  private static readonly ADAFRUIT_VID = '239A';
  private static readonly ADAFRUIT_ESP32_S3_PIDS = ['8143', '8144', '8145', '8146']; // Common Adafruit ESP32-S3 PIDs

  // Bridge chip VIDs
  private static readonly CH9102F_VID = '1A86';
  private static readonly CP2102N_VID = '10C4';

  /**
   * Detect connection type from port info
   */
  private static detectConnectionType(portInfo: any): SerialConnectionType {
    // Extract VID/PID - they might be in different formats (hex string, number, etc.)
    let vid = '';
    let pid = '';

    if (portInfo.vendorId) {
      vid =
        typeof portInfo.vendorId === 'string'
          ? portInfo.vendorId.toUpperCase().replace(/^0X/, '')
          : portInfo.vendorId.toString(16).toUpperCase().padStart(4, '0');
    }

    if (portInfo.productId) {
      pid =
        typeof portInfo.productId === 'string'
          ? portInfo.productId.toUpperCase().replace(/^0X/, '')
          : portInfo.productId.toString(16).toUpperCase().padStart(4, '0');
    }

    const manufacturer = (portInfo.manufacturer || '').toLowerCase();
    const pnpId = (portInfo.pnpId || '').toLowerCase();

    // Check for ESP32-S3 native USB CDC
    // Standard Espressif ESP32-S3: VID 303A and PID starting with 00
    if (vid === this.ESP32_S3_VID && pid && this.ESP32_S3_PID_PATTERN.test(pid)) {
      return 'usb-cdc';
    }

    // Adafruit ESP32-S3 boards (QT Py, Feather, etc.): VID 239A
    if (vid === this.ADAFRUIT_VID && pid && this.ADAFRUIT_ESP32_S3_PIDS.includes(pid)) {
      return 'usb-cdc';
    }

    // Also check pnpId for ESP32-S3 (format: USB\\VID_303A&PID_00XX or USB\\VID_239A&PID_XXXX)
    if (
      (pnpId.includes('vid_303a') && pnpId.includes('pid_00')) ||
      (pnpId.includes('vid_239a') &&
        (pnpId.includes('pid_8143') ||
          pnpId.includes('pid_8144') ||
          pnpId.includes('pid_8145') ||
          pnpId.includes('pid_8146')))
    ) {
      return 'usb-cdc';
    }

    // Check manufacturer name for Adafruit ESP32-S3 boards
    if (
      manufacturer.includes('adafruit') &&
      (pnpId.includes('esp32') || portInfo.productName?.toLowerCase().includes('esp32'))
    ) {
      return 'usb-cdc';
    }

    // Check for bridge chips
    if (
      vid === this.CH9102F_VID ||
      manufacturer.includes('wch') ||
      manufacturer.includes('ch910') ||
      pnpId.includes('vid_1a86')
    ) {
      return 'bridge-chip';
    }

    if (
      vid === this.CP2102N_VID ||
      manufacturer.includes('silicon') ||
      manufacturer.includes('cp210') ||
      pnpId.includes('vid_10c4')
    ) {
      return 'bridge-chip';
    }

    // Default to unknown - will still work but without special handling
    // USB CDC devices will work with standard serial communication
    return 'unknown';
  }

  /**
   * Scan all serial ports for compatible devices with health verification
   * Enhanced: Verifies device responsiveness with PING after IDENTIFY
   */
  static async scanForDevices(): Promise<MacropadDevice[]> {
    const devices: MacropadDevice[] = [];

    try {
      const ports = await SerialPort.list();
      console.log(`[SerialDiscovery] Found ${ports.length} serial ports`);

      // Scan ports in parallel for faster discovery (with individual timeouts)
      const devicePromises = ports.map(async (portInfo) => {
        try {
          const connectionType = this.detectConnectionType(portInfo);
          console.log(
            `[SerialDiscovery] Scanning port: ${portInfo.path}, type: ${connectionType}, VID: ${portInfo.vendorId}, PID: ${portInfo.productId}`
          );

          // Step 1: Try to identify device
          let device: MacropadDevice | null = null;
          
          if (connectionType === 'usb-cdc') {
            device = await this.identifyDevice(portInfo.path, connectionType, portInfo);
            if (!device) {
              // Fallback: Create device from port info if IDENTIFY fails
              console.log(
                `[SerialDiscovery] IDENTIFY failed for ${portInfo.path}, creating fallback device`
              );
              device = this.createFallbackDevice(portInfo.path, connectionType, portInfo);
            }
          } else {
            // For bridge chips, require IDENTIFY response
            device = await this.identifyDevice(portInfo.path, connectionType, portInfo);
          }

          if (!device) {
            return null;
          }

          // Step 2: Verify device is responsive with PING
          const isAlive = await this.pingDevice(portInfo.path);
          if (!isAlive) {
            console.warn(
              `[SerialDiscovery] Device ${device.id} identified but not responding to PING - marking as unresponsive`
            );
            // Still return device but mark as unresponsive
            return { ...device, status: 'unresponsive' as const };
          }

          // Step 3: Device is identified and responsive
          console.log(
            `[SerialDiscovery] ✅ Device ${device.id} identified and verified on ${portInfo.path}`
          );
          return { ...device, status: 'connected' as const, lastSeen: Date.now() };
        } catch (error) {
          // Continue scanning other ports
          console.log(`[SerialDiscovery] Failed to identify port ${portInfo.path}:`, error);
          return null;
        }
      });

      // Wait for all port scans to complete (with timeout per port)
      const results = await Promise.allSettled(devicePromises);
      
      // Filter out failed scans and null results
      for (const result of results) {
        if (result.status === 'fulfilled' && result.value) {
          devices.push(result.value);
        }
      }

      console.log(
        `[SerialDiscovery] Found ${devices.length} compatible devices (${devices.filter(d => d.status === 'connected').length} connected, ${devices.filter(d => d.status === 'unresponsive').length} unresponsive)`
      );
    } catch (error) {
      console.error('[SerialDiscovery] Error scanning serial ports:', error);
    }

    return devices;
  }

  /**
   * Create a fallback device from port info when IDENTIFY command is not available
   */
  static createFallbackDevice(
    portPath: string,
    connectionType: SerialConnectionType,
    portInfo: any
  ): MacropadDevice | null {
    try {
      // Extract VID/PID
      let vid = '';
      let pid = '';

      if (portInfo.vendorId) {
        vid =
          typeof portInfo.vendorId === 'string'
            ? portInfo.vendorId.toUpperCase().replace(/^0X/, '')
            : portInfo.vendorId.toString(16).toUpperCase().padStart(4, '0');
      }

      if (portInfo.productId) {
        pid =
          typeof portInfo.productId === 'string'
            ? portInfo.productId.toUpperCase().replace(/^0X/, '')
            : portInfo.productId.toString(16).toUpperCase().padStart(4, '0');
      }

      // Only create fallback for ESP32-S3 USB CDC devices
      const isEsp32S3 =
        connectionType === 'usb-cdc' ||
        (vid === this.ESP32_S3_VID && pid && this.ESP32_S3_PID_PATTERN.test(pid)) ||
        (vid === this.ADAFRUIT_VID && pid && this.ADAFRUIT_ESP32_S3_PIDS.includes(pid));

      if (isEsp32S3) {
        const device: MacropadDevice = {
          id: `serial-${portPath.replace(/[\/\\]/g, '-')}`,
          name: portInfo.manufacturer ? `${portInfo.manufacturer} Device` : 'ESP32-S3 Device',
          serialPort: portPath,
          version: 'unknown',
          status: 'connected',
          lastSeen: Date.now(),
          capabilities: {
            buttons: 18, // Default, will be updated from config
            encoders: 1,
            leds: true,
            display: true,
            layers: 4,
            wifi: false,
            ota: false,
            serial: true,
            usbCdc: true,
          },
          info: {
            name: portInfo.manufacturer ? `${portInfo.manufacturer} Device` : 'ESP32-S3 Device',
            version: 'unknown',
            author: 'Unknown',
            description: 'ESP32-S3 USB CDC Device',
            moduleSize: '1x1',
            gridSize: { rows: 5, columns: 5 },
            defaults: { layer: 'layer-1', brightness: 80 },
            settings: { debounceTime: 50, pollingRate: 1000 },
            supportedComponentTypes: [],
          },
        };

        console.log(`[SerialDiscovery] Created fallback device: ${device.name} on ${portPath}`);
        return device;
      }
    } catch (error) {
      console.error(`[SerialDiscovery] Error creating fallback device:`, error);
    }

    return null;
  }

  /**
   * Identify a device on a specific serial port
   */
  static async identifyDevice(
    portPath: string,
    connectionType: SerialConnectionType = 'unknown',
    portInfo?: any
  ): Promise<MacropadDevice | null> {
    return new Promise(resolve => {
      let port: SerialPort | null = null;
      let timeout: NodeJS.Timeout;
      let responseBuffer = '';

      const cleanup = () => {
        if (timeout) clearTimeout(timeout);
        if (port && port.isOpen) {
          port.close();
        }
      };

      timeout = setTimeout(() => {
        console.log(
          `[SerialDiscovery] IDENTIFY timeout for ${portPath} after ${this.IDENTIFY_TIMEOUT}ms`
        );
        cleanup();
        resolve(null);
      }, this.IDENTIFY_TIMEOUT);

      try {
        port = new SerialPort({
          path: portPath,
          baudRate: this.BAUD_RATE,
          autoOpen: false,
        });

        port.on('open', () => {
          console.log(`[SerialDiscovery] Port ${portPath} opened, sending identify command (JSON protocol)`);
          // Send JSON identify command
          const request = JSON.stringify({ id: 1, command: 'identify' }) + '\n';
          port!.write(request);
        });

        port.on('data', (data: Buffer) => {
          const dataStr = data.toString();
          console.log(`[SerialDiscovery] Received data from ${portPath}:`, dataStr);
          responseBuffer += dataStr;

          // Check for complete response (ends with newline)
          if (responseBuffer.includes('\n')) {
            const lines = responseBuffer.split('\n');
            responseBuffer = lines.pop() || ''; // Keep incomplete line

            for (const line of lines) {
              const trimmed = line.trim();
              console.log(`[SerialDiscovery] Processing line from ${portPath}:`, trimmed);
              
              // Try to parse as JSON (new protocol)
              if (trimmed.startsWith('{')) {
                try {
                  const response = JSON.parse(trimmed);
                  if (response.status === 'ok' && (response.name || response.device_id)) {
                    // Convert JSON response to SerialDeviceInfo format
                    const info: SerialDeviceInfo = {
                      name: response.name || 'Unknown',
                      manufacturer: response.manufacturer || 'Unknown',
                      model: response.model || 'Unknown',
                      version: response.version || '1.0.0',
                      id: response.device_id,
                    };

                    cleanup();

                    // Prefer 'id' field from identify response (from info.json), fallback to model
                    // The firmware's info.json contains id: "mp-01", which is what we want
                    const deviceId = info.id
                      ? info.id.toLowerCase()
                    : info.model
                      ? info.model.toLowerCase()
                      : `serial-${portPath.replace(/[\/\\]/g, '-')}`;

                    console.log(
                      `[SerialDiscovery] Device identified: id="${info.id || 'none'}", model="${info.model || 'none'}", using deviceId="${deviceId}"`
                    );

                    const device: MacropadDevice = {
                      id: deviceId,
                      name: info.name || 'Unknown Device',
                      serialPort: portPath,
                      version: info.version || 'unknown',
                      status: 'connected',
                      lastSeen: Date.now(),
                      capabilities: {
                        buttons: 18, // Default, will be updated from config
                        encoders: 1,
                        leds: true,
                        display: true,
                        layers: 4,
                        wifi: false,
                        ota: false,
                        serial: true,
                        usbCdc: connectionType === 'usb-cdc',
                      },
                      info: {
                        name: info.name || 'Unknown Device',
                        version: info.version || 'unknown',
                        author: info.manufacturer || 'Unknown',
                        description: `${info.model || 'Device'} via ${connectionType}`,
                        moduleSize: '1x1',
                        gridSize: { rows: 5, columns: 5 },
                        defaults: { layer: 'layer-1', brightness: 80 },
                        settings: { debounceTime: 50, pollingRate: 1000 },
                        supportedComponentTypes: [],
                      },
                    };

                    resolve(device);
                    return;
                  }
                } catch (error) {
                  // Not valid JSON or not an identify response, continue to legacy protocol
                }
              }
              
              // Legacy text protocol fallback
              if (trimmed.startsWith('OK:')) {
                try {
                  const jsonStr = trimmed.substring(3);
                  const info: SerialDeviceInfo = JSON.parse(jsonStr);

                  cleanup();

                  // Prefer 'id' field from IDENTIFY response (from info.json), fallback to model
                  // The firmware's info.json contains id: "mp-01", which is what we want
                  const deviceId = info.id
                    ? info.id.toLowerCase()
                    : info.model
                      ? info.model.toLowerCase()
                      : `serial-${portPath.replace(/[\/\\]/g, '-')}`;

                  console.log(
                    `[SerialDiscovery] Device identified (legacy protocol): id="${info.id || 'none'}", model="${info.model || 'none'}", using deviceId="${deviceId}"`
                  );

                  const device: MacropadDevice = {
                    id: deviceId,
                    name: info.name || 'Unknown Device',
                    serialPort: portPath,
                    version: info.version || 'unknown',
                    status: 'connected',
                    lastSeen: Date.now(),
                    capabilities: {
                      buttons: 18, // Default, will be updated from config
                      encoders: 1,
                      leds: true,
                      display: true,
                      layers: 4,
                      wifi: false,
                      ota: false,
                      serial: true,
                      usbCdc: connectionType === 'usb-cdc',
                    },
                    info: {
                      name: info.name || 'Unknown Device',
                      version: info.version || 'unknown',
                      author: info.manufacturer || 'Unknown',
                      description: `${info.model || 'Device'} via ${connectionType}`,
                      moduleSize: '1x1',
                      gridSize: { rows: 5, columns: 5 },
                      defaults: { layer: 'layer-1', brightness: 80 },
                      settings: { debounceTime: 50, pollingRate: 1000 },
                      supportedComponentTypes: [],
                    },
                  };

                  resolve(device);
                  return;
                } catch (error) {
                  console.error('Error parsing device info (legacy):', error);
                }
              } else if (trimmed.startsWith('ERROR:')) {
                cleanup();
                resolve(null);
                return;
              }
            }
          }
        });

        port.on('error', error => {
          console.error(`Serial port error on ${portPath}:`, error);
          cleanup();
          resolve(null);
        });

        port.open();
      } catch (error) {
        cleanup();
        resolve(null);
      }
    });
  }

  /**
   * Test if a device is still connected and responsive
   */
  static async pingDevice(portPath: string): Promise<boolean> {
    return new Promise(resolve => {
      let port: SerialPort | null = null;
      let timeout: NodeJS.Timeout;

      const cleanup = () => {
        if (timeout) clearTimeout(timeout);
        if (port && port.isOpen) {
          port.close();
        }
      };

      timeout = setTimeout(() => {
        cleanup();
        resolve(false);
      }, 2000);

      try {
        port = new SerialPort({
          path: portPath,
          baudRate: this.BAUD_RATE,
          autoOpen: false,
        });

        port.on('open', () => {
          port!.write('PING\n');
        });

        port.on('data', (data: Buffer) => {
          const response = data.toString().trim();
          if (response === 'OK:PONG' || response.includes('OK:PONG')) {
            cleanup();
            resolve(true);
          }
        });

        port.on('error', () => {
          cleanup();
          resolve(false);
        });

        port.open();
      } catch {
        cleanup();
        resolve(false);
      }
    });
  }

  /**
   * Check if a device is physically present on a port (without IDENTIFY)
   */
  static async isDevicePresent(portPath: string): Promise<boolean> {
    return new Promise(resolve => {
      let port: SerialPort | null = null;
      let timeout: NodeJS.Timeout;

      const cleanup = () => {
        if (timeout) clearTimeout(timeout);
        if (port && port.isOpen) {
          port.close();
        }
      };

      timeout = setTimeout(() => {
        cleanup();
        resolve(false);
      }, 1000);

      try {
        port = new SerialPort({
          path: portPath,
          baudRate: this.BAUD_RATE,
          autoOpen: false,
        });

        port.on('open', () => {
          // If port opens successfully, device is present
          cleanup();
          resolve(true);
        });

        port.on('error', () => {
          cleanup();
          resolve(false);
        });

        port.open();
      } catch {
        cleanup();
        resolve(false);
      }
    });
  }
}
