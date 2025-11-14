/**
 * Web Serial API Service
 * Handles direct serial communication from the renderer process using Web Serial API
 */

export interface SerialCommandRequest {
  id?: number;
  command: string;
  data?: any;
  key?: string;
  path?: string;
}

export interface SerialCommandResponse {
  id?: number;
  status: 'ok' | 'error';
  message?: string;
  data?: any;
  error?: {
    code?: string;
    message?: string;
  };
  timestamp?: number;
}

export class WebSerialService {
  private port: SerialPort | null = null;
  private writer: WritableStreamDefaultWriter<Uint8Array> | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private requestIdCounter: number = 1;
  private readonly COMMAND_TIMEOUT = 5000;
  private readonly DEFAULTS_COMMAND_TIMEOUT = 10000;

  /**
   * Request access to a serial port
   * Filters to show only USB serial ports (excludes Bluetooth)
   */
  async requestPort(): Promise<SerialPort> {
    try {
      if (!('serial' in navigator)) {
        throw new Error('Web Serial API is not supported in this browser');
      }

      // Request port with filters to prefer USB serial devices
      // This helps avoid Bluetooth devices in the picker
      const filters = [
        { usbVendorId: 0x239a }, // Adafruit VID
        { usbVendorId: 0x2341 }, // Arduino VID
        { usbVendorId: 0x10c4 }, // Silicon Labs VID (common for USB-to-serial)
        { usbVendorId: 0x1a86 }, // QinHeng Electronics VID (CH340)
      ];

      const port = await (navigator as any).serial.requestPort({ filters });
      this.port = port;
      console.log('[WebSerialService] Port selected:', port);
      return port;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[WebSerialService] Failed to request port:', errorMsg);
      
      // If filtering fails, try without filters (user can manually select)
      if (errorMsg.includes('No port') || errorMsg.includes('filter')) {
        console.log('[WebSerialService] Retrying without filters...');
        try {
          const port = await (navigator as any).serial.requestPort();
          this.port = port;
          return port;
        } catch (retryError) {
          throw new Error(`Failed to request serial port: ${retryError instanceof Error ? retryError.message : 'Unknown error'}`);
        }
      }
      
      throw new Error(`Failed to request serial port: ${errorMsg}`);
    }
  }

  /**
   * Connect to a serial port
   */
  async connect(port?: SerialPort): Promise<boolean> {
    try {
      if (port) {
        this.port = port;
      }

      if (!this.port) {
        throw new Error('No port available. Call requestPort() first.');
      }

      // Open port with 115200 baud rate (required even for USB CDC)
      await this.port.open({ baudRate: 115200 });

      // Get writer and reader
      if (!this.port.writable || !this.port.readable) {
        throw new Error('Port does not have writable/readable streams');
      }

      this.writer = this.port.writable.getWriter();
      this.reader = this.port.readable.getReader();

      console.log('[WebSerialService] ✅ Connected to serial port');

      // Test connection with ping
      try {
        const pingResponse = await this.sendCommand({ command: 'ping' });
        return pingResponse.status === 'ok';
      } catch (error) {
        console.warn('[WebSerialService] Ping failed, but port is open:', error);
        return true; // Port is open even if ping fails
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error('[WebSerialService] Failed to connect:', errorMsg);
      throw new Error(`Failed to connect to serial port: ${errorMsg}`);
    }
  }

  /**
   * Disconnect from the serial port
   */
  async disconnect(): Promise<void> {
    try {
      if (this.reader) {
        this.reader.releaseLock();
        this.reader = null;
      }

      if (this.writer) {
        this.writer.releaseLock();
        this.writer = null;
      }

      if (this.port) {
        await this.port.close();
        this.port = null;
      }

      console.log('[WebSerialService] ✅ Disconnected from serial port');
    } catch (error) {
      console.error('[WebSerialService] Error disconnecting:', error);
      // Reset state even if close fails
      this.reader = null;
      this.writer = null;
      this.port = null;
    }
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.port !== null && this.port.readable !== null && this.port.writable !== null;
  }

  /**
   * Send a JSON command and wait for response
   */
  async sendCommand(request: SerialCommandRequest): Promise<SerialCommandResponse> {
    if (!this.isConnected()) {
      throw new Error('Not connected to serial port');
    }

    if (!this.writer || !this.reader) {
      throw new Error('Writer or reader not available');
    }

    // Assign ID if not provided
    if (!request.id) {
      request.id = this.requestIdCounter++;
    }

    // Use longer timeout for commands that may take longer
    const commandTimeout =
      request.command.includes(':defaults') ||
      request.command.includes('filesystem:') ||
      request.command.includes('config:load') ||
      request.command.includes(':load') // actions:load, components:load, etc. may have large data
        ? this.DEFAULTS_COMMAND_TIMEOUT
        : this.COMMAND_TIMEOUT;

    const jsonRequest = JSON.stringify(request);
    const command = jsonRequest + '\n';

    console.log(`[WebSerialService] 📤 Sending command: ${request.command}`);
    console.log(`[WebSerialService]    Request ID: ${request.id}`);
    console.log(`[WebSerialService]    JSON: ${jsonRequest}`);
    console.log(`[WebSerialService]    Timeout: ${commandTimeout}ms`);

    try {
      // Send command
      await this.writer.write(new TextEncoder().encode(command));

      // Read response with timeout
      const responsePromise = this.readResponse();
      const timeoutPromise = new Promise<SerialCommandResponse>((_, reject) => {
        setTimeout(() => {
          reject(new Error(`Command timeout after ${commandTimeout}ms`));
        }, commandTimeout);
      });

      const response = await Promise.race([responsePromise, timeoutPromise]);

      console.log(`[WebSerialService] 📥 Received response:`);
      console.log(`[WebSerialService]    Status: ${response.status}`);
      console.log(`[WebSerialService]    Response:`, JSON.stringify(response, null, 2));

      // Verify response ID matches request ID (if both have IDs)
      if (request.id && response.id && request.id !== response.id) {
        console.warn(
          `[WebSerialService] ⚠️  Response ID mismatch: expected ${request.id}, got ${response.id}`
        );
      }

      return response;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[WebSerialService] ❌ Error sending command "${request.command}":`, errorMsg);
      throw error;
    }
  }

  /**
   * Read a response from the serial port
   */
  private async readResponse(): Promise<SerialCommandResponse> {
    if (!this.reader) {
      throw new Error('Reader not available');
    }

    let buffer = '';
    let braceCount = 0;
    let inJson = false;

    while (true) {
      const { value, done } = await this.reader.read();

      if (done) {
        throw new Error('Stream ended unexpectedly');
      }

      const chunk = new TextDecoder().decode(value);
      buffer += chunk;

      // Process each character to find complete JSON
      for (let i = 0; i < chunk.length; i++) {
        const char = chunk[i];

        if (char === '{') {
          inJson = true;
          braceCount++;
        } else if (char === '}') {
          braceCount--;
          if (braceCount === 0 && inJson) {
            // Found complete JSON - extract it
            const jsonStart = buffer.lastIndexOf('{', buffer.length - chunk.length + i);
            const jsonEnd = buffer.length - chunk.length + i + 1;
            const jsonString = buffer.substring(jsonStart, jsonEnd);

            try {
              const response: SerialCommandResponse = JSON.parse(jsonString);

              // Handle HEARTBEAT messages - ignore them and continue reading
              if (response.status === 'ok' && response.message === 'HEARTBEAT') {
                console.log('[WebSerialService] 💓 HEARTBEAT received - ignoring');
                // Reset buffer and continue reading
                buffer = buffer.substring(jsonEnd);
                inJson = false;
                braceCount = 0;
                continue;
              }

              return response;
            } catch (parseError) {
              console.error('[WebSerialService] Failed to parse JSON response:', parseError);
              console.error('[WebSerialService] Raw JSON string:', jsonString);
              throw new Error(`Failed to parse JSON response: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`);
            }
          }
        }
      }

      // If we have a newline and haven't found JSON yet, check if it's a text response
      if (buffer.includes('\n') && !inJson) {
        const lines = buffer.split('\n');
        const line = lines[0].trim();

        // Handle HEARTBEAT
        if (line === 'HEARTBEAT') {
          console.log('[WebSerialService] 💓 HEARTBEAT received - ignoring');
          buffer = lines.slice(1).join('\n');
          continue;
        }

        // Handle legacy OK: format
        if (line.startsWith('OK:')) {
          const data = line.substring(3);
          try {
            const jsonData = JSON.parse(data);
            return {
              status: 'ok',
              data: jsonData,
            };
          } catch {
            return {
              status: 'ok',
              message: data,
            };
          }
        }

        // Handle legacy ERROR: format
        if (line.startsWith('ERROR:')) {
          const errorMsg = line.substring(6);
          return {
            status: 'error',
            error: {
              message: errorMsg,
            },
          };
        }

        // Remove processed line
        buffer = lines.slice(1).join('\n');
      }
    }
  }

  /**
   * Get configuration (actions, components, etc.)
   */
  async getConfig(configType: string): Promise<any> {
    const commandMap: Record<string, string> = {
      actions: 'actions:get',
      components: 'components:get',
      info: 'info:get',
      leds: 'leds:get',
      reports: 'reports:get',
      display: 'display:get',
    };

    const command = commandMap[configType];
    if (!command) {
      throw new Error(`Unknown config type: ${configType}`);
    }

    const response = await this.sendCommand({ command });

    if (response.status === 'ok' && response.data) {
      // Extract the actual config data from the response
      // Response format: { "id": X, "status": "ok", "data": { "actions": {...} } }
      const configData = response.data[configType] || response.data;
      return configData;
    } else if (response.status === 'error') {
      const errorMsg = response.error?.message || response.error?.code || 'Failed to get config';
      throw new Error(errorMsg);
    } else {
      throw new Error('Unexpected response format');
    }
  }

  /**
   * Normalize report arrays: convert hex strings to integers for more reliable transmission
   * The firmware accepts both formats, but integers are more reliable
   */
  private normalizeReportArray(report: any[]): number[] {
    if (!Array.isArray(report)) return report;
    return report.map(item => {
      if (typeof item === 'string' && item.startsWith('0x')) {
        return parseInt(item, 16);
      } else if (typeof item === 'string') {
        // Try to parse as hex without 0x prefix
        const parsed = parseInt(item, 16);
        return isNaN(parsed) ? item : parsed;
      }
      return item;
    });
  }

  /**
   * Normalize action data: convert hex string reports to integer arrays
   */
  private normalizeActionData(data: any): any {
    if (!data || typeof data !== 'object') return data;
    
    if (Array.isArray(data)) {
      return data.map(item => this.normalizeActionData(item));
    }
    
    const normalized: any = {};
    for (const [key, value] of Object.entries(data)) {
      if (key === 'report' && Array.isArray(value)) {
        normalized[key] = this.normalizeReportArray(value);
      } else if (key === 'clockwise' || key === 'counterclockwise' || key === 'buttonPress') {
        // Recursively normalize nested encoder actions
        normalized[key] = this.normalizeActionData(value);
      } else {
        normalized[key] = value;
      }
    }
    return normalized;
  }

  /**
   * Update configuration (actions, components, etc.)
   */
  async updateConfig(configType: string, data: any): Promise<boolean> {
    const commandMap: Record<string, string> = {
      actions: 'actions:load',
      components: 'components:load',
      info: 'info:load',
      leds: 'leds:load',
      reports: 'reports:load',
      display: 'display:load',
    };

    const command = commandMap[configType];
    if (!command) {
      throw new Error(`Update not supported for config type: ${configType}`);
    }

    // Normalize action data: convert hex string reports to integers
    // This is more reliable than hex strings and matches the protocol's auto-conversion
    let normalizedData = data;
    if (configType === 'actions') {
      normalizedData = this.normalizeActionData(data);
      console.log(`[WebSerialService] 🔄 Normalized actions data (converted hex strings to integers)`);
    }

    // Wrap data in the format expected by the protocol
    // For actions:load, the format is: { "command": "actions:load", "data": { "actions": {...} } }
    const wrappedData: any = {};
    wrappedData[configType] = normalizedData;

    // Validate JSON before sending
    let jsonString: string;
    try {
      jsonString = JSON.stringify({ command, data: wrappedData });
      console.log(`[WebSerialService] 📦 Prepared ${configType} config update:`);
      console.log(`[WebSerialService]    Size: ${jsonString.length} bytes`);
      console.log(`[WebSerialService]    Preview: ${jsonString.substring(0, 200)}...`);
      
      // Validate JSON can be parsed back
      JSON.parse(jsonString);
      console.log(`[WebSerialService] ✅ JSON validation passed`);
    } catch (jsonError) {
      const errorMsg = `Invalid JSON data: ${jsonError instanceof Error ? jsonError.message : 'Unknown JSON error'}`;
      console.error(`[WebSerialService] ❌ JSON validation failed: ${errorMsg}`);
      throw new Error(errorMsg);
    }

    const response = await this.sendCommand({
      command: command,
      data: wrappedData,
    });

    if (response.status === 'ok') {
      return true;
    } else {
      const errorMsg = response.error?.message || response.error?.code || 'Failed to update configuration';
      console.error(`[WebSerialService] ❌ Config update failed:`);
      console.error(`[WebSerialService]    Error: ${errorMsg}`);
      console.error(`[WebSerialService]    Full response:`, JSON.stringify(response, null, 2));
      throw new Error(errorMsg);
    }
  }

  /**
   * Send actions:defaults command
   */
  async resetActionsToDefaults(): Promise<boolean> {
    const response = await this.sendCommand({ command: 'actions:defaults' });

    if (response.status === 'ok') {
      return true;
    } else {
      const errorMsg = response.error?.message || response.error?.code || 'Failed to reset to defaults';
      throw new Error(errorMsg);
    }
  }

  /**
   * Set a value using actions:set command
   * Can set individual fields or complete button/encoder objects in one command
   * 
   * @param key - Key path (e.g., "actions.layers.0.layer-config.button-1" for complete action, or "actions.layers.0.layer-config.button-1.type" for individual field)
   * @param value - Value to set (can be a complete action object with type and report, or a single value)
   * @returns Promise<boolean> - true if successful
   * 
   * @example
   * // Set complete button action (type + report) in one command
   * await webSerialService.setActionValue(
   *   "actions.layers.0.layer-config.button-1",
   *   { type: "hid", report: [0, 0, 4, 0, 0, 0, 0, 0] }
   * );
   * 
   * @example
   * // Set individual field
   * await webSerialService.setActionValue(
   *   "actions.layers.0.layer-config.button-1.type",
   *   "hid"
   * );
   */
  async setActionValue(key: string, value: any): Promise<boolean> {
    const response = await this.sendCommand({
      command: 'actions:set',
      key: key,
      value: value,
    });

    if (response.status === 'ok') {
      return true;
    } else {
      const errorMsg = response.error?.message || response.error?.code || 'Failed to set action value';
      throw new Error(errorMsg);
    }
  }

  /**
   * Set a complete button/encoder action in one command (convenience method)
   * Builds the key path automatically from layer index and component ID
   * 
   * @param layerIndex - Layer index (0-based)
   * @param componentId - Component ID (e.g., "button-1", "encoder-1")
   * @param action - Complete action object with type and report
   * @returns Promise<boolean> - true if successful
   * 
   * @example
   * // Set button-1 action in first layer
   * await webSerialService.setAction(0, "button-1", {
   *   type: "hid",
   *   report: [0, 0, 4, 0, 0, 0, 0, 0]
   * });
   */
  async setAction(layerIndex: number, componentId: string, action: any): Promise<boolean> {
    const key = `actions.layers.${layerIndex}.layer-config.${componentId}`;
    return this.setActionValue(key, action);
  }

  /**
   * Set a value using leds:set command
   * Can set complete LED config items or individual color objects
   * 
   * @param key - Key path (e.g., "leds.config.0" for complete LED, or "leds.config.0.color" for color only)
   * @param value - Value to set (can be complete LED config or individual color object)
   * @returns Promise<boolean> - true if successful
   * 
   * @example
   * // Set complete LED config in one command
   * await webSerialService.setLedValue("leds.config.0", {
   *   id: "led-1",
   *   color: { r: 255, g: 0, b: 0 },
   *   pressed_color: { r: 255, g: 255, b: 255 },
   *   brightness: 255
   * });
   * 
   * @example
   * // Set just the color object
   * await webSerialService.setLedValue("leds.config.0.color", { r: 255, g: 0, b: 0 });
   */
  async setLedValue(key: string, value: any): Promise<boolean> {
    const response = await this.sendCommand({
      command: 'leds:set',
      key: key,
      value: value,
    });

    if (response.status === 'ok') {
      return true;
    } else {
      const errorMsg = response.error?.message || response.error?.code || 'Failed to set LED value';
      throw new Error(errorMsg);
    }
  }

  /**
   * Set a value using components:set command
   * Can set complete component configuration in one command
   * 
   * @param key - Key path (e.g., "components.0" for complete component)
   * @param value - Complete component configuration object
   * @returns Promise<boolean> - true if successful
   * 
   * @example
   * // Set complete component in one command
   * await webSerialService.setComponentValue("components.0", {
   *   id: "button-1",
   *   type: "button",
   *   size: { rows: 1, columns: 1 },
   *   start_location: { row: 0, column: 0 }
   * });
   */
  async setComponentValue(key: string, value: any): Promise<boolean> {
    const response = await this.sendCommand({
      command: 'components:set',
      key: key,
      value: value,
    });

    if (response.status === 'ok') {
      return true;
    } else {
      const errorMsg = response.error?.message || response.error?.code || 'Failed to set component value';
      throw new Error(errorMsg);
    }
  }
}

// Export singleton instance
export const webSerialService = new WebSerialService();

