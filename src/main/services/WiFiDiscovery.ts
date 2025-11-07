/**
 * WiFi Discovery Service for finding ESP32 macropad devices on the network
 */

import { MacropadDevice, DeviceDiscoveryResult } from '../../shared/types/macropad';

export class WiFiDiscovery {
  private static readonly DEFAULT_IP = '192.168.4.1';
  private static readonly DEFAULT_PORT = 80;
  private static readonly DISCOVERY_TIMEOUT = 2000;
  private static readonly SCAN_RANGE = 254; // Scan 192.168.4.1 to 192.168.4.254

  /**
   * Scan for macropad devices on the network
   * Tries common IPs and tests for device availability
   */
  static async scanForMacropads(): Promise<MacropadDevice[]> {
    const devices: MacropadDevice[] = [];

    // Common IP addresses to check
    const commonIPs = [
      '192.168.4.1', // Default AP mode IP
      '192.168.1.100', // Common network IP
      '192.168.1.101',
      '192.168.1.102',
    ];

    // Try common IPs first
    for (const ip of commonIPs) {
      try {
        const device = await this.testDevice(ip);
        if (device) {
          devices.push(device);
        }
      } catch (error) {
        // Continue scanning
      }
    }

    // If no devices found, try scanning local network range
    if (devices.length === 0) {
      const localDevices = await this.scanLocalNetwork();
      devices.push(...localDevices);
    }

    return devices;
  }

  /**
   * Test if a device exists at the given IP address
   */
  static async testDevice(ip: string): Promise<MacropadDevice | null> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.DISCOVERY_TIMEOUT);

      const response = await fetch(`http://${ip}/api/config/info`, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
        },
      });

      clearTimeout(timeoutId);

      if (response.ok) {
        const info = await response.json();
        
        return {
          id: `macropad-${ip.replace(/\./g, '-')}`,
          name: info.name || 'Modular Macropad',
          ip,
          port: this.DEFAULT_PORT,
          version: info.version || 'unknown',
          status: 'connected',
          lastSeen: Date.now(),
          capabilities: {
            buttons: info.gridSize?.rows * info.gridSize?.columns || 16,
            encoders: 0, // Will be determined from components
            leds: true,
            display: info.display !== undefined,
            layers: 4, // Default
            wifi: true,
            ota: true,
          },
          info,
        };
      }
    } catch (error) {
      // Device not found or not responding
      return null;
    }

    return null;
  }

  /**
   * Scan local network range for devices
   * This is a simplified scan - in production, you might want to use mDNS/Bonjour
   */
  private static async scanLocalNetwork(): Promise<MacropadDevice[]> {
    const devices: MacropadDevice[] = [];
    const baseIP = '192.168.4';
    
    // Limit concurrent scans to avoid overwhelming the network
    const batchSize = 10;
    const promises: Promise<MacropadDevice | null>[] = [];

    for (let i = 1; i <= this.SCAN_RANGE; i++) {
      const ip = `${baseIP}.${i}`;
      promises.push(this.testDevice(ip));

      // Process in batches
      if (promises.length >= batchSize || i === this.SCAN_RANGE) {
        const results = await Promise.all(promises);
        const foundDevices = results.filter((d): d is MacropadDevice => d !== null);
        devices.push(...foundDevices);
        promises.length = 0;
      }
    }

    return devices;
  }

  /**
   * Check if a device is still reachable
   */
  static async pingDevice(device: MacropadDevice): Promise<boolean> {
    try {
      const response = await fetch(`http://${device.ip}/api/status`, {
        method: 'GET',
        signal: AbortSignal.timeout(this.DISCOVERY_TIMEOUT),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get device status from IP address
   */
  static async getDeviceStatus(ip: string): Promise<{ online: boolean; info?: any }> {
    try {
      const response = await fetch(`http://${ip}/api/status`, {
        method: 'GET',
        signal: AbortSignal.timeout(this.DISCOVERY_TIMEOUT),
      });

      if (response.ok) {
        const status = await response.json();
        return { online: true, info: status };
      }
    } catch {
      // Device not reachable
    }

    return { online: false };
  }
}
