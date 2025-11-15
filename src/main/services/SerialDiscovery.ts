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
  private static readonly IDENTIFY_TIMEOUT = 1000; // Reduced from 2000ms to 1000ms for faster scanning
  private static readonly COMMAND_TIMEOUT = 5000;
  private static readonly PING_TIMEOUT = 1000; // Reduced from 2000ms to 1000ms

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

  // Store active abort controller for cancellation
  private static activeAbortController: AbortController | null = null;

  /**
   * Cancel ongoing device discovery
   */
  static cancelDiscovery(): void {
    if (this.activeAbortController) {
      console.log('[SerialDiscovery] Cancelling device discovery...');
      this.activeAbortController.abort();
      this.activeAbortController = null;
    }
  }

  /**
   * Scan all serial ports for compatible devices using conventional USB identification
   * Method: VID/PID matching + Serial Number for persistent identification
   * Only uses IDENTIFY command for verification, not primary discovery
   * @param signal Optional AbortSignal to cancel the operation
   */
  static async scanForDevices(signal?: AbortSignal): Promise<MacropadDevice[]> {
    const devices: MacropadDevice[] = [];

    // Create or use provided abort controller
    const abortController = signal ? { signal } : new AbortController();
    if (!signal) {
      this.activeAbortController = abortController as AbortController;
    }

    try {
      const ports = await SerialPort.list();
      console.log(`[SerialDiscovery] Found ${ports.length} serial ports`);

      // Check if cancelled
      if (abortController.signal.aborted) {
        console.log('[SerialDiscovery] Discovery cancelled before port scan');
        return devices;
      }

      // Step 1: Quick identification using VID/PID (conventional USB method)
      // This is much faster than trying IDENTIFY on every port
      const identifiedDevices: MacropadDevice[] = [];
      const portsToVerify: Array<{ portInfo: any; connectionType: SerialConnectionType }> = [];

      for (const portInfo of ports) {
        // Check if cancelled during loop
        if (abortController.signal.aborted) {
          console.log('[SerialDiscovery] Discovery cancelled during port identification');
          break;
        }

        const connectionType = this.detectConnectionType(portInfo);
        
        // For ESP32-S3 USB CDC devices, create device immediately from port info
        // This is the conventional method - VID/PID matching
        if (connectionType === 'usb-cdc') {
          const device = this.createDeviceFromPortInfo(portInfo.path, connectionType, portInfo);
          if (device) {
            identifiedDevices.push(device);
            // Add to verification queue (optional, can be done in background)
            portsToVerify.push({ portInfo, connectionType });
          }
        } else if (connectionType === 'bridge-chip') {
          // Bridge chips need IDENTIFY to confirm they're our devices
          portsToVerify.push({ portInfo, connectionType });
        }
      }

      // Check if cancelled before verification
      if (abortController.signal.aborted) {
        console.log('[SerialDiscovery] Discovery cancelled, returning quick-identified devices');
        return identifiedDevices;
      }

      console.log(`[SerialDiscovery] Quick-identified ${identifiedDevices.length} devices via VID/PID`);
      console.log(`[SerialDiscovery] ${portsToVerify.length} ports need IDENTIFY verification`);

      // Step 2: Verify devices with IDENTIFY (optional, can be done in background)
      // Only verify a few ports at a time to avoid overwhelming the system
      const verificationPromises = portsToVerify.slice(0, 3).map(async ({ portInfo, connectionType }) => {
        // Check if cancelled before each verification
        if (abortController.signal.aborted) {
          return null;
        }

        try {
          const device = await this.identifyDevice(portInfo.path, connectionType, portInfo);
          if (device && !abortController.signal.aborted) {
            console.log(`[SerialDiscovery] ✅ Verified device ${device.id} on ${portInfo.path}`);
            return device;
          }
        } catch (error) {
          if (error instanceof Error && error.name === 'AbortError') {
            console.log(`[SerialDiscovery] Verification cancelled for ${portInfo.path}`);
          } else {
            console.log(`[SerialDiscovery] Verification failed for ${portInfo.path}:`, error);
          }
        }
        return null;
      });

      const verifiedDevices = (await Promise.allSettled(verificationPromises))
        .filter((result): result is PromiseFulfilledResult<MacropadDevice> => 
          result.status === 'fulfilled' && result.value !== null && !abortController.signal.aborted
        )
        .map(result => result.value);

      // Combine quick-identified and verified devices
      // Use a Map to deduplicate by port path
      const deviceMap = new Map<string, MacropadDevice>();
      
      // Add verified devices first (they have more accurate info)
      verifiedDevices.forEach(device => {
        if (device.serialPort) {
          deviceMap.set(device.serialPort, device);
        }
      });
      
      // Add quick-identified devices (only if not already verified)
      identifiedDevices.forEach(device => {
        if (device.serialPort && !deviceMap.has(device.serialPort)) {
          deviceMap.set(device.serialPort, device);
        }
      });

      devices.push(...Array.from(deviceMap.values()));

      console.log(
        `[SerialDiscovery] Found ${devices.length} compatible devices (${identifiedDevices.length} quick-identified, ${verifiedDevices.length} verified)`
      );
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        console.log('[SerialDiscovery] Discovery cancelled');
      } else {
        console.error('[SerialDiscovery] Error scanning serial ports:', error);
      }
    } finally {
      // Clear abort controller if we created it
      if (!signal && this.activeAbortController === abortController) {
        this.activeAbortController = null;
      }
    }

    return devices;
  }

  /**
   * Create a device from port info using conventional USB identification (VID/PID + Serial)
   * This is faster than IDENTIFY and is the standard method for USB device identification
   */
  private static createDeviceFromPortInfo(
    portPath: string,
    connectionType: SerialConnectionType,
    portInfo: any
  ): MacropadDevice | null {
    try {
      // Extract VID/PID
      let vid = '';
      let pid = '';
      let serialNumber = portInfo.serialNumber || '';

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

      // Create a unique device ID using VID/PID/Serial (conventional method)
      // Format: vid-pid-serial or vid-pid-port if no serial
      const deviceId = serialNumber
        ? `${vid}-${pid}-${serialNumber}`.toLowerCase().replace(/[^a-z0-9-]/g, '-')
        : `esp32-${portPath.replace(/[\/\\]/g, '-')}`;

      // Try to infer device type from VID/PID
      let deviceName = 'ESP32-S3 Device';
      let deviceType = 'macropad';
      
      if (vid === this.ESP32_S3_VID) {
        deviceName = 'Espressif ESP32-S3';
      } else if (vid === this.ADAFRUIT_VID) {
        deviceName = 'Adafruit ESP32-S3';
      }

      const device: MacropadDevice = {
        id: deviceId,
        name: portInfo.manufacturer ? `${portInfo.manufacturer} ${deviceName}` : deviceName,
        serialPort: portPath,
        version: 'unknown', // Will be updated by IDENTIFY if available
        status: 'connected',
        lastSeen: Date.now(),
        capabilities: {
          buttons: 18,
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
          name: deviceName,
          version: 'unknown',
          author: portInfo.manufacturer || 'Unknown',
          description: `ESP32-S3 device on ${portPath}`,
          moduleSize: '1x1',
          gridSize: { rows: 5, columns: 5 },
          defaults: { layer: 'layer-1', brightness: 80 },
          settings: { debounceTime: 50, pollingRate: 1000 },
          supportedComponentTypes: [],
        },
      };

      console.log(`[SerialDiscovery] Created device from port info: ${deviceId} (VID: ${vid}, PID: ${pid}, Serial: ${serialNumber || 'none'})`);
      return device;
    } catch (error) {
      console.error(`[SerialDiscovery] Error creating device from port info:`, error);
      return null;
    }
  }

  /**
   * Create a fallback device from port info when IDENTIFY command is not available
   * @deprecated Use createDeviceFromPortInfo instead (more conventional)
   */
  static createFallbackDevice(
    portPath: string,
    connectionType: SerialConnectionType,
    portInfo: any
  ): MacropadDevice | null {
    // Use the new conventional method
    return this.createDeviceFromPortInfo(portPath, connectionType, portInfo);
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
                    // This is the most accurate device ID (from firmware config)
                    const deviceId = info.id
                      ? info.id.toLowerCase()
                    : info.model
                      ? info.model.toLowerCase()
                      : `serial-${portPath.replace(/[\/\\]/g, '-')}`;

                    console.log(
                      `[SerialDiscovery] Device identified via IDENTIFY: id="${info.id || 'none'}", model="${info.model || 'none'}", using deviceId="${deviceId}"`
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
      }, this.PING_TIMEOUT);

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
