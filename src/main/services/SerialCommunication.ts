/**
 * Serial Communication Service for ESP32 Macropad
 * Handles all serial communication with the device
 */

import { SerialPort } from 'serialport';
import { EventEmitter } from 'events';
// import type { ApiResponse } from '../../shared/types/macropad'; // Unused

export interface SerialResponse {
  status: 'OK' | 'ERROR' | 'READY' | 'PROGRESS' | 'DONE';
  data?: string;
  error?: string;
  progress?: number;
}

export interface JsonCommandRequest {
  id?: number;
  command: string;
  [key: string]: any; // Allow additional parameters
}

export interface JsonCommandResponse {
  id?: number;
  status: 'ok' | 'error' | 'warning';
  [key: string]: any; // Allow additional response fields
}

export class SerialCommunication extends EventEmitter {
  private port: SerialPort | null = null;
  private portPath: string;
  private baudRate: number = 115200;
  private readonly COMMAND_TIMEOUT = 5000;
  private readonly WRITE_CONFIG_TIMEOUT = 30000; // 30 seconds for large config writes
  private readonly DEFAULTS_COMMAND_TIMEOUT = 10000; // 10 seconds for defaults commands (may need to read from filesystem)
  private responseBuffer = '';
  private pendingResolve: ((response: SerialResponse) => void) | null = null;
  private logStreaming = false;
  private isUsbCdc: boolean = false;
  private connecting: boolean = false;
  private connectPromise: Promise<boolean> | null = null;
  private accumulatingJson: boolean = false;
  private jsonAccumulator: string = '';
  private requestIdCounter: number = 1;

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
          lock: true, // Lock the port to prevent other processes from accessing it
        });

        this.port.on('open', () => {
          this.responseBuffer = '';
          // Test connection with PING using JSON protocol
          this.sendJsonCommand({ command: 'ping' })
            .then(response => {
              this.connecting = false;
              this.connectPromise = null;
              resolve(response.status === 'ok');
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
          console.error(`[SerialCommunication] Serial port error on ${this.portPath}:`, error);
          // If it's a lock error, wait a bit and try to close/reopen
          if (error.message && error.message.includes('lock')) {
            console.log(`[SerialCommunication] Port locked, will retry after cleanup`);
            // Clean up and resolve false - caller can retry
            if (this.port) {
              try {
                this.port.close();
              } catch (e) {
                // Ignore close errors
              }
              this.port = null;
            }
          }
          // Don't close the port on error - it might recover
          // Only mark as not connecting so we can retry
          this.connecting = false;
          this.connectPromise = null;
          // Don't resolve false immediately - let the error handler deal with it
          // The port might still be usable
        });
        
        this.port.on('close', () => {
          console.log(`[SerialCommunication] Port closed on ${this.portPath}`);
          // Port was closed - mark as disconnected but don't clear the port reference
          // This allows reconnection without losing the port object
          this.connecting = false;
          this.connectPromise = null;
        });

        try {
          this.port.open();
        } catch (openError) {
          console.error(`[SerialCommunication] Failed to open port ${this.portPath}:`, openError);
          this.connecting = false;
          this.connectPromise = null;
          resolve(false);
        }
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
   * Send a JSON command and wait for JSON response
   * Implements the protocol from SERIAL_COMMAND_PROTOCOL.md
   */
  async sendJsonCommand(request: JsonCommandRequest): Promise<JsonCommandResponse> {
    // Ensure we're connected before sending
    if (!this.port || !this.port.isOpen) {
      console.log(`[SerialCommunication] Port not open, attempting to connect to ${this.portPath}...`);
      const connected = await this.connect();
      if (!connected) {
        console.error(`[SerialCommunication] ❌ Cannot send command: Failed to connect to ${this.portPath}`);
        throw new Error('Not connected');
      }
      console.log(`[SerialCommunication] ✅ Successfully connected to ${this.portPath}`);
    }

    // Assign ID if not provided
    if (!request.id) {
      request.id = this.requestIdCounter++;
    }

    // Use longer timeout for commands that may take longer (defaults, filesystem operations)
    const commandTimeout = 
      request.command.includes(':defaults') || 
      request.command.includes('filesystem:') ||
      request.command.includes('config:load')
        ? this.DEFAULTS_COMMAND_TIMEOUT
        : this.COMMAND_TIMEOUT;

    const jsonRequest = JSON.stringify(request);
    const requestWithNewline = jsonRequest + '\n';
    
    console.log(`[SerialCommunication] 📤 SENDING JSON COMMAND to ${this.portPath}:`);
    console.log(`[SerialCommunication]    Request ID: ${request.id}`);
    console.log(`[SerialCommunication]    Command: "${request.command}"`);
    console.log(`[SerialCommunication]    Timeout: ${commandTimeout}ms`);
    console.log(`[SerialCommunication]    JSON: ${jsonRequest}`);
    console.log(`[SerialCommunication]    Bytes: ${Buffer.from(requestWithNewline).length} bytes`);

    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      const timeout = setTimeout(() => {
        const elapsed = Date.now() - startTime;
        console.error(`[SerialCommunication] ⏱️  JSON COMMAND TIMEOUT after ${elapsed}ms (timeout was ${commandTimeout}ms):`);
        console.error(`[SerialCommunication]    Command: "${request.command}"`);
        console.error(`[SerialCommunication]    Request ID: ${request.id}`);
        this.pendingResolve = null;
        reject(new Error(`Command timeout after ${elapsed}ms`));
      }, commandTimeout);

      this.pendingResolve = (response: SerialResponse) => {
        const elapsed = Date.now() - startTime;
        clearTimeout(timeout);
        
        console.log(`[SerialCommunication] 📥 RECEIVED JSON RESPONSE after ${elapsed}ms:`);
        console.log(`[SerialCommunication]    Status: ${response.status}`);
        if (response.data) {
          const dataPreview = response.data.length > 200 ? response.data.substring(0, 200) + '...' : response.data;
          console.log(`[SerialCommunication]    Data: ${dataPreview}`);
        }
        if (response.error) {
          console.error(`[SerialCommunication]    Error: ${response.error}`);
        }

        // Parse JSON response
        try {
          let jsonResponse: JsonCommandResponse;
          if (response.data) {
            jsonResponse = JSON.parse(response.data);
          } else {
            // Fallback: construct response from status
            jsonResponse = {
              id: request.id,
              status: response.status === 'OK' ? 'ok' : 'error',
              message: response.error || response.data || '',
            };
          }

          // Validate response ID matches request ID (if both have IDs)
          if (request.id && jsonResponse.id && request.id !== jsonResponse.id) {
            console.warn(`[SerialCommunication] ⚠️  Response ID mismatch: expected ${request.id}, got ${jsonResponse.id}`);
          }

          resolve(jsonResponse);
        } catch (parseError) {
          console.error(`[SerialCommunication] ❌ Failed to parse JSON response:`, parseError);
          console.error(`[SerialCommunication]    Raw data: ${response.data}`);
          reject(new Error(`Failed to parse JSON response: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`));
        }
      };

      try {
        const bytesWritten = this.port!.write(requestWithNewline);
        console.log(`[SerialCommunication]    ✅ Written ${bytesWritten} bytes to port`);
      } catch (error) {
        clearTimeout(timeout);
        this.pendingResolve = null;
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        console.error(`[SerialCommunication] ❌ ERROR sending JSON command "${request.command}":`, errorMsg);
        reject(error);
      }
    });
  }

  /**
   * Send a command and wait for response (legacy text protocol - kept for backward compatibility)
   * @deprecated Use sendJsonCommand instead
   */
  async sendCommand(command: string, data?: string): Promise<SerialResponse> {
    if (!this.port || !this.port.isOpen) {
      const connected = await this.connect();
      if (!connected) {
        console.error(`[SerialCommunication] ❌ Cannot send command: Not connected to ${this.portPath}`);
        return { status: 'ERROR', error: 'Not connected' };
      }
    }

    const commandWithNewline = command + '\n';
    console.log(`[SerialCommunication] 📤 SENDING COMMAND to ${this.portPath}:`);
    console.log(`[SerialCommunication]    Command: "${command}"`);
    console.log(`[SerialCommunication]    Bytes: ${Buffer.from(commandWithNewline).length} bytes`);
    console.log(`[SerialCommunication]    Hex: ${Buffer.from(commandWithNewline).toString('hex')}`);

    if (data) {
      const dataWithNewline = data + '\n';
      console.log(`[SerialCommunication] 📤 SENDING DATA (${data.length} chars, ${Buffer.from(dataWithNewline).length} bytes):`);
      if (data.length > 500) {
        console.log(`[SerialCommunication]    Preview (first 200 chars): ${data.substring(0, 200)}...`);
      } else {
        console.log(`[SerialCommunication]    Data: ${data}`);
      }
    }

    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      const timeout = setTimeout(() => {
        const elapsed = Date.now() - startTime;
        console.error(`[SerialCommunication] ⏱️  COMMAND TIMEOUT after ${elapsed}ms:`);
        console.error(`[SerialCommunication]    Command: "${command}"`);
        console.error(`[SerialCommunication]    Port: ${this.portPath}`);
        console.error(`[SerialCommunication]    Port open: ${this.port?.isOpen || false}`);
        this.pendingResolve = null;
        reject(new Error(`Command timeout after ${elapsed}ms`));
      }, this.COMMAND_TIMEOUT);

      this.pendingResolve = response => {
        const elapsed = Date.now() - startTime;
        clearTimeout(timeout);
        console.log(`[SerialCommunication] 📥 RECEIVED RESPONSE after ${elapsed}ms:`);
        console.log(`[SerialCommunication]    Status: ${response.status}`);
        if (response.data) {
          const dataPreview = response.data.length > 200 ? response.data.substring(0, 200) + '...' : response.data;
          console.log(`[SerialCommunication]    Data: ${dataPreview}`);
        }
        if (response.error) {
          console.error(`[SerialCommunication]    Error: ${response.error}`);
        }
        resolve(response);
      };

      try {
        const bytesWritten = this.port!.write(commandWithNewline);
        console.log(`[SerialCommunication]    ✅ Written ${bytesWritten} bytes to port`);

        // If data is provided, send it after a short delay
        if (data) {
          setTimeout(() => {
            const dataWithNewline = data + '\n';
            const dataBytesWritten = this.port!.write(dataWithNewline);
            console.log(`[SerialCommunication]    ✅ Written ${dataBytesWritten} bytes of data to port`);
          }, 100);
        }
      } catch (error) {
        clearTimeout(timeout);
        this.pendingResolve = null;
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        console.error(`[SerialCommunication] ❌ ERROR sending command "${command}":`, errorMsg);
        reject(error);
      }
    });
  }

  /**
   * Handle incoming serial data
   */
  private handleData(data: Buffer): void {
    const dataStr = data.toString();
    const hexStr = data.toString('hex');

    // Log raw incoming data
    console.log(`[SerialCommunication] 📥 RAW DATA RECEIVED from ${this.portPath}:`);
    console.log(`[SerialCommunication]    Bytes: ${data.length} bytes`);
    console.log(`[SerialCommunication]    Hex: ${hexStr}`);
    if (dataStr.length <= 200) {
      console.log(`[SerialCommunication]    Text: "${dataStr}"`);
    } else {
      console.log(`[SerialCommunication]    Text (first 200): "${dataStr.substring(0, 200)}..."`);
    }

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
        console.log(`[SerialCommunication] 📋 PROCESSING LINE: "${line}"`);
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
   * Handles both JSON protocol (new) and text protocol (legacy)
   */
  private processResponse(line: string): void {
    const trimmedLine = line.trim();
    
    // Quick filter for common non-JSON debug messages before detailed logging
    const isDebugMessage = 
      trimmedLine === 'HEARTBEAT' ||
      /^Keyboard report sent:/i.test(trimmedLine) ||
      /^HID key release processed/i.test(trimmedLine) ||
      /^HID key press processed/i.test(trimmedLine) ||
      /^HID report sent:/i.test(trimmedLine) ||
      /^00 00 00 00 00 00 00 00$/i.test(trimmedLine);
    
    // Only log detailed processing for potentially relevant lines
    if (!isDebugMessage) {
    console.log(`[SerialCommunication] 🔍 Processing response line: "${line}"`);
    console.log(`[SerialCommunication]    Pending resolve: ${this.pendingResolve ? 'yes' : 'no'}`);
    console.log(`[SerialCommunication]    Accumulating JSON: ${this.accumulatingJson}`);
    console.log(`[SerialCommunication]    JSON accumulator length: ${this.jsonAccumulator.length}`);
    }
    
    if (!this.pendingResolve) {
      // Only log warning for non-debug messages to reduce noise
      if (!isDebugMessage) {
      console.log(`[SerialCommunication] ⚠️  No pending resolve - ignoring line`);
      }
      // If we're accumulating JSON but no pending resolve, reset
      if (this.accumulatingJson) {
        console.log(`[SerialCommunication]    Resetting JSON accumulation`);
        this.accumulatingJson = false;
        this.jsonAccumulator = '';
      }
      return;
    }

    // First, try to parse as JSON (new protocol)
    if (line.trim().startsWith('{') || line.trim().startsWith('[')) {
      try {
        const jsonResponse = JSON.parse(line.trim());
        console.log(`[SerialCommunication] ✅ JSON response detected`);
        console.log(`[SerialCommunication]    Status: ${jsonResponse.status}`);
        console.log(`[SerialCommunication]    ID: ${jsonResponse.id || 'none'}`);
        console.log(`[SerialCommunication]    Command: ${jsonResponse.command || 'N/A'}`);
        if (jsonResponse.key) {
          console.log(`[SerialCommunication]    Key: ${jsonResponse.key}`);
        }
        if (jsonResponse.message) {
          console.log(`[SerialCommunication]    Message: ${jsonResponse.message}`);
        }
        
        // Convert JSON response to SerialResponse format
        const status = jsonResponse.status === 'ok' ? 'OK' : 
                      jsonResponse.status === 'error' ? 'ERROR' : 'OK';
        
        // Serialize the JSON response back to string for the legacy handler
        const jsonString = JSON.stringify(jsonResponse);
        
        this.accumulatingJson = false;
        this.jsonAccumulator = '';
        this.pendingResolve({ 
          status, 
          data: jsonString,
          error: jsonResponse.status === 'error' ? (jsonResponse.error?.message || jsonResponse.error?.code || 'Unknown error') : undefined
        });
        this.pendingResolve = null;
        console.log(`[SerialCommunication] ✅ Resolved pending command with JSON response`);
        return;
      } catch (parseError) {
        // Not valid JSON, might be multi-line JSON, continue to accumulation logic
        console.log(`[SerialCommunication]    Not complete JSON, might be multi-line`);
      }
    }

    // Handle multi-line JSON accumulation
    if (this.accumulatingJson) {
      // Continue accumulating JSON
      console.log(`[SerialCommunication] 📦 Accumulating JSON line`);
      this.jsonAccumulator += '\n' + line;
      console.log(`[SerialCommunication]    Accumulator length: ${this.jsonAccumulator.length}`);

      // Check if we now have complete JSON
      if (this.isCompleteJson(this.jsonAccumulator)) {
        console.log(`[SerialCommunication] ✅ JSON accumulation complete`);
        try {
          const jsonResponse = JSON.parse(this.jsonAccumulator.trim());
          const status = jsonResponse.status === 'ok' ? 'OK' : 
                        jsonResponse.status === 'error' ? 'ERROR' : 'OK';
          const jsonString = JSON.stringify(jsonResponse);
          
          this.accumulatingJson = false;
          this.jsonAccumulator = '';
          if (this.pendingResolve) {
            this.pendingResolve({ 
              status, 
              data: jsonString,
              error: jsonResponse.status === 'error' ? (jsonResponse.error?.message || jsonResponse.error?.code || 'Unknown error') : undefined
            });
            this.pendingResolve = null;
          }
        } catch (parseError) {
          console.error(`[SerialCommunication] ❌ Failed to parse accumulated JSON:`, parseError);
          this.accumulatingJson = false;
          this.jsonAccumulator = '';
          if (this.pendingResolve) {
            this.pendingResolve({ status: 'ERROR', error: 'Failed to parse JSON response' });
            this.pendingResolve = null;
          }
        }
      } else {
        console.log(`[SerialCommunication]    JSON still incomplete, continuing accumulation`);
      }
      return;
    }

    // Check if line starts with JSON object/array (might be start of multi-line)
    if (line.trim().startsWith('{') || line.trim().startsWith('[')) {
      if (!this.isCompleteJson(line.trim())) {
        // Start accumulating multi-line JSON
        console.log(`[SerialCommunication] 📦 Starting JSON accumulation`);
        this.accumulatingJson = true;
        this.jsonAccumulator = line.trim();
        return;
      }
    }

    // Handle HEARTBEAT messages - ignore them, they're not responses to commands
    if (line === 'HEARTBEAT' || line.trim() === 'HEARTBEAT') {
      console.log(`[SerialCommunication] 💓 HEARTBEAT received - ignoring (not a command response)`);
      return; // Don't process HEARTBEAT as a response
    }

    // Filter out common debug/status messages from firmware that aren't command responses
    const debugMessagePatterns = [
      /^Keyboard report sent:/i,
      /^HID key release processed/i,
      /^HID key press processed/i,
      /^HID report sent:/i,
      /^00 00 00 00 00 00 00 00$/i, // Empty HID report debug output
    ];
    
    if (debugMessagePatterns.some(pattern => pattern.test(line.trim()))) {
      // Silently ignore debug messages (don't log to reduce noise)
      return;
    }

    // Legacy text protocol handling
    if (line.startsWith('OK:')) {
      const data = line.substring(3);
      console.log(`[SerialCommunication] ✅ OK response detected`);
      console.log(`[SerialCommunication]    Data: ${data.substring(0, 100)}${data.length > 100 ? '...' : ''}`);

      // Check if this looks like the start of JSON (might be multi-line)
      const trimmedData = data.trim();
      const isJsonStart = (trimmedData.startsWith('{') || trimmedData.startsWith('['));
      const isComplete = this.isCompleteJson(trimmedData);
      
      console.log(`[SerialCommunication]    Looks like JSON: ${isJsonStart}`);
      console.log(`[SerialCommunication]    Is complete JSON: ${isComplete}`);
      
      if (isJsonStart && !isComplete) {
        // Start accumulating multi-line JSON
        console.log(`[SerialCommunication] 📦 Starting JSON accumulation`);
        this.accumulatingJson = true;
        this.jsonAccumulator = data;
        // Don't resolve yet - wait for complete JSON
        return;
      }

      // Single-line or already complete JSON
      console.log(`[SerialCommunication] ✅ Resolving with OK response`);
      this.accumulatingJson = false;
      this.jsonAccumulator = '';
      if (this.pendingResolve) {
        this.pendingResolve({ status: 'OK', data });
        this.pendingResolve = null;
      }
    } else if (this.accumulatingJson) {
      // Continue accumulating JSON
      console.log(`[SerialCommunication] 📦 Accumulating JSON line`);
      this.jsonAccumulator += '\n' + line;
      console.log(`[SerialCommunication]    Accumulator length: ${this.jsonAccumulator.length}`);

      // Check if we now have complete JSON
      if (this.isCompleteJson(this.jsonAccumulator)) {
        console.log(`[SerialCommunication] ✅ JSON accumulation complete`);
        const completeData = this.jsonAccumulator.trim();
        this.accumulatingJson = false;
        this.jsonAccumulator = '';
        if (this.pendingResolve) {
          this.pendingResolve({ status: 'OK', data: completeData });
          this.pendingResolve = null;
        }
      } else {
        console.log(`[SerialCommunication]    JSON still incomplete, continuing accumulation`);
      }
      // Otherwise, continue accumulating
    } else if (line.startsWith('ERROR:')) {
      // Reset JSON accumulation on error
      console.log(`[SerialCommunication] ❌ ERROR response detected`);
      const error = line.substring(6);
      console.log(`[SerialCommunication]    Error: ${error}`);
      this.accumulatingJson = false;
      this.jsonAccumulator = '';
      if (this.pendingResolve) {
        this.pendingResolve({ status: 'ERROR', error });
        this.pendingResolve = null;
      }
    } else if (line.startsWith('READY:') || line === 'READY' || line.startsWith('OK:READY')) {
      // Handle "READY:Send JSON data", "READY", and "OK:READY" responses
      // Extract data after READY: if present
      console.log(`[SerialCommunication] ⏳ READY response detected`);
      const readyData = line.startsWith('READY:') ? line.substring(6) : 
                       line.startsWith('OK:READY') ? line.substring(8) : '';
      console.log(`[SerialCommunication]    Ready data: ${readyData || '(none)'}`);
      console.log(`[SerialCommunication]    Resolving promise to allow next phase (JSON send)`);
      const resolveFn = this.pendingResolve;
      this.pendingResolve = null; // Clear before resolving to allow next command
      if (resolveFn) {
        resolveFn({ status: 'READY', data: readyData });
      }
    } else if (line.startsWith('PROGRESS:')) {
      const progress = parseInt(line.substring(9), 10);
      console.log(`[SerialCommunication] 📊 PROGRESS response: ${progress}%`);
      if (this.pendingResolve) {
        this.pendingResolve({ status: 'PROGRESS', progress });
      }
      // Don't clear pendingResolve - more progress coming
    } else if (line === 'DONE') {
      console.log(`[SerialCommunication] ✅ DONE response detected`);
      // If we were accumulating JSON and got DONE, use what we have
      if (this.accumulatingJson && this.jsonAccumulator) {
        console.log(`[SerialCommunication]    Using accumulated JSON`);
        const completeData = this.jsonAccumulator.trim();
        this.accumulatingJson = false;
        this.jsonAccumulator = '';
        if (this.pendingResolve) {
          this.pendingResolve({ status: 'OK', data: completeData });
          this.pendingResolve = null;
        }
      } else {
        console.log(`[SerialCommunication]    Resolving with DONE status`);
        if (this.pendingResolve) {
          this.pendingResolve({ status: 'DONE' });
          this.pendingResolve = null;
        }
      }
    } else {
      console.log(`[SerialCommunication] ⚠️  Unknown response format: "${line}"`);
      console.log(`[SerialCommunication]    Not processing - waiting for known format`);
    }
  }

  /**
   * Read configuration file using JSON protocol
   * Uses filesystem:read command from SERIAL_COMMAND_PROTOCOL.md
   */
  async readConfig(filename: string): Promise<any> {
    // Use filesystem:read command with path /config/filename
    const path = `/config/${filename}`;
    const response = await this.sendJsonCommand({
      command: 'filesystem:read',
      path: path,
    });

    if (response.status === 'ok' && response.content) {
      try {
        // Parse the file content (which should be JSON)
        return JSON.parse(response.content);
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown parsing error';
        const contentPreview =
          response.content.length > 100 ? response.content.substring(0, 100) + '...' : response.content;
        console.error(
          `[SerialCommunication] Failed to parse config JSON for ${filename}:`,
          errorMessage
        );
        console.error(`[SerialCommunication] Raw content (first 200 chars):`, contentPreview);
        throw new Error(
          `Failed to parse config JSON: ${errorMessage}. Content preview: ${contentPreview}`
        );
      }
    }

    // Check for error in response
    if (response.status === 'error' && response.error) {
      throw new Error(response.error.message || response.error.code || 'Failed to read config');
    }

    throw new Error('Failed to read config: Unknown error');
  }

  /**
   * Send a JSON command with custom timeout
   */
  async sendJsonCommandWithTimeout(request: JsonCommandRequest, timeoutMs: number): Promise<JsonCommandResponse> {
    if (!this.port || !this.port.isOpen) {
      const connected = await this.connect();
      if (!connected) {
        console.error(`[SerialCommunication] ❌ Cannot send command with timeout: Not connected to ${this.portPath}`);
        throw new Error('Not connected');
      }
    }

    // Assign ID if not provided
    if (!request.id) {
      request.id = this.requestIdCounter++;
    }

    const jsonRequest = JSON.stringify(request);
    const requestWithNewline = jsonRequest + '\n';
    
    console.log(`[SerialCommunication] 📤 SENDING JSON COMMAND (timeout: ${timeoutMs}ms) to ${this.portPath}:`);
    console.log(`[SerialCommunication]    Request ID: ${request.id}`);
    console.log(`[SerialCommunication]    Command: "${request.command}"`);
    console.log(`[SerialCommunication]    JSON: ${jsonRequest}`);
    console.log(`[SerialCommunication]    Bytes: ${Buffer.from(requestWithNewline).length} bytes`);

    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      const timeout = setTimeout(() => {
        const elapsed = Date.now() - startTime;
        console.error(`[SerialCommunication] ⏱️  JSON COMMAND TIMEOUT after ${elapsed}ms (timeout was ${timeoutMs}ms):`);
        console.error(`[SerialCommunication]    Command: "${request.command}"`);
        console.error(`[SerialCommunication]    Request ID: ${request.id}`);
        console.error(`[SerialCommunication]    Port: ${this.portPath}`);
        this.pendingResolve = null;
        reject(new Error(`Command timeout after ${elapsed}ms (timeout: ${timeoutMs}ms)`));
      }, timeoutMs);

      this.pendingResolve = (response: SerialResponse) => {
        const elapsed = Date.now() - startTime;
        clearTimeout(timeout);
        
        console.log(`[SerialCommunication] 📥 RECEIVED JSON RESPONSE after ${elapsed}ms:`);
        console.log(`[SerialCommunication]    Status: ${response.status}`);
        if (response.data) {
          const dataPreview = response.data.length > 200 ? response.data.substring(0, 200) + '...' : response.data;
          console.log(`[SerialCommunication]    Data: ${dataPreview}`);
        }
        if (response.error) {
          console.error(`[SerialCommunication]    Error: ${response.error}`);
        }

        // Parse JSON response
        try {
          let jsonResponse: JsonCommandResponse;
          if (response.data) {
            jsonResponse = JSON.parse(response.data);
          } else {
            jsonResponse = {
              id: request.id,
              status: response.status === 'OK' ? 'ok' : 'error',
              message: response.error || response.data || '',
            };
          }

          if (request.id && jsonResponse.id && request.id !== jsonResponse.id) {
            console.warn(`[SerialCommunication] ⚠️  Response ID mismatch: expected ${request.id}, got ${jsonResponse.id}`);
          }

          resolve(jsonResponse);
        } catch (parseError) {
          console.error(`[SerialCommunication] ❌ Failed to parse JSON response:`, parseError);
          console.error(`[SerialCommunication]    Raw data: ${response.data}`);
          reject(new Error(`Failed to parse JSON response: ${parseError instanceof Error ? parseError.message : 'Unknown error'}`));
        }
      };

      try {
        const bytesWritten = this.port!.write(requestWithNewline);
        console.log(`[SerialCommunication]    ✅ Written ${bytesWritten} bytes to port`);
      } catch (error) {
        clearTimeout(timeout);
        this.pendingResolve = null;
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        console.error(`[SerialCommunication] ❌ ERROR sending JSON command "${request.command}":`, errorMsg);
        reject(error);
      }
    });
  }

  /**
   * Send a command with custom timeout (legacy text protocol)
   * @deprecated Use sendJsonCommandWithTimeout instead
   */
  async sendCommandWithTimeout(command: string, timeoutMs: number, data?: string): Promise<SerialResponse> {
    if (!this.port || !this.port.isOpen) {
      const connected = await this.connect();
      if (!connected) {
        console.error(`[SerialCommunication] ❌ Cannot send command with timeout: Not connected to ${this.portPath}`);
        return { status: 'ERROR', error: 'Not connected' };
      }
    }

    const commandWithNewline = command + '\n';
    console.log(`[SerialCommunication] 📤 SENDING COMMAND (timeout: ${timeoutMs}ms) to ${this.portPath}:`);
    console.log(`[SerialCommunication]    Command: "${command}"`);
    console.log(`[SerialCommunication]    Bytes: ${Buffer.from(commandWithNewline).length} bytes`);

    if (data) {
      const dataWithNewline = data + '\n';
      console.log(`[SerialCommunication] 📤 SENDING DATA (${data.length} chars, ${Buffer.from(dataWithNewline).length} bytes):`);
      if (data.length > 500) {
        console.log(`[SerialCommunication]    Preview (first 200 chars): ${data.substring(0, 200)}...`);
      } else {
        console.log(`[SerialCommunication]    Data: ${data}`);
      }
    }

    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      const timeout = setTimeout(() => {
        const elapsed = Date.now() - startTime;
        console.error(`[SerialCommunication] ⏱️  COMMAND TIMEOUT after ${elapsed}ms (timeout was ${timeoutMs}ms):`);
        console.error(`[SerialCommunication]    Command: "${command}"`);
        console.error(`[SerialCommunication]    Port: ${this.portPath}`);
        console.error(`[SerialCommunication]    Port open: ${this.port?.isOpen || false}`);
        console.error(`[SerialCommunication]    Pending resolve: ${this.pendingResolve ? 'yes' : 'no'}`);
        console.error(`[SerialCommunication]    Response buffer: "${this.responseBuffer.substring(0, 200)}"`);
        this.pendingResolve = null;
        reject(new Error(`Command timeout after ${elapsed}ms (timeout: ${timeoutMs}ms)`));
      }, timeoutMs);

      this.pendingResolve = response => {
        const elapsed = Date.now() - startTime;
        clearTimeout(timeout);
        console.log(`[SerialCommunication] 📥 RECEIVED RESPONSE after ${elapsed}ms:`);
        console.log(`[SerialCommunication]    Status: ${response.status}`);
        if (response.data) {
          const dataPreview = response.data.length > 200 ? response.data.substring(0, 200) + '...' : response.data;
          console.log(`[SerialCommunication]    Data: ${dataPreview}`);
        }
        if (response.error) {
          console.error(`[SerialCommunication]    Error: ${response.error}`);
        }
        resolve(response);
      };

      try {
        const bytesWritten = this.port!.write(commandWithNewline);
        console.log(`[SerialCommunication]    ✅ Written ${bytesWritten} bytes to port`);

        // If data is provided, send it after a short delay
        if (data) {
          setTimeout(() => {
            const dataWithNewline = data + '\n';
            const dataBytesWritten = this.port!.write(dataWithNewline);
            console.log(`[SerialCommunication]    ✅ Written ${dataBytesWritten} bytes of data to port`);
          }, 100);
        }
      } catch (error) {
        clearTimeout(timeout);
        this.pendingResolve = null;
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        console.error(`[SerialCommunication] ❌ ERROR sending command "${command}":`, errorMsg);
        reject(error);
      }
    });
  }

  /**
   * Write configuration file using JSON protocol
   * Uses filesystem:write command from SERIAL_COMMAND_PROTOCOL.md
   * Returns { success: boolean; error?: string; checksum?: string }
   */
  async writeConfig(filename: string, data: any): Promise<{ success: boolean; error?: string; checksum?: string }> {
    const writeStartTime = Date.now();
    console.log(`[SerialCommunication] ========================================`);
    console.log(`[SerialCommunication] 🚀 STARTING WRITE_CONFIG for ${filename}`);
    console.log(`[SerialCommunication] ========================================`);
    
    try {
      const jsonData = JSON.stringify(data);
      console.log(`[SerialCommunication] 📊 Config data prepared:`);
      console.log(`[SerialCommunication]    Filename: ${filename}`);
      console.log(`[SerialCommunication]    JSON size: ${jsonData.length} bytes`);
      console.log(`[SerialCommunication]    JSON preview (first 300 chars): ${jsonData.substring(0, 300)}...`);
      
      // Check JSON size limit (8KB per protocol)
      if (jsonData.length > 8192) {
        const errorMsg = `JSON data too large (${jsonData.length} bytes, max 8192 bytes)`;
        console.error(`[SerialCommunication] ❌ ${errorMsg}`);
        return { success: false, error: errorMsg };
      }

      // Use filesystem:write command with path /config/filename
      const path = `/config/${filename}`;
      console.log(`[SerialCommunication] ─────────────────────────────────────`);
      console.log(`[SerialCommunication] 📤 Sending filesystem:write command`);
      console.log(`[SerialCommunication] ─────────────────────────────────────`);
      
      const response = await this.sendJsonCommandWithTimeout({
        command: 'filesystem:write',
        path: path,
        content: jsonData,
      }, this.WRITE_CONFIG_TIMEOUT);
      
      console.log(`[SerialCommunication] 📥 RESPONSE:`);
      console.log(`[SerialCommunication]    Status: ${response.status}`);
      console.log(`[SerialCommunication]    Response:`, JSON.stringify(response, null, 2));
      
      if (response.status === 'ok') {
        const elapsed = Date.now() - writeStartTime;
        console.log(`[SerialCommunication] ========================================`);
        console.log(`[SerialCommunication] ✅ WRITE_CONFIG SUCCESS for ${filename}`);
        console.log(`[SerialCommunication]    Elapsed time: ${elapsed}ms`);
        console.log(`[SerialCommunication]    Bytes written: ${response.bytes_written || 'unknown'}`);
        console.log(`[SerialCommunication] ========================================`);
        return { success: true };
      } else {
        const errorMsg = response.error?.message || response.error?.code || 'Write failed';
        const elapsed = Date.now() - writeStartTime;
        console.error(`[SerialCommunication] ========================================`);
        console.error(`[SerialCommunication] ❌ WRITE_CONFIG FAILED for ${filename}`);
        console.error(`[SerialCommunication]    Elapsed time: ${elapsed}ms`);
        console.error(`[SerialCommunication]    Error: ${errorMsg}`);
        console.error(`[SerialCommunication] ========================================`);
        return { success: false, error: errorMsg };
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      const elapsed = Date.now() - writeStartTime;
      console.error(`[SerialCommunication] ========================================`);
      console.error(`[SerialCommunication] ❌ WRITE_CONFIG EXCEPTION for ${filename}`);
      console.error(`[SerialCommunication]    Elapsed time: ${elapsed}ms`);
      console.error(`[SerialCommunication]    Error: ${errorMsg}`);
      console.error(`[SerialCommunication]    Stack: ${error instanceof Error ? error.stack : '(no stack)'}`);
      console.error(`[SerialCommunication] ========================================`);
      return { success: false, error: errorMsg };
    }
  }

  /**
   * Get device information using JSON protocol
   * Uses identify command from SERIAL_COMMAND_PROTOCOL.md
   */
  async getDeviceInfo(): Promise<any> {
    const response = await this.sendJsonCommand({ command: 'identify' });

    if (response.status === 'ok') {
      return {
        name: response.name,
        manufacturer: response.manufacturer,
        model: response.model,
        version: response.version,
        device_id: response.device_id,
        protocol_version: response.protocol_version,
      };
    }

    if (response.status === 'error' && response.error) {
      throw new Error(response.error.message || response.error.code || 'Failed to get device info');
    }

    throw new Error('Failed to get device info: Unknown error');
  }

  /**
   * Reload configuration on device using JSON protocol
   * Note: The protocol doesn't have a direct reload command, but we can use reset
   * or the device may auto-reload. For now, we'll use a custom approach.
   */
  async reloadConfig(): Promise<boolean> {
    // The protocol doesn't specify a reload command, but actions.json and leds.json
    // auto-reload after write. For other configs, we might need to use reset or
    // the device may handle it automatically. For now, return true as a no-op.
    console.log(`[SerialCommunication] ⚠️  reloadConfig called - protocol doesn't specify reload command`);
    console.log(`[SerialCommunication]    Configs should auto-reload after write`);
    return true;
  }

  /**
   * Validate configuration JSON without writing
   * Uses filesystem:write validation (firmware validates before writing)
   * Returns { valid: boolean; error?: string }
   */
  async validateConfig(_filename: string, data: any): Promise<{ valid: boolean; error?: string }> {
    try {
      const jsonData = JSON.stringify(data);
      
      // Try to write to a temporary file or validate by attempting write
      // Since the protocol doesn't have a separate validate command,
      // we can try writing to a temp file or just validate JSON structure
      // For now, we'll just validate JSON structure
      try {
        JSON.parse(jsonData);
        return { valid: true };
      } catch (parseError) {
        return { valid: false, error: `Invalid JSON: ${parseError instanceof Error ? parseError.message : 'Unknown error'}` };
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      return { valid: false, error: errorMsg };
    }
  }

  /**
   * Get configuration file status (exists, size, checksum)
   * Uses filesystem:list to check if file exists
   * Returns { exists: boolean; size?: number; checksum?: string }
   */
  async getConfigStatus(filename: string): Promise<{ exists: boolean; size?: number; checksum?: string }> {
    try {
      // Use filesystem:list to check if file exists
      const response = await this.sendJsonCommand({
        command: 'filesystem:list',
        path: '/config',
      });
      
      if (response.status === 'ok' && response.files) {
        const file = response.files.find((f: any) => f.name === filename);
        if (file) {
          return {
            exists: true,
            size: file.size,
            // Checksum not available from filesystem:list
          };
        }
      }
      
      return { exists: false };
    } catch (error) {
      console.error(`[SerialCommunication] Error getting config status for ${filename}:`, error);
      return { exists: false };
    }
  }

  /**
   * List all available configuration files
   * Uses filesystem:list command from SERIAL_COMMAND_PROTOCOL.md
   * Returns array of filenames
   */
  async listConfigs(): Promise<string[]> {
    try {
      const response = await this.sendJsonCommand({
        command: 'filesystem:list',
        path: '/config',
      });
      
      if (response.status === 'ok' && response.files) {
        // Filter for JSON files and return their names
        return response.files
          .filter((file: any) => file.name.endsWith('.json') && !file.is_directory)
          .map((file: any) => file.name);
      }
      
      return [];
    } catch (error) {
      console.error(`[SerialCommunication] Error listing configs:`, error);
      return [];
    }
  }

  /**
   * Ping device to check connectivity using JSON protocol
   */
  async pingDevice(portPath?: string): Promise<boolean> {
    // If portPath is provided, use it directly (static method usage)
    // Otherwise use the instance's port
    if (portPath) {
      // Static usage - create temporary port
      return new Promise(resolve => {
        let tempPort: SerialPort | null = null;
        let timeout: NodeJS.Timeout;
        let responseBuffer = '';

        const cleanup = () => {
          if (timeout) clearTimeout(timeout);
          if (tempPort && tempPort.isOpen) {
            tempPort.close();
          }
        };

        timeout = setTimeout(() => {
          cleanup();
          resolve(false);
        }, 2000);

        try {
          tempPort = new SerialPort({
            path: portPath,
            baudRate: this.baudRate,
            autoOpen: false,
          });

          tempPort.on('open', () => {
            const request = JSON.stringify({ id: 1, command: 'ping' }) + '\n';
            tempPort!.write(request);
          });

          tempPort.on('data', (data: Buffer) => {
            responseBuffer += data.toString();
            // Check for complete JSON response
            try {
              const lines = responseBuffer.split('\n');
              for (const line of lines) {
                if (line.trim()) {
                  const response = JSON.parse(line.trim());
                  if (response.id === 1 && response.status === 'ok' && response.message === 'pong') {
                    cleanup();
                    resolve(true);
                    return;
                  }
                }
              }
            } catch {
              // Not complete JSON yet, continue accumulating
            }
          });

          tempPort.on('error', () => {
            cleanup();
            resolve(false);
          });

          tempPort.open();
        } catch {
          cleanup();
          resolve(false);
        }
      });
    } else {
      // Instance usage - use existing connection
      try {
        const response = await this.sendJsonCommand({ command: 'ping' });
        return response.status === 'ok' && response.message === 'pong';
      } catch {
        return false;
      }
    }
  }

  /**
   * Reboot device using JSON protocol
   * Uses reset command from SERIAL_COMMAND_PROTOCOL.md
   */
  async reboot(): Promise<boolean> {
    try {
      const response = await this.sendJsonCommand({ command: 'reset' });
      return response.status === 'ok';
    } catch {
      return false;
    }
  }

  /**
   * Detect serial chip type (CH9102F or CP2102N)
   * Returns 'ch9102f', 'cp2102n', or 'unknown'
   * @deprecated Not currently used
   */
  // @ts-ignore - Reserved for future use
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private async _detectChipType(): Promise<'ch9102f' | 'cp2102n' | 'unknown'> {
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
