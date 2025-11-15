/**
 * Production-Ready Connection Manager
 * Manages device connections, health monitoring, and automatic reconnection
 */

import { EventEmitter } from 'events';
import { SerialCommunication } from './SerialCommunication';
import { SerialDiscovery } from './SerialDiscovery';

export interface ConnectionState {
  deviceId: string;
  status: 'disconnected' | 'connecting' | 'connected' | 'error' | 'unresponsive';
  lastSeen: number;
  failedPings: number;
  connectionAttempts: number;
  lastError?: string;
  serialPort?: string;
}

export class ConnectionManager extends EventEmitter {
  private static instance: ConnectionManager;
  private connections: Map<string, SerialCommunication> = new Map();
  private connectionStates: Map<string, ConnectionState> = new Map();
  private healthCheckInterval: NodeJS.Timeout | null = null;
  private reconnectionTimeouts: Map<string, NodeJS.Timeout> = new Map();

  // Configuration
  private readonly HEALTH_CHECK_INTERVAL = 10000; // 10 seconds
  private readonly MAX_FAILED_PINGS = 3;
  private readonly RECONNECTION_DELAY = 5000; // 5 seconds
  private readonly MAX_RECONNECTION_ATTEMPTS = 5;

  private constructor() {
    super();
    this.setupEventHandlers();
  }

  static getInstance(): ConnectionManager {
    if (!ConnectionManager.instance) {
      ConnectionManager.instance = new ConnectionManager();
    }
    return ConnectionManager.instance;
  }

  /**
   * Setup event handlers for connection events
   */
  private setupEventHandlers(): void {
    // Note: SerialDiscovery is not an EventEmitter, so we handle connections
    // through the connection/disconnection methods directly
    // Device connection/disconnection is handled via IPC handlers
  }

  /**
   * Start connection health monitoring
   */
  startHealthMonitoring(): void {
    if (this.healthCheckInterval) return;

    console.log('[ConnectionManager] Starting health monitoring...');
    this.healthCheckInterval = setInterval(async () => {
      await this.performHealthCheck();
    }, this.HEALTH_CHECK_INTERVAL);
  }

  /**
   * Stop connection health monitoring
   */
  stopHealthMonitoring(): void {
    if (this.healthCheckInterval) {
      clearInterval(this.healthCheckInterval);
      this.healthCheckInterval = null;
    }
  }

  /**
   * Connect to a device
   */
  async connectDevice(deviceId: string, serialPort: string): Promise<{ success: boolean; error?: string }> {
    try {
      console.log(`[ConnectionManager] Connecting to device ${deviceId} on ${serialPort}...`);

      // Update connection state
      this.updateConnectionState(deviceId, {
        status: 'connecting',
        serialPort,
        connectionAttempts: (this.connectionStates.get(deviceId)?.connectionAttempts || 0) + 1
      });

      // Get or create serial communication instance
      const serialComm = this.getOrCreateConnection(serialPort);

      // Attempt connection
      const connected = await serialComm.connect();

      if (connected) {
        // Update state and emit event
        this.updateConnectionState(deviceId, {
          status: 'connected',
          lastSeen: Date.now(),
          failedPings: 0
        });

        this.emit('device:connected', deviceId);
        console.log(`[ConnectionManager] ✅ Connected to device ${deviceId}`);
        return { success: true };
      } else {
        // Connection failed
        this.updateConnectionState(deviceId, {
          status: 'error',
          lastError: 'Connection failed'
        });

        this.emit('device:error', deviceId, 'Connection failed');
        return { success: false, error: 'Connection failed' };
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[ConnectionManager] ❌ Failed to connect to device ${deviceId}:`, errorMsg);

      this.updateConnectionState(deviceId, {
        status: 'error',
        lastError: errorMsg
      });

      this.emit('device:error', deviceId, errorMsg);
      return { success: false, error: errorMsg };
    }
  }

  /**
   * Disconnect from a device
   */
  async disconnectDevice(deviceId: string): Promise<{ success: boolean; error?: string }> {
    try {
      console.log(`[ConnectionManager] Disconnecting from device ${deviceId}...`);

      const state = this.connectionStates.get(deviceId);
      if (!state?.serialPort) {
        return { success: false, error: 'No connection found' };
      }

      // Get serial communication instance
      const serialComm = this.connections.get(state.serialPort);
      if (serialComm) {
        await serialComm.disconnect();
        this.connections.delete(state.serialPort);
      }

      // Cancel any pending reconnection
      const timeoutId = this.reconnectionTimeouts.get(deviceId);
      if (timeoutId) {
        clearTimeout(timeoutId);
        this.reconnectionTimeouts.delete(deviceId);
      }

      // Update state and emit event
      this.updateConnectionState(deviceId, {
        status: 'disconnected',
        lastSeen: Date.now()
      });

      this.emit('device:disconnected', deviceId);
      console.log(`[ConnectionManager] ✅ Disconnected from device ${deviceId}`);
      return { success: true };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      console.error(`[ConnectionManager] ❌ Failed to disconnect device ${deviceId}:`, errorMsg);
      return { success: false, error: errorMsg };
    }
  }

  /**
   * Ping a device to check if it's still connected
   */
  async pingDevice(deviceId: string): Promise<boolean> {
    try {
      const state = this.connectionStates.get(deviceId);
      if (!state?.serialPort) return false;

      const serialComm = this.connections.get(state.serialPort);
      if (!serialComm) return false;

      // Use the ping method from SerialCommunication
      // Note: This would need to be added to SerialCommunication class
      const isAlive = await serialComm.pingDevice(state.serialPort);

      if (isAlive) {
        this.updateConnectionState(deviceId, {
          lastSeen: Date.now(),
          failedPings: 0
        });
      } else {
        const failedPings = (state.failedPings || 0) + 1;
        this.updateConnectionState(deviceId, { failedPings });
      }

      return isAlive;
    } catch (error) {
      console.error(`[ConnectionManager] Error pinging device ${deviceId}:`, error);
      return false;
    }
  }

  /**
   * Get connection for a device
   */
  getConnection(deviceId: string): SerialCommunication | null {
    const state = this.connectionStates.get(deviceId);
    if (!state?.serialPort) return null;

    return this.connections.get(state.serialPort) || null;
  }

  /**
   * Get all connection states
   */
  getAllConnectionStates(): ConnectionState[] {
    return Array.from(this.connectionStates.values());
  }

  /**
   * Get connection state for a device
   */
  getConnectionState(deviceId: string): ConnectionState | null {
    return this.connectionStates.get(deviceId) || null;
  }

  /**
   * Force reconnection for a device
   */
  async forceReconnect(deviceId: string): Promise<{ success: boolean; error?: string }> {
    console.log(`[ConnectionManager] Forcing reconnection for device ${deviceId}...`);

    // Disconnect first
    await this.disconnectDevice(deviceId);

    // Get the serial port
    const state = this.connectionStates.get(deviceId);
    if (!state?.serialPort) {
      return { success: false, error: 'No serial port assigned' };
    }

    // Attempt reconnection
    return this.connectDevice(deviceId, state.serialPort);
  }

  /**
   * Perform health check on all connected devices
   */
  private async performHealthCheck(): Promise<void> {
    const connectedDevices = Array.from(this.connectionStates.entries())
      .filter(([, state]) => state.status === 'connected' && state.serialPort);

    for (const [deviceId, state] of connectedDevices) {
      try {
        const isAlive = await this.pingDevice(deviceId);

        if (!isAlive) {
          const failedPings = (state.failedPings || 0) + 1;
          console.warn(`[ConnectionManager] Device ${deviceId} failed ping ${failedPings}/${this.MAX_FAILED_PINGS}`);

          if (failedPings >= this.MAX_FAILED_PINGS) {
            // Mark as unresponsive and attempt reconnection
            this.updateConnectionState(deviceId, {
              status: 'unresponsive',
              failedPings
            });

            this.emit('device:unresponsive', deviceId);
            this.scheduleReconnection(deviceId);
          }
        }
      } catch (error) {
        console.error(`[ConnectionManager] Health check error for ${deviceId}:`, error);
      }
    }
  }

  /**
   * Schedule automatic reconnection
   */
  private scheduleReconnection(deviceId: string): void {
    const state = this.connectionStates.get(deviceId);
    if (!state || !state.serialPort) return;

    // Check if we've exceeded max attempts
    if ((state.connectionAttempts || 0) >= this.MAX_RECONNECTION_ATTEMPTS) {
      console.warn(`[ConnectionManager] Max reconnection attempts reached for ${deviceId}`);
      this.updateConnectionState(deviceId, { status: 'error' });
      return;
    }

    console.log(`[ConnectionManager] Scheduling reconnection for ${deviceId} in ${this.RECONNECTION_DELAY}ms...`);

    const timeoutId = setTimeout(async () => {
      this.reconnectionTimeouts.delete(deviceId);
      await this.attemptReconnection(deviceId);
    }, this.RECONNECTION_DELAY);

    this.reconnectionTimeouts.set(deviceId, timeoutId);
  }

  /**
   * Attempt to reconnect a device
   */
  private async attemptReconnection(deviceId: string): Promise<void> {
    console.log(`[ConnectionManager] Attempting to reconnect device ${deviceId}...`);

    const state = this.connectionStates.get(deviceId);
    if (!state?.serialPort) return;

    // Check if device is still physically present
    const isPresent = await SerialDiscovery.isDevicePresent(state.serialPort);
    if (!isPresent) {
      console.log(`[ConnectionManager] Device ${deviceId} no longer present on ${state.serialPort}`);
      this.updateConnectionState(deviceId, { status: 'disconnected' });
      return;
    }

    // Attempt reconnection
    const result = await this.connectDevice(deviceId, state.serialPort);
    if (!result.success) {
      console.warn(`[ConnectionManager] Reconnection failed for ${deviceId}, will retry...`);
      this.scheduleReconnection(deviceId);
    }
  }

  /**
   * Handle device connected event
   * @ts-ignore - Reserved for future use
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private handleDeviceConnected(deviceId: string): void {
    this.updateConnectionState(deviceId, {
      status: 'connected',
      lastSeen: Date.now(),
      failedPings: 0
    });
  }

  /**
   * Handle device disconnected event
   * @ts-ignore - Reserved for future use
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private _handleDeviceDisconnected(deviceId: string): void {
    this.updateConnectionState(deviceId, {
      status: 'disconnected',
      lastSeen: Date.now()
    });
  }

  /**
   * Get or create serial communication instance
   */
  private getOrCreateConnection(serialPort: string): SerialCommunication {
    if (!this.connections.has(serialPort)) {
      this.connections.set(serialPort, new SerialCommunication(serialPort));
    }
    return this.connections.get(serialPort)!;
  }

  /**
   * Update connection state
   */
  private updateConnectionState(deviceId: string, updates: Partial<ConnectionState>): void {
    const currentState = this.connectionStates.get(deviceId) || {
      deviceId,
      status: 'disconnected',
      lastSeen: 0,
      failedPings: 0,
      connectionAttempts: 0
    };

    const newState = { ...currentState, ...updates };
    this.connectionStates.set(deviceId, newState);

    // Emit state change event
    this.emit('connection:stateChanged', deviceId, newState);
  }

  /**
   * Clean up resources
   */
  destroy(): void {
    this.stopHealthMonitoring();

    // Clear all timeouts
    for (const timeout of this.reconnectionTimeouts.values()) {
      clearTimeout(timeout);
    }
    this.reconnectionTimeouts.clear();

    // Close all connections
    for (const [port, connection] of this.connections) {
      connection.disconnect().catch(error =>
        console.error(`Error disconnecting ${port}:`, error)
      );
    }
    this.connections.clear();

    this.removeAllListeners();
  }
}

// Export singleton instance
export const connectionManager = ConnectionManager.getInstance();

