/**
 * Serial Communication Service for ESP32 Macropad
 * Handles all serial communication with the device
 */

import { SerialPort } from 'serialport';
import { EventEmitter } from 'events';
import type { ApiResponse } from '../../shared/types/macropad';

export interface SerialResponse {
  status: 'OK' | 'ERROR' | 'READY' | 'PROGRESS' | 'DONE';
  data?: string;
  error?: string;
  progress?: number;
}

export class SerialCommunication extends EventEmitter {
  private port: SerialPort | null = null;
  private portPath: string;
  private baudRate: number = 115200;
  private readonly COMMAND_TIMEOUT = 5000;
  private responseBuffer = '';
  private pendingResolve: ((response: SerialResponse) => void) | null = null;
  private logStreaming = false;
  private isUsbCdc: boolean = false;
  private connecting: boolean = false;
  private connectPromise: Promise<boolean> | null = null;
  private accumulatingJson: boolean = false;
  private jsonAccumulator: string = '';

  constructor(portPath: string, baudRate: number = 115200, isUsbCdc: boolean = false) {
    super();
    this.portPath = portPath;
    this.baudRate = baudRate;
    this.isUsbCdc = isUsbCdc;
  }

  /**
   * Connect to the serial device
   * Prevents multiple simultaneous connection attempts
   */
  async connect(): Promise<boolean> {
    // If already connected, return immediately
    if (this.port && this.port.isOpen) {
      return true;
    }

    // If already connecting, wait for that connection attempt
    if (this.connecting && this.connectPromise) {
      return this.connectPromise;
    }

    // Start new connection attempt
    this.connecting = true;
    this.connectPromise = new Promise(resolve => {
      try {
        // Close existing port if it exists but isn't open
        if (this.port && !this.port.isOpen) {
          this.port.removeAllListeners();
          this.port = null;
        }

        this.port = new SerialPort({
          path: this.portPath,
          baudRate: this.baudRate,
          autoOpen: false,
        });

        this.port.on('open', () => {
          this.responseBuffer = '';
          // Test connection with PING
          this.sendCommand('PING')
            .then(response => {
              this.connecting = false;
              this.connectPromise = null;
              resolve(response.status === 'OK');
            })
            .catch(() => {
              this.connecting = false;
              this.connectPromise = null;
              resolve(false);
            });
        });

        this.port.on('data', (data: Buffer) => {
          this.handleData(data);
        });

        this.port.on('error', error => {
          console.error('Serial port error:', error);
          this.connecting = false;
          this.connectPromise = null;
          resolve(false);
        });

        this.port.open();
      } catch (error) {
        console.error('Failed to open serial port:', error);
        this.connecting = false;
        this.connectPromise = null;
        resolve(false);
      }
    });

    return this.connectPromise;
  }

  /**
   * Disconnect from the serial device
   */
  async disconnect(): Promise<void> {
    this.connecting = false;
    this.connectPromise = null;
    this.accumulatingJson = false;
    this.jsonAccumulator = '';

    if (this.port && this.port.isOpen) {
      return new Promise(resolve => {
        this.port!.close(error => {
          if (error) {
            console.error('Error closing port:', error);
          }
          this.port = null;
          this.responseBuffer = '';
          this.pendingResolve = null;
          resolve();
        });
      });
    }
  }

  /**
   * Send a command and wait for response
   */
  async sendCommand(command: string, data?: string): Promise<SerialResponse> {
    if (!this.port || !this.port.isOpen) {
      const connected = await this.connect();
      if (!connected) {
        return { status: 'ERROR', error: 'Not connected' };
      }
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pendingResolve = null;
        reject(new Error('Command timeout'));
      }, this.COMMAND_TIMEOUT);

      this.pendingResolve = response => {
        clearTimeout(timeout);
        resolve(response);
      };

      try {
        this.port!.write(command + '\n');

        // If data is provided, send it after a short delay
        if (data) {
          setTimeout(() => {
            this.port!.write(data + '\n');
          }, 100);
        }
      } catch (error) {
        clearTimeout(timeout);
        this.pendingResolve = null;
        reject(error);
      }
    });
  }

  /**
   * Handle incoming serial data
   */
  private handleData(data: Buffer): void {
    const dataStr = data.toString();

    // If log streaming is active, emit all data as logs
    if (this.logStreaming) {
      const lines = dataStr.split('\n');
      lines.forEach(line => {
        if (line.trim()) {
          this.emit('log', line.trim());
        }
      });
    }

    // Also process for command responses
    this.responseBuffer += dataStr;

    // Process complete lines
    while (this.responseBuffer.includes('\n')) {
      const newlineIndex = this.responseBuffer.indexOf('\n');
      const line = this.responseBuffer.substring(0, newlineIndex).trim();
      this.responseBuffer = this.responseBuffer.substring(newlineIndex + 1);

      if (line) {
        this.processResponse(line);
      }
    }
  }

  /**
   * Check if a string looks like complete JSON (balanced braces/brackets)
   */
  private isCompleteJson(str: string): boolean {
    const trimmed = str.trim();
    if (!trimmed) return false;

    // Must start with { or [
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return false;
    }

    // Count braces and brackets
    let openBraces = 0;
    let openBrackets = 0;
    let inString = false;
    let escapeNext = false;

    for (let i = 0; i < trimmed.length; i++) {
      const char = trimmed[i];

      if (escapeNext) {
        escapeNext = false;
        continue;
      }

      if (char === '\\') {
        escapeNext = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        continue;
      }

      if (inString) continue;

      if (char === '{') openBraces++;
      else if (char === '}') openBraces--;
      else if (char === '[') openBrackets++;
      else if (char === ']') openBrackets--;
    }

    return openBraces === 0 && openBrackets === 0;
  }

  /**
   * Process a response line
   */
  private processResponse(line: string): void {
    if (!this.pendingResolve) {
      // If we're accumulating JSON but no pending resolve, reset
      if (this.accumulatingJson) {
        this.accumulatingJson = false;
        this.jsonAccumulator = '';
      }
      return;
    }

    if (line.startsWith('OK:')) {
      const data = line.substring(3);

      // Check if this looks like the start of JSON (might be multi-line)
      const trimmedData = data.trim();
      if (
        (trimmedData.startsWith('{') || trimmedData.startsWith('[')) &&
        !this.isCompleteJson(trimmedData)
      ) {
        // Start accumulating multi-line JSON
        this.accumulatingJson = true;
        this.jsonAccumulator = data;
        // Don't resolve yet - wait for complete JSON
        return;
      }

      // Single-line or already complete JSON
      this.accumulatingJson = false;
      this.jsonAccumulator = '';
      this.pendingResolve({ status: 'OK', data });
      this.pendingResolve = null;
    } else if (this.accumulatingJson) {
      // Continue accumulating JSON
      this.jsonAccumulator += '\n' + line;

      // Check if we now have complete JSON
      if (this.isCompleteJson(this.jsonAccumulator)) {
        const completeData = this.jsonAccumulator.trim();
        this.accumulatingJson = false;
        this.jsonAccumulator = '';
        this.pendingResolve({ status: 'OK', data: completeData });
        this.pendingResolve = null;
      }
      // Otherwise, continue accumulating
    } else if (line.startsWith('ERROR:')) {
      // Reset JSON accumulation on error
      this.accumulatingJson = false;
      this.jsonAccumulator = '';
      const error = line.substring(6);
      this.pendingResolve({ status: 'ERROR', error });
      this.pendingResolve = null;
    } else if (line === 'READY') {
      this.pendingResolve({ status: 'READY' });
      // Don't clear pendingResolve - waiting for data
    } else if (line.startsWith('PROGRESS:')) {
      const progress = parseInt(line.substring(9), 10);
      this.pendingResolve({ status: 'PROGRESS', progress });
      // Don't clear pendingResolve - more progress coming
    } else if (line === 'DONE') {
      // If we were accumulating JSON and got DONE, use what we have
      if (this.accumulatingJson && this.jsonAccumulator) {
        const completeData = this.jsonAccumulator.trim();
        this.accumulatingJson = false;
        this.jsonAccumulator = '';
        this.pendingResolve({ status: 'OK', data: completeData });
      } else {
        this.pendingResolve({ status: 'DONE' });
      }
      this.pendingResolve = null;
    }
  }

  /**
   * Read configuration file
   */
  async readConfig(filename: string): Promise<any> {
    const response = await this.sendCommand(`READ_CONFIG:${filename}`);

    if (response.status === 'OK' && response.data) {
      try {
        // Trim whitespace before parsing
        const trimmedData = response.data.trim();
        if (!trimmedData) {
          throw new Error('Empty response data from device');
        }
        return JSON.parse(trimmedData);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown parsing error';
        const dataPreview =
          response.data.length > 100 ? response.data.substring(0, 100) + '...' : response.data;
        console.error(
          `[SerialCommunication] Failed to parse config JSON for ${filename}:`,
          errorMessage
        );
        console.error(`[SerialCommunication] Raw data (first 200 chars):`, dataPreview);
        throw new Error(
          `Failed to parse config JSON: ${errorMessage}. Data preview: ${dataPreview}`
        );
      }
    }

    throw new Error(response.error || 'Failed to read config');
  }

  /**
   * Write configuration file
   */
  async writeConfig(filename: string, data: any): Promise<boolean> {
    const jsonData = JSON.stringify(data);
    const response = await this.sendCommand(`WRITE_CONFIG:${filename}`);

    if (response.status === 'READY') {
      const writeResponse = await this.sendCommand(jsonData);
      return writeResponse.status === 'OK';
    }

    return false;
  }

  /**
   * Get device information
   */
  async getDeviceInfo(): Promise<any> {
    const response = await this.sendCommand('IDENTIFY');

    if (response.status === 'OK' && response.data) {
      try {
        return JSON.parse(response.data);
      } catch (error) {
        throw new Error('Failed to parse device info');
      }
    }

    throw new Error(response.error || 'Failed to get device info');
  }

  /**
   * Reboot device
   */
  async reboot(): Promise<boolean> {
    const response = await this.sendCommand('REBOOT');
    return response.status === 'OK';
  }

  /**
   * Detect serial chip type (CH9102F or CP2102N)
   * Returns 'ch9102f', 'cp2102n', or 'unknown'
   */
  private async detectChipType(): Promise<'ch9102f' | 'cp2102n' | 'unknown'> {
    // Try to get port info to detect chip type
    // CH9102F and CP2102N have different vendor/product IDs
    // For now, we'll try both sequences and see which works
    // In production, you'd check the USB device descriptors
    return 'ch9102f'; // Default, will try CP2102N if CH9102F fails
  }

  /**
   * Enter boot mode
   * For bridge chips (CH9102F/CP2102N): Uses DTR/RTS signals
   * For USB CDC (ESP32-S3 native): Uses esptool protocol or manual button press
   * ESP32 boot mode sequence for bridge chips:
   * 1. Set DTR low (assert reset)
   * 2. Set RTS high (pull GPIO0 low to enter boot mode)
   * 3. Set DTR high (release reset while GPIO0 is low)
   * 4. Device boots into bootloader
   */
  async enterBootMode(): Promise<boolean> {
    if (this.isUsbCdc) {
      // For USB CDC (ESP32-S3 native USB), boot mode entry is different
      // The device typically needs to be reset while BOOT button is held
      // or we can use esptool's reset sequence
      // For now, we'll send a command to enter boot mode if the firmware supports it
      // Otherwise, user needs to manually hold BOOT button and press RESET
      console.log('USB CDC device detected - boot mode entry may require manual button press');
      console.log('For ESP32-S3: Hold BOOT button (GPIO0) and press RESET button');

      // Try to send a boot mode command if firmware supports it
      try {
        if (this.port && this.port.isOpen) {
          // Some ESP32-S3 firmware supports a boot mode command
          this.port.write('BOOT_MODE\n');
          await new Promise(resolve => setTimeout(resolve, 500));
          return true;
        }
      } catch (error) {
        console.log('Boot mode command not supported, manual entry required');
      }

      // Return true to indicate we've attempted it
      // User will need to manually enter boot mode if command doesn't work
      return true;
    }

    // Bridge chip boot mode sequence
    if (!this.port || !this.port.isOpen) {
      // Try to open port if not open
      const connected = await this.connect();
      if (!connected) {
        return false;
      }
    }

    try {
      // Try CH9102F sequence first
      try {
        // Step 1: Set DTR low (assert reset) and RTS low initially
        this.port!.set({ dtr: false, rts: false });
        await new Promise(resolve => setTimeout(resolve, 50));

        // Step 2: Set RTS high (pull GPIO0 low to enter boot mode)
        this.port!.set({ dtr: false, rts: true });
        await new Promise(resolve => setTimeout(resolve, 50));

        // Step 3: Set DTR high (release reset while GPIO0 is still low)
        this.port!.set({ dtr: true, rts: true });
        await new Promise(resolve => setTimeout(resolve, 100));

        // Keep RTS high to maintain boot mode
        // Device should now be in bootloader mode
        return true;
      } catch (ch9102fError) {
        // If CH9102F sequence fails, try CP2102N sequence
        console.log('CH9102F sequence failed, trying CP2102N...');

        // CP2102N sequence (slightly different timing)
        this.port!.set({ dtr: false, rts: false });
        await new Promise(resolve => setTimeout(resolve, 100));

        this.port!.set({ dtr: false, rts: true });
        await new Promise(resolve => setTimeout(resolve, 100));

        this.port!.set({ dtr: true, rts: true });
        await new Promise(resolve => setTimeout(resolve, 200));

        return true;
      }
    } catch (error) {
      console.error('Error entering boot mode:', error);
      return false;
    }
  }

  /**
   * Start streaming logs from serial port
   */
  startLogStreaming(): void {
    this.logStreaming = true;
  }

  /**
   * Stop streaming logs
   */
  stopLogStreaming(): void {
    this.logStreaming = false;
  }

  /**
   * Set baud rate (requires reconnection)
   */
  async setBaudRate(baudRate: number): Promise<boolean> {
    const wasOpen = this.port?.isOpen || false;

    if (wasOpen) {
      await this.disconnect();
    }

    this.baudRate = baudRate;

    if (wasOpen) {
      return await this.connect();
    }

    return true;
  }

  /**
   * Send raw command (for manual serial communication)
   */
  async sendRawCommand(command: string): Promise<string> {
    if (!this.port || !this.port.isOpen) {
      const connected = await this.connect();
      if (!connected) {
        throw new Error('Not connected');
      }
    }

    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error('Command timeout'));
      }, this.COMMAND_TIMEOUT);

      // For raw commands, we'll just send and return any immediate response
      // The log streaming will capture the output
      try {
        this.port!.write(command + '\n', error => {
          clearTimeout(timeout);
          if (error) {
            reject(error);
          } else {
            // Return empty string - response will come through log streaming
            resolve('');
          }
        });
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    });
  }

  /**
   * Reset device
   * For bridge chips (CH9102F/CP2102N): Uses DTR toggle
   * For USB CDC (ESP32-S3 native): DTR may not be available, try sending reset command
   * ESP32 reset sequence for bridge chips: Toggle DTR low then high
   */
  async reset(): Promise<boolean> {
    if (this.isUsbCdc) {
      // For USB CDC, try sending a reset command if firmware supports it
      try {
        if (this.port && this.port.isOpen) {
          this.port.write('RESET\n');
          await new Promise(resolve => setTimeout(resolve, 500));
          return true;
        } else {
          // Try to connect and send reset
          const connected = await this.connect();
          if (connected) {
            this.port!.write('RESET\n');
            await new Promise(resolve => setTimeout(resolve, 500));
            return true;
          }
        }
      } catch (error) {
        console.log('Reset command not supported, device may need manual reset');
      }
      // Return true even if command fails - user can manually reset
      return true;
    }

    // Bridge chip reset sequence
    if (!this.port || !this.port.isOpen) {
      // Try to open port if not open
      const connected = await this.connect();
      if (!connected) {
        return false;
      }
    }

    try {
      // Toggle DTR to reset ESP32
      // DTR low = assert reset, DTR high = release reset
      this.port!.set({ dtr: false, rts: false });
      await new Promise(resolve => setTimeout(resolve, 50));
      this.port!.set({ dtr: true, rts: false });
      await new Promise(resolve => setTimeout(resolve, 100));

      return true;
    } catch (error) {
      console.error('Error resetting device:', error);
      return false;
    }
  }
}
