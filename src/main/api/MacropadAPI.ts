/**
 * REST API Client for ESP32 Macropad Communication
 * Handles all HTTP requests to the macropad device
 */

import type {
  MacropadDevice,
  DeviceConfiguration,
  Macro,
  SystemStatus,
  ApiResponse,
  InfoConfig,
  ComponentsConfig,
  ActionsConfig,
  LedsConfig,
  ReportsConfig,
} from '../../shared/types/macropad';

export class MacropadAPI {
  private baseURL: string;
  private timeout: number = 10000;

  constructor(deviceIP: string, port: number = 80) {
    this.baseURL = `http://${deviceIP}:${port}`;
  }

  /**
   * Test connection to device
   */
  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseURL}/api/status`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Get system status
   */
  async getStatus(): Promise<SystemStatus> {
    const response = await this.request<SystemStatus>('/api/status');
    return response;
  }

  /**
   * Get device info configuration
   */
  async getInfo(): Promise<InfoConfig> {
    const response = await this.request<InfoConfig>('/api/config/info');
    return response;
  }

  /**
   * Get components configuration
   */
  async getComponents(): Promise<ComponentsConfig> {
    const response = await this.request<ComponentsConfig>('/api/config/components');
    return response;
  }

  /**
   * Get actions configuration
   */
  async getActions(): Promise<ActionsConfig> {
    const response = await this.request<ActionsConfig>('/api/config/actions');
    return response;
  }

  /**
   * Update actions configuration
   */
  async updateActions(actions: ActionsConfig): Promise<boolean> {
    const response = await this.request<ApiResponse>('/api/config/actions', {
      method: 'POST',
      body: JSON.stringify(actions),
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return response.success ?? true;
  }

  /**
   * Get LEDs configuration
   */
  async getLeds(): Promise<LedsConfig> {
    const response = await this.request<LedsConfig>('/api/config/leds');
    return response;
  }

  /**
   * Update LEDs configuration
   */
  async updateLeds(leds: LedsConfig): Promise<boolean> {
    const response = await this.request<ApiResponse>('/api/config/leds', {
      method: 'POST',
      body: JSON.stringify(leds),
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return response.success ?? true;
  }

  /**
   * Get reports configuration
   */
  async getReports(): Promise<ReportsConfig> {
    const response = await this.request<ReportsConfig>('/api/config/reports');
    return response;
  }

  /**
   * Get all macros
   */
  async getAllMacros(): Promise<Macro[]> {
    const response = await this.request<Macro[]>('/api/macros');
    return Array.isArray(response) ? response : [];
  }

  /**
   * Get macro by ID
   */
  async getMacro(id: string): Promise<Macro> {
    const response = await this.request<Macro>(`/api/macros/${id}`);
    return response;
  }

  /**
   * Save macro (create or update)
   */
  async saveMacro(macro: Macro): Promise<boolean> {
    const response = await this.request<ApiResponse>('/api/macros', {
      method: 'POST',
      body: JSON.stringify(macro),
      headers: {
        'Content-Type': 'application/json',
      },
    });

    return response.success ?? true;
  }

  /**
   * Delete macro
   */
  async deleteMacro(id: string): Promise<boolean> {
    const response = await this.request<ApiResponse>(`/api/macros/${id}`, {
      method: 'DELETE',
    });

    return response.success ?? true;
  }

  /**
   * Restore configuration to defaults
   */
  async restoreConfig(configType: 'info' | 'components' | 'leds' | 'actions' | 'reports' | 'display'): Promise<boolean> {
    const response = await this.request<ApiResponse>(`/api/config/restore?config=${configType}`, {
      method: 'POST',
    });

    return response.success ?? true;
  }

  /**
   * Reboot device
   */
  async reboot(): Promise<boolean> {
    const response = await this.request<ApiResponse>('/api/reboot', {
      method: 'POST',
    });

    return response.success ?? true;
  }

  /**
   * Factory reset
   */
  async factoryReset(): Promise<boolean> {
    const response = await this.request<ApiResponse>('/api/factory-reset', {
      method: 'POST',
    });

    return response.success ?? true;
  }

  /**
   * Generic request method with error handling
   */
  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${this.baseURL}${endpoint}`;
    
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.timeout);

      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
          ...options.headers,
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      return data as T;
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          throw new Error(`Request timeout: ${endpoint}`);
        }
        throw new Error(`Request failed: ${error.message}`);
      }
      throw error;
    }
  }
}
