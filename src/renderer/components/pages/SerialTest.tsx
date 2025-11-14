import { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';

interface TestResult {
  command: string;
  description: string;
  status: 'pending' | 'running' | 'success' | 'error' | 'timeout' | 'skipped';
  duration?: number;
  response?: any;
  error?: string;
  timeout?: number;
  category?: string;
  warning?: boolean; // Commands that may cause restart
}

interface TestCommand {
  name: string;
  description: string;
  category: string;
  testFn: () => Promise<any>;
  timeout: number;
  warning?: boolean; // Commands that may cause restart
  jsonExample?: string; // Example JSON for reference
}

export default function SerialTest() {
  const { selectedDevice } = useAppStore();
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<Map<string, TestResult>>(new Map());
  const [currentTest, setCurrentTest] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Define all test commands from reference document
  const getTestCommands = (): TestCommand[] => {
    if (!selectedDevice?.serialPort) return [];

    const deviceId = selectedDevice.serialPort || selectedDevice.id;
    const commands: TestCommand[] = [];

    // ============================================
    // PHASE 1: BASIC CONNECTIVITY (Safe)
    // ============================================
    
    commands.push({
      name: 'ping',
      description: 'Test device connectivity',
      category: 'Device',
      timeout: 5000,
      jsonExample: '{"id": 1, "command": "ping"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'ping');
        if (!result?.success) {
          throw new Error(result?.error || 'Device did not respond to PING');
        }
        return { response: result.response, message: result.response?.message || 'pong' };
      },
    });

    commands.push({
      name: 'identify',
      description: 'Get device identification',
      category: 'Device',
      timeout: 10000,
      jsonExample: '{"id": 2, "command": "identify"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'identify');
        if (!result?.success) {
          throw new Error(result?.error || 'identify failed');
        }
        return { response: result.response };
      },
    });

    commands.push({
      name: 'status',
      description: 'Get system status (uptime, memory, etc.)',
      category: 'Device',
      timeout: 10000,
      jsonExample: '{"id": 3, "command": "status"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'status');
        if (!result?.success) {
          throw new Error(result?.error || 'status failed');
        }
        return { response: result.response };
      },
    });

      commands.push({
      name: 'commands:list',
      description: 'List all registered commands',
      category: 'Device',
        timeout: 10000,
      jsonExample: '{"id": 4, "command": "commands:list"}',
        testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'commands:list');
          if (!result?.success) {
          throw new Error(result?.error || 'commands:list failed');
        }
        const commands = result.response?.commands || [];
        return { response: result.response, count: commands.length, commands };
        },
      });

    // ============================================
    // PHASE 2: CONFIG COMMANDS
    // ============================================

    commands.push({
      name: 'config:get',
      description: 'Get config value by key',
      category: 'Config',
      timeout: 10000,
      jsonExample: '{"id": 5, "command": "config:get", "key": "system.name"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'config:get',
          { key: 'system.name' }
        );
        if (!result?.success) {
          throw new Error(result?.error || 'config:get failed');
        }
        return { response: result.response, value: result.response?.value };
      },
    });

      commands.push({
      name: 'config:set',
      description: 'Set config value by key',
      category: 'Config',
      timeout: 10000,
      jsonExample: '{"id": 6, "command": "config:set", "key": "system.name", "value": "Test Device"}',
      testFn: async () => {
        // Get current value first
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'config:get',
          { key: 'system.name' }
        );
        const originalValue = getResult?.response?.value;
        
        // Set test value
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'config:set',
          { key: 'system.name', value: 'Test Device' }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'config:set failed');
        }
        
        // Restore original
        if (originalValue) {
          await new Promise(resolve => setTimeout(resolve, 500));
          await window.electronAPI?.macropad?.sendSerialCommand(
            deviceId,
            'config:set',
            { key: 'system.name', value: originalValue }
          );
        }
        
        return { response: 'Set and restored successfully', original: originalValue, test: 'Test Device' };
      },
    });

    commands.push({
      name: 'config:list',
      description: 'List all config keys',
      category: 'Config',
      timeout: 10000,
      jsonExample: '{"id": 7, "command": "config:list"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'config:list');
        if (!result?.success) {
          throw new Error(result?.error || 'config:list failed');
        }
        return { response: result.response, keys: result.response?.keys || [] };
      },
    });

    // ============================================
    // PHASE 3: COMPONENTS COMMANDS
    // ============================================

    commands.push({
      name: 'components:get',
      description: 'Get all components',
      category: 'Components',
        timeout: 15000,
      jsonExample: '{"id": 10, "command": "components:get"}',
        testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'components:get');
          if (!result?.success) {
          throw new Error(result?.error || 'components:get failed');
          }
        const data = result.response?.data?.components || result.response?.data || result.response;
        const components = Array.isArray(data) ? data : (data?.components || []);
        return { response: data, count: components.length, size: JSON.stringify(data).length };
        },
      });

    commands.push({
      name: 'components:get:key',
      description: 'Get specific component by key',
      category: 'Components',
      timeout: 10000,
      jsonExample: '{"id": 11, "command": "components:get", "key": "components.0.id"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'components:get',
          { key: 'components.0.id' }
        );
        if (!result?.success) {
          throw new Error(result?.error || 'components:get with key failed');
        }
        return { response: result.response, value: result.response?.value };
      },
    });

    commands.push({
      name: 'components:set',
      description: 'Set complete component (safe - restores original)',
      category: 'Components',
      timeout: 10000,
      jsonExample: '{"id": 12, "command": "components:set", "key": "components.0", "value": {...}}',
      testFn: async () => {
        // Get current component
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'components:get',
          { key: 'components.0' }
        );
        let originalComponent = getResult?.response?.value;
        if (!originalComponent && getResult?.response?.data) {
          const data = getResult.response.data;
          originalComponent = data.components?.[0] || (Array.isArray(data) ? data[0] : null);
        }
        if (!originalComponent && Array.isArray(getResult?.response)) {
          originalComponent = getResult.response[0];
        }
        
        if (!originalComponent) {
          throw new Error('No component found to test with');
        }
        
        // Set test component (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'components:set',
          { key: 'components.0', value: originalComponent }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'components:set failed');
        }
        
        return { response: 'Component set successfully (idempotent test)' };
      },
    });

    commands.push({
      name: 'components:set:field',
      description: 'Set individual component field',
      category: 'Components',
      timeout: 10000,
      jsonExample: '{"id": 13, "command": "components:set", "key": "components.0.size.rows", "value": 2}',
      testFn: async () => {
        // Get current value
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'components:get',
          { key: 'components.0.size.rows' }
        );
        const originalValue = getResult?.response?.value;
        
        if (originalValue === undefined) {
          throw new Error('Could not get original value to test with');
        }
        
        // Set test value (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'components:set',
          { key: 'components.0.size.rows', value: originalValue }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'components:set field failed');
        }
        
        return { response: 'Field set successfully', value: originalValue };
      },
    });

    commands.push({
      name: 'components:load',
      description: 'Load full components config',
      category: 'Components',
      timeout: 30000,
      jsonExample: '{"id": 14, "command": "components:load", "data": {"components": [...]}}',
      testFn: async () => {
        // Get current config first
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'components:get');
        if (!getResult?.success) {
          throw new Error('Failed to get components for load test');
        }
        // components:get returns an array directly, not wrapped
        let componentsArray = getResult.response?.data?.components;
        if (!componentsArray && Array.isArray(getResult.response?.data)) {
          componentsArray = getResult.response.data;
        }
        if (!componentsArray && Array.isArray(getResult.response)) {
          componentsArray = getResult.response;
        }
        
        if (!componentsArray || !Array.isArray(componentsArray)) {
          throw new Error('Could not extract components array from response');
        }
        
        // Load it back - wrap in { components: [...] }
        const loadResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'components:load',
          { data: { components: componentsArray } }
        );
        
        if (!loadResult?.success) {
          throw new Error(loadResult?.error || 'components:load failed');
        }
        
        return { response: 'Components loaded successfully', size: JSON.stringify(componentsArray).length, count: componentsArray.length };
      },
    });

    commands.push({
      name: 'components:defaults',
      description: 'Reset components to defaults',
      category: 'Components',
      timeout: 15000,
      jsonExample: '{"id": 15, "command": "components:defaults"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'components:defaults');
        if (!result?.success) {
          throw new Error(result?.error || 'components:defaults failed');
        }
        return { response: result.response, message: 'Components reset to defaults' };
      },
    });

    // ============================================
    // PHASE 4: ACTIONS COMMANDS
    // ============================================

    commands.push({
      name: 'actions:get',
      description: 'Get all actions',
      category: 'Actions',
      timeout: 15000,
      jsonExample: '{"id": 16, "command": "actions:get"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'actions:get');
        if (!result?.success) {
          throw new Error(result?.error || 'actions:get failed');
        }
        const data = result.response?.data?.actions || result.response?.data || result.response;
        return { response: data, size: JSON.stringify(data).length };
      },
    });

    commands.push({
      name: 'actions:get:key',
      description: 'Get specific action by key',
      category: 'Actions',
      timeout: 10000,
      jsonExample: '{"id": 17, "command": "actions:get", "key": "actions.layers.0.layer-config.button-1.type"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:get',
          { key: 'actions.layers.0.layer-name' }
        );
        if (!result?.success) {
          throw new Error(result?.error || 'actions:get with key failed');
        }
        return { response: result.response, value: result.response?.value };
      },
    });

    commands.push({
      name: 'actions:set:complete',
      description: 'Set complete button action (type + report)',
      category: 'Actions',
      timeout: 10000,
      jsonExample: '{"id": 18, "command": "actions:set", "key": "actions.layers.0.layer-config.button-1", "value": {"type": "hid", "report": [0, 0, 4, 0, 0, 0, 0, 0]}}',
      testFn: async () => {
        // Get current action
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:get',
          { key: 'actions.layers.0.layer-config.button-1' }
        );
        const originalAction = getResult?.response?.value;
        
        // Set test action
        const testAction = {
          type: 'hid',
          report: [0, 0, 4, 0, 0, 0, 0, 0] // 'a' key
        };
        
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:set',
          { key: 'actions.layers.0.layer-config.button-1', value: testAction }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'actions:set failed');
        }
        
        // Verify by reading back
        await new Promise(resolve => setTimeout(resolve, 500));
        const verifyResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:get',
          { key: 'actions.layers.0.layer-config.button-1' }
        );
        
        if (!verifyResult?.success) {
          throw new Error('Failed to verify actions:set - read back failed');
        }
        
        // Restore original action
        if (originalAction) {
          await new Promise(resolve => setTimeout(resolve, 500));
          await window.electronAPI?.macropad?.sendSerialCommand(
            deviceId,
            'actions:set',
            { key: 'actions.layers.0.layer-config.button-1', value: originalAction }
          );
        }
        
        return { response: 'Set and verified successfully', test: testAction };
      },
    });

    commands.push({
      name: 'actions:set:field',
      description: 'Set individual action field',
      category: 'Actions',
      timeout: 10000,
      jsonExample: '{"id": 19, "command": "actions:set", "key": "actions.layers.0.layer-config.button-1.type", "value": "hid"}',
      testFn: async () => {
        // Get current type
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:get',
          { key: 'actions.layers.0.layer-config.button-2.type' }
        );
        const originalType = getResult?.response?.value;
        
        // Set test type (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:set',
          { key: 'actions.layers.0.layer-config.button-2.type', value: originalType || 'hid' }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'actions:set field failed');
        }
        
        return { response: 'Field set successfully', value: originalType || 'hid' };
      },
    });

    commands.push({
      name: 'actions:set:report',
      description: 'Set HID report array',
      category: 'Actions',
      timeout: 10000,
      jsonExample: '{"id": 20, "command": "actions:set", "key": "actions.layers.0.layer-config.button-1.report", "value": [0, 0, 4, 0, 0, 0, 0, 0]}',
      testFn: async () => {
        // Get current report
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:get',
          { key: 'actions.layers.0.layer-config.button-2.report' }
        );
        const originalReport = getResult?.response?.value;
        
        if (!originalReport || !Array.isArray(originalReport)) {
          throw new Error('Could not get original report to test with');
        }
        
        // Set test report (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:set',
          { key: 'actions.layers.0.layer-config.button-2.report', value: originalReport }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'actions:set report failed');
        }
        
        return { response: 'Report set successfully', report: originalReport };
      },
    });

    commands.push({
      name: 'actions:load',
      description: 'Load full actions config (may fail with large payloads)',
      category: 'Actions',
      timeout: 30000,
      jsonExample: '{"id": 21, "command": "actions:load", "data": {"actions": {"layers": [...]}}}',
      testFn: async () => {
        // Get current config first
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'actions:get');
        if (!getResult?.success) {
          throw new Error('Failed to get actions for load test');
        }
        // actions:get returns { layers: [...] } directly
        let actionsData = getResult.response?.data?.actions;
        if (!actionsData && getResult.response?.data?.layers) {
          actionsData = { layers: getResult.response.data.layers };
        }
        if (!actionsData && getResult.response?.layers) {
          actionsData = { layers: getResult.response.layers };
        }
        
        if (!actionsData || !actionsData.layers) {
          throw new Error('Could not extract actions data from response');
        }
        
        // Normalize report arrays: convert hex strings to integers
        const normalizeConfig = (config: any): any => {
          if (!config || typeof config !== 'object') return config;
          if (Array.isArray(config)) {
            return config.map(normalizeConfig);
          }
          const normalized: any = {};
          for (const [key, value] of Object.entries(config)) {
            if (key === 'report' && Array.isArray(value)) {
              normalized[key] = (value as any[]).map(item => {
                if (typeof item === 'string' && item.startsWith('0x')) {
                  return parseInt(item, 16);
                }
                return item;
              });
            } else if (key === 'clockwise' || key === 'counterclockwise' || key === 'buttonPress') {
              normalized[key] = normalizeConfig(value);
            } else {
              normalized[key] = normalizeConfig(value);
            }
          }
          return normalized;
        };
        
        const normalizedActions = normalizeConfig(actionsData);
        
        // Load it back - wrap in { actions: { layers: [...] } }
        const loadResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:load',
          { data: { actions: normalizedActions } }
        );
        
        if (!loadResult?.success) {
          throw new Error(loadResult?.error || 'actions:load failed');
        }
        
        return { response: 'Actions loaded successfully', size: JSON.stringify(normalizedActions).length, layers: normalizedActions.layers?.length };
      },
    });

    commands.push({
      name: 'actions:defaults',
      description: 'Reset actions to defaults',
      category: 'Actions',
      timeout: 15000,
      jsonExample: '{"id": 22, "command": "actions:defaults"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'actions:defaults');
        if (!result?.success) {
          throw new Error(result?.error || 'actions:defaults failed');
        }
        return { response: result.response, message: 'Actions reset to defaults' };
      },
    });

    commands.push({
      name: 'actions:layer:list',
      description: 'List all action layers',
      category: 'Actions',
      timeout: 10000,
      jsonExample: '{"id": 23, "command": "actions:layer:list"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'actions:layer:list');
        if (!result?.success) {
          throw new Error(result?.error || 'actions:layer:list failed');
        }
        const layers = result.response?.layers || [];
        return { response: result.response, layers, count: layers.length };
      },
    });

    commands.push({
      name: 'actions:layer:add',
      description: 'Add new layer',
      category: 'Actions',
      timeout: 15000,
      jsonExample: '{"id": 24, "command": "actions:layer:add", "data": {"layer-name": "test-layer", "active": false, "layer-config": {...}}}',
      testFn: async () => {
        // Create test layer
        const testLayer = {
          'layer-name': 'test-layer-' + Date.now(),
          active: false,
          'layer-config': {
            'button-1': {
              type: 'hid',
              report: [0, 0, 4, 0, 0, 0, 0, 0]
            }
          }
        };
        
        const addResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:layer:add',
          { data: testLayer }
        );
        
        if (!addResult?.success) {
          throw new Error(addResult?.error || 'actions:layer:add failed');
        }
        
        // Clean up: remove the test layer
        await new Promise(resolve => setTimeout(resolve, 500));
        await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:layer:remove',
          { layer_name: testLayer['layer-name'] }
        );
        
        return { response: 'Layer added and removed successfully', layerName: testLayer['layer-name'] };
      },
    });

    commands.push({
      name: 'actions:layer:remove',
      description: 'Remove layer (creates temp layer first)',
      category: 'Actions',
      timeout: 15000,
      jsonExample: '{"id": 25, "command": "actions:layer:remove", "layer_name": "test-layer"}',
      testFn: async () => {
        // Create a temporary layer to remove
        const tempLayerName = 'temp-layer-' + Date.now();
        const tempLayer = {
          'layer-name': tempLayerName,
          active: false,
          'layer-config': {
            'button-1': {
              type: 'hid',
              report: [0, 0, 4, 0, 0, 0, 0, 0]
            }
          }
        };
        
        // Add it first
        await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:layer:add',
          { data: tempLayer }
        );
        
        await new Promise(resolve => setTimeout(resolve, 500));
        
        // Now remove it
        const removeResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:layer:remove',
          { layer_name: tempLayerName }
        );
        
        if (!removeResult?.success) {
          throw new Error(removeResult?.error || 'actions:layer:remove failed');
        }
        
        return { response: 'Layer removed successfully', layerName: tempLayerName };
      },
    });

    commands.push({
      name: 'actions:layer:switch',
      description: 'Switch active layer (may cause restart)',
      category: 'Actions',
      timeout: 10000,
      warning: true,
      jsonExample: '{"id": 26, "command": "actions:layer:switch", "layer_name": "layer-two"}',
      testFn: async () => {
        // Get current layers
        let layers: string[] = [];
        try {
          const listResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'actions:layer:list');
          layers = listResult?.response?.layers || [];
        } catch (e) {
          // Fallback: get layers from actions:get
          const getResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'actions:get');
          if (getResult?.success && getResult.response?.data?.actions?.layers) {
            layers = getResult.response.data.actions.layers.map((l: any) => l['layer-name']).filter(Boolean);
          }
        }
        
        if (layers.length < 2) {
          throw new Error(`Need at least 2 layers to test switch (found ${layers.length})`);
        }
        
        // Get current active layer
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'actions:get');
        const currentActive = getResult?.response?.data?.actions?.layers?.find((l: any) => l.active)?.['layer-name'];
        
        // Switch to first non-active layer
        const targetLayer = layers.find((l: string) => l !== currentActive) || layers[0];
        
        const switchResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'actions:layer:switch',
          { layer_name: targetLayer }
        );
        
        if (!switchResult?.success) {
          throw new Error(switchResult?.error || 'actions:layer:switch failed');
        }
        
        // Restore original layer
        if (currentActive) {
        await new Promise(resolve => setTimeout(resolve, 1000));
          await window.electronAPI?.macropad?.sendSerialCommand(
            deviceId,
            'actions:layer:switch',
            { layer_name: currentActive }
          );
        }
        
        return { response: switchResult.response, switchedTo: targetLayer, restored: currentActive };
      },
    });

    // ============================================
    // PHASE 5: LEDs COMMANDS
    // ============================================

    commands.push({
      name: 'leds:get',
      description: 'Get all LEDs config',
      category: 'LEDs',
      timeout: 15000,
      jsonExample: '{"id": 27, "command": "leds:get"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'leds:get');
        if (!result?.success) {
          throw new Error(result?.error || 'leds:get failed');
        }
        const data = result.response?.data?.leds || result.response?.data || result.response;
        return { response: data, size: JSON.stringify(data).length };
      },
    });

    commands.push({
      name: 'leds:get:key',
      description: 'Get specific LED by key',
      category: 'LEDs',
      timeout: 10000,
      jsonExample: '{"id": 28, "command": "leds:get", "key": "leds.config.0.color.r"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'leds:get',
          { key: 'leds.brightness' }
        );
        if (!result?.success) {
          throw new Error(result?.error || 'leds:get with key failed');
        }
        return { response: result.response, value: result.response?.value };
      },
    });

    commands.push({
      name: 'leds:set:complete',
      description: 'Set complete LED config',
      category: 'LEDs',
      timeout: 10000,
      jsonExample: '{"id": 29, "command": "leds:set", "key": "leds.config.0", "value": {...}}',
      testFn: async () => {
        // Get all LEDs first to find a config item
        const getAllResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'leds:get');
        if (!getAllResult?.success) {
          throw new Error('Failed to get LEDs config');
        }
        
        // Extract config array from response
        const ledsData = getAllResult.response?.data?.leds || getAllResult.response?.data || getAllResult.response;
        const configArray = ledsData?.config || [];
        
        if (!configArray || !Array.isArray(configArray) || configArray.length === 0) {
          throw new Error('No LED config items found to test with');
        }
        
        const originalLed = configArray[0];
        
        // Set test LED config (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'leds:set',
          { key: 'leds.config.0', value: originalLed }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'leds:set failed');
        }
        
        return { response: 'LED set successfully (idempotent test)', ledId: originalLed.id };
      },
    });

    commands.push({
      name: 'leds:set:color',
      description: 'Set complete color object',
      category: 'LEDs',
      timeout: 10000,
      jsonExample: '{"id": 30, "command": "leds:set", "key": "leds.config.0.color", "value": {"r": 255, "g": 0, "b": 0}}',
      testFn: async () => {
        // Get current color
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'leds:get',
          { key: 'leds.config.0.color' }
        );
        let originalColor = getResult?.response?.value;
        if (!originalColor && getResult?.response?.data) {
          const data = getResult.response.data;
          originalColor = data.leds?.config?.[0]?.color || data.config?.[0]?.color;
        }
        
        if (!originalColor) {
          throw new Error('No LED color found to test with');
        }
        
        // Set test color (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'leds:set',
          { key: 'leds.config.0.color', value: originalColor }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'leds:set color failed');
        }
        
        return { response: 'Color set successfully', color: originalColor };
      },
    });

    commands.push({
      name: 'leds:set:value',
      description: 'Set individual LED value',
      category: 'LEDs',
      timeout: 10000,
      jsonExample: '{"id": 31, "command": "leds:set", "key": "leds.brightness", "value": 10}',
      testFn: async () => {
        // Get current brightness
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'leds:get',
          { key: 'leds.brightness' }
        );
        const originalBrightness = getResult?.response?.value;
        
        if (originalBrightness === undefined) {
          throw new Error('Could not get original brightness to test with');
        }
        
        // Set test brightness (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'leds:set',
          { key: 'leds.brightness', value: originalBrightness }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'leds:set value failed');
        }
        
        return { response: 'Value set successfully', brightness: originalBrightness };
      },
    });

    commands.push({
      name: 'leds:load',
      description: 'Load full LEDs config',
      category: 'LEDs',
      timeout: 30000,
      jsonExample: '{"id": 32, "command": "leds:load", "data": {"leds": {...}}}',
      testFn: async () => {
        // Get current config first
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'leds:get');
        if (!getResult?.success) {
          throw new Error('Failed to get LEDs for load test');
        }
        // leds:get returns the full LED structure directly
        const ledsData = getResult.response?.data?.leds || getResult.response?.data || getResult.response;
        
        if (!ledsData) {
          throw new Error('Could not extract LEDs data from response');
        }
        
        // Load it back - wrap in { leds: {...} }
        const loadResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'leds:load',
          { data: { leds: ledsData } }
        );
        
        if (!loadResult?.success) {
          throw new Error(loadResult?.error || 'leds:load failed');
        }
        
        return { response: 'LEDs loaded successfully', size: JSON.stringify(ledsData).length };
      },
    });

    commands.push({
      name: 'leds:defaults',
      description: 'Reset LEDs to defaults',
      category: 'LEDs',
      timeout: 15000,
      jsonExample: '{"id": 33, "command": "leds:defaults"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'leds:defaults');
        if (!result?.success) {
          throw new Error(result?.error || 'leds:defaults failed');
        }
        return { response: result.response, message: 'LEDs reset to defaults' };
      },
    });

    // ============================================
    // PHASE 6: INFO COMMANDS
    // ============================================

    commands.push({
      name: 'info:get',
      description: 'Get all info config',
      category: 'Info',
      timeout: 15000,
      jsonExample: '{"id": 34, "command": "info:get"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'info:get');
        if (!result?.success) {
          throw new Error(result?.error || 'info:get failed');
        }
        const data = result.response?.data?.info || result.response?.data || result.response;
        return { response: data, size: JSON.stringify(data).length };
      },
    });

    commands.push({
      name: 'info:get:key',
      description: 'Get specific info by key (may not be supported)',
      category: 'Info',
      timeout: 10000,
      jsonExample: '{"id": 35, "command": "info:get", "key": "info.name"}',
      testFn: async () => {
        // Try a simpler key path - info might not support nested keys
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'info:get',
          { key: 'name' }
        );
        if (!result?.success) {
          // This is expected - info might not support key paths
          throw new Error(result?.error || 'info:get with key not supported (expected)');
        }
        return { response: result.response, value: result.response?.value };
      },
    });

    commands.push({
      name: 'info:set',
      description: 'Set info value (may not be supported)',
      category: 'Info',
      timeout: 10000,
      jsonExample: '{"id": 36, "command": "info:set", "key": "info.name", "value": "Test Module"}',
      testFn: async () => {
        // Try a simpler key path
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'info:get',
          { key: 'name' }
        );
        const originalValue = getResult?.response?.value;
        
        if (originalValue === undefined) {
          throw new Error('Could not get original value to test with (info:set may not be supported)');
        }
        
        // Set test value (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'info:set',
          { key: 'name', value: originalValue }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'info:set failed');
        }
        
        return { response: 'Info set successfully', value: originalValue };
      },
    });

    commands.push({
      name: 'info:load',
      description: 'Load full info config',
      category: 'Info',
      timeout: 30000,
      jsonExample: '{"id": 37, "command": "info:load", "data": {"info": {...}}}',
      testFn: async () => {
        // Get current config first
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'info:get');
        if (!getResult?.success) {
          throw new Error('Failed to get info for load test');
        }
        // info:get returns the info object directly
        const infoData = getResult.response?.data?.info || getResult.response?.data || getResult.response;
        
        if (!infoData) {
          throw new Error('Could not extract info data from response');
        }
        
        // Load it back - wrap in { info: {...} }
        const loadResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'info:load',
          { data: { info: infoData } }
        );
        
        if (!loadResult?.success) {
          throw new Error(loadResult?.error || 'info:load failed');
        }
        
        return { response: 'Info loaded successfully', size: JSON.stringify(infoData).length };
      },
    });

    commands.push({
      name: 'info:defaults',
      description: 'Reset info to defaults',
      category: 'Info',
      timeout: 15000,
      jsonExample: '{"id": 38, "command": "info:defaults"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'info:defaults');
        if (!result?.success) {
          throw new Error(result?.error || 'info:defaults failed');
        }
        return { response: result.response, message: 'Info reset to defaults' };
      },
    });

    // ============================================
    // PHASE 7: REPORTS COMMANDS
    // ============================================

    commands.push({
      name: 'reports:get',
      description: 'Get all reports config',
      category: 'Reports',
      timeout: 15000,
      jsonExample: '{"id": 39, "command": "reports:get"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'reports:get');
        if (!result?.success) {
          throw new Error(result?.error || 'reports:get failed');
        }
        const data = result.response?.data?.reports || result.response?.data || result.response;
        return { response: data, size: JSON.stringify(data).length };
      },
    });

    commands.push({
      name: 'reports:get:key',
      description: 'Get specific report by key (may not be supported)',
      category: 'Reports',
      timeout: 10000,
      jsonExample: '{"id": 40, "command": "reports:get", "key": "reports.hid.0.code"}',
      testFn: async () => {
        // Try a simpler key path
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'reports:get',
          { key: 'hid.0.code' }
        );
        if (!result?.success) {
          // This is expected - reports might not support key paths
          throw new Error(result?.error || 'reports:get with key not supported (expected)');
        }
        return { response: result.response, value: result.response?.value };
      },
    });

    commands.push({
      name: 'reports:set',
      description: 'Set report value (may not be supported)',
      category: 'Reports',
      timeout: 10000,
      jsonExample: '{"id": 41, "command": "reports:set", "key": "reports.hid.0.name", "value": "Test Key"}',
      testFn: async () => {
        // Try a simpler key path
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'reports:get',
          { key: 'hid.0.name' }
        );
        const originalValue = getResult?.response?.value;
        
        if (originalValue === undefined) {
          throw new Error('Could not get original value to test with (reports:set may not be supported)');
        }
        
        // Set test value (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'reports:set',
          { key: 'hid.0.name', value: originalValue }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'reports:set failed');
        }
        
        return { response: 'Report set successfully', value: originalValue };
      },
    });

    commands.push({
      name: 'reports:load',
      description: 'Load full reports config',
      category: 'Reports',
      timeout: 30000,
      jsonExample: '{"id": 42, "command": "reports:load", "data": {"reports": {...}}}',
      testFn: async () => {
        // Get current config first
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'reports:get');
        if (!getResult?.success) {
          throw new Error('Failed to get reports for load test');
        }
        // reports:get returns the reports object directly
        const reportsData = getResult.response?.data?.reports || getResult.response?.data || getResult.response;
        
        if (!reportsData) {
          throw new Error('Could not extract reports data from response');
        }
        
        // Load it back - wrap in { reports: {...} }
        const loadResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'reports:load',
          { data: { reports: reportsData } }
        );
        
        if (!loadResult?.success) {
          throw new Error(loadResult?.error || 'reports:load failed');
        }
        
        return { response: 'Reports loaded successfully', size: JSON.stringify(reportsData).length };
      },
    });

    commands.push({
      name: 'reports:defaults',
      description: 'Reset reports to defaults',
      category: 'Reports',
      timeout: 15000,
      jsonExample: '{"id": 43, "command": "reports:defaults"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'reports:defaults');
        if (!result?.success) {
          throw new Error(result?.error || 'reports:defaults failed');
        }
        return { response: result.response, message: 'Reports reset to defaults' };
      },
    });

    // ============================================
    // PHASE 8: DISPLAY COMMANDS
    // ============================================

    commands.push({
      name: 'display:get',
      description: 'Get all display config',
      category: 'Display',
      timeout: 15000,
      jsonExample: '{"id": 44, "command": "display:get"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'display:get');
        if (!result?.success) {
          throw new Error(result?.error || 'display:get failed');
        }
        const data = result.response?.data?.display || result.response?.data || result.response;
        return { response: data, size: JSON.stringify(data).length };
      },
    });

    commands.push({
      name: 'display:get:key',
      description: 'Get specific display value by key (may not be supported)',
      category: 'Display',
      timeout: 10000,
      jsonExample: '{"id": 45, "command": "display:get", "key": "display.brightness"}',
      testFn: async () => {
        // Try a simpler key path
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'display:get',
          { key: 'brightness' }
        );
        if (!result?.success) {
          // This is expected - display might not support key paths
          throw new Error(result?.error || 'display:get with key not supported (expected)');
        }
        return { response: result.response, value: result.response?.value };
      },
    });

    commands.push({
      name: 'display:set',
      description: 'Set display value (may not be supported)',
      category: 'Display',
      timeout: 10000,
      jsonExample: '{"id": 46, "command": "display:set", "key": "display.brightness", "value": 80}',
      testFn: async () => {
        // Try a simpler key path
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'display:get',
          { key: 'brightness' }
        );
        const originalValue = getResult?.response?.value;
        
        if (originalValue === undefined) {
          throw new Error('Could not get original value to test with (display:set may not be supported)');
        }
        
        // Set test value (same as original - idempotent)
        const setResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'display:set',
          { key: 'brightness', value: originalValue }
        );
        
        if (!setResult?.success) {
          throw new Error(setResult?.error || 'display:set failed');
        }
        
        return { response: 'Display set successfully', value: originalValue };
      },
    });

    commands.push({
      name: 'display:load',
      description: 'Load full display config',
      category: 'Display',
      timeout: 30000,
      jsonExample: '{"id": 47, "command": "display:load", "data": {"display": {...}}}',
      testFn: async () => {
        // Get current config first
        const getResult = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'display:get');
        if (!getResult?.success) {
          throw new Error('Failed to get display for load test');
        }
        const originalConfig = getResult.response?.data?.display || getResult.response?.data || getResult.response;
        
        // Load it back (idempotent)
        const loadResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'display:load',
          { data: { display: originalConfig } }
        );
        
        if (!loadResult?.success) {
          throw new Error(loadResult?.error || 'display:load failed');
        }
        
        return { response: 'Display loaded successfully', size: JSON.stringify(originalConfig).length };
      },
    });

    commands.push({
      name: 'display:defaults',
      description: 'Reset display to defaults',
      category: 'Display',
      timeout: 15000,
      jsonExample: '{"id": 48, "command": "display:defaults"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'display:defaults');
        if (!result?.success) {
          throw new Error(result?.error || 'display:defaults failed');
        }
        return { response: result.response, message: 'Display reset to defaults' };
      },
    });

    // ============================================
    // PHASE 9: FILESYSTEM COMMANDS
    // ============================================

    commands.push({
      name: 'filesystem:list',
      description: 'List directory files',
      category: 'Filesystem',
      timeout: 15000,
      jsonExample: '{"id": 49, "command": "filesystem:list", "path": "/config"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'filesystem:list',
          { path: '/config' }
        );
        if (!result?.success) {
          throw new Error(result?.error || 'filesystem:list failed');
        }
        const files = result.response?.files || [];
        const jsonFiles = files.filter((f: any) => f.name?.endsWith('.json') && !f.is_directory);
        return { response: result.response, files, jsonFiles, count: jsonFiles.length };
      },
    });

    commands.push({
      name: 'filesystem:read',
      description: 'Read file content',
      category: 'Filesystem',
      timeout: 15000,
      jsonExample: '{"id": 51, "command": "filesystem:read", "path": "/config/actions.json"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'filesystem:read',
          { path: '/config/actions.json' }
        );
        if (!result?.success) {
          throw new Error(result?.error || 'filesystem:read failed');
        }
        const content = result.response?.content || result.response?.data?.content || '';
        return { response: 'File read successfully', size: content.length, preview: content.substring(0, 100) };
      },
    });

    commands.push({
      name: 'filesystem:write',
      description: 'Write file (may cause restart)',
      category: 'Filesystem',
      timeout: 20000,
      warning: true,
      jsonExample: '{"id": 52, "command": "filesystem:write", "path": "/config/test.txt", "content": "Hello World"}',
      testFn: async () => {
        // Read current file first (if exists)
        let originalContent: string | undefined;
        try {
          const readResult = await window.electronAPI?.macropad?.sendSerialCommand(
            deviceId,
            'filesystem:read',
            { path: '/config/test.txt' }
          );
          if (readResult?.success) {
            originalContent = readResult.response?.content || readResult.response?.data?.content;
          }
        } catch (e) {
          // File might not exist, that's okay
          originalContent = undefined;
        }
        
        // Write test content
        const testContent = 'Test file content from SerialTest - ' + Date.now();
        const writeResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'filesystem:write',
          { path: '/config/test.txt', content: testContent }
        );
        
        if (!writeResult?.success) {
          throw new Error(writeResult?.error || 'filesystem:write failed');
        }

        // Verify by reading back
        await new Promise(resolve => setTimeout(resolve, 1000));
        const verifyResult = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'filesystem:read',
          { path: '/config/test.txt' }
        );
        
        const verifyContent = verifyResult?.response?.content || verifyResult?.response?.data?.content || '';
        if (verifyContent !== testContent) {
          throw new Error('Write verification failed - content mismatch');
        }
        
        // Restore original or leave test file
        if (originalContent !== undefined) {
          await new Promise(resolve => setTimeout(resolve, 500));
          await window.electronAPI?.macropad?.sendSerialCommand(
            deviceId,
            'filesystem:write',
            { path: '/config/test.txt', content: originalContent }
          );
        }
        
        return { response: 'File written and verified successfully', content: testContent };
      },
    });

    // ============================================
    // PHASE 10: HID COMMANDS
    // ============================================

    commands.push({
      name: 'hid:send',
      description: 'Send HID report (requires HID connection)',
      category: 'HID',
      timeout: 10000,
      jsonExample: '{"id": 53, "command": "hid:send", "type": "keyboard", "report": [0, 0, 4, 0, 0, 0, 0, 0]}',
      testFn: async () => {
        // Ensure device is connected first
        const connectResult = await window.electronAPI?.macropad?.connect(deviceId, deviceId);
        if (!connectResult?.success) {
          console.warn('[SerialTest] Could not ensure connection for HID:SEND, continuing anyway');
        }
        
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'hid:send',
          { type: 'keyboard', report: [0, 0, 4, 0, 0, 0, 0, 0] } // 'a' key
        );
        if (!result?.success) {
          throw new Error(result?.error || 'hid:send failed');
        }
        return { response: result.response, message: 'HID report sent' };
      },
    });

    commands.push({
      name: 'hid:send:consumer',
      description: 'Send consumer control HID report',
      category: 'HID',
      timeout: 10000,
      jsonExample: '{"id": 54, "command": "hid:send", "type": "consumer", "report": [0, 0, 233, 0]}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(
          deviceId,
          'hid:send',
          { type: 'consumer', report: [0, 0, 233, 0] } // Volume Up
        );
        if (!result?.success) {
          throw new Error(result?.error || 'hid:send consumer failed');
        }
        return { response: result.response, message: 'Consumer HID report sent' };
      },
    });

    // ============================================
    // PHASE 11: RESET (Causes Restart)
    // ============================================

    commands.push({
      name: 'reset',
      description: 'Reset device (causes restart)',
      category: 'Device',
      timeout: 10000,
      warning: true,
      jsonExample: '{"id": 55, "command": "reset"}',
      testFn: async () => {
        const result = await window.electronAPI?.macropad?.sendSerialCommand(deviceId, 'reset');
        if (!result?.success) {
          throw new Error(result?.error || 'reset failed');
        }
        return { response: result.response, message: 'Device reset command sent' };
      },
    });

    return commands;
  };

  // Run a single test
  const runSingleTest = async (commandName: string) => {
    if (!selectedDevice?.serialPort || isRunning) return;

    const commands = getTestCommands();
    const cmd = commands.find(c => c.name === commandName);
    if (!cmd) return;

    setIsRunning(true);
    setCurrentTest(commandName);

    // Initialize result if not exists
    if (!results.has(commandName)) {
      setResults(new Map(results.set(commandName, {
      command: cmd.name,
      description: cmd.description,
      status: 'pending',
      timeout: cmd.timeout,
        category: cmd.category,
        warning: cmd.warning,
      })));
    }

      const startTime = Date.now();
      try {
        const result = await Promise.race([
          cmd.testFn(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`Timeout after ${cmd.timeout}ms`)), cmd.timeout)
          ),
        ]);

        const duration = Date.now() - startTime;
      setResults(new Map(results.set(commandName, {
        command: cmd.name,
        description: cmd.description,
          status: 'success',
          duration,
          response: result,
        timeout: cmd.timeout,
        category: cmd.category,
        warning: cmd.warning,
      })));
      } catch (error) {
        const duration = Date.now() - startTime;
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        const isTimeout = errorMsg.includes('Timeout');
        
      setResults(new Map(results.set(commandName, {
        command: cmd.name,
        description: cmd.description,
          status: isTimeout ? 'timeout' : 'error',
          duration,
          error: errorMsg,
        timeout: cmd.timeout,
        category: cmd.category,
        warning: cmd.warning,
      })));
    }

    setCurrentTest(null);
    setIsRunning(false);
  };

  // Run all tests
  const runAllTests = async () => {
    if (!selectedDevice?.serialPort) {
      alert('No serial device selected');
      return;
    }

    setIsRunning(true);
    setCurrentTest(null);
    setProgress(0);

    const commands = getTestCommands();
    const filteredCommands = selectedCategory === 'all' 
      ? commands 
      : commands.filter(c => c.category === selectedCategory);

    // Initialize all results
    const newResults = new Map<string, TestResult>();
    filteredCommands.forEach(cmd => {
      newResults.set(cmd.name, {
        command: cmd.name,
        description: cmd.description,
        status: 'pending',
        timeout: cmd.timeout,
        category: cmd.category,
        warning: cmd.warning,
      });
    });
    setResults(newResults);

    let completed = 0;
    const total = filteredCommands.length;

    // Run commands in order
    for (let i = 0; i < filteredCommands.length; i++) {
      const cmd = filteredCommands[i];
      
      setCurrentTest(cmd.name);
      newResults.set(cmd.name, { ...newResults.get(cmd.name)!, status: 'running' });
      setResults(new Map(newResults));

      const startTime = Date.now();
      try {
        const result = await Promise.race([
          cmd.testFn(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error(`Timeout after ${cmd.timeout}ms`)), cmd.timeout)
          ),
        ]);

        const duration = Date.now() - startTime;
        newResults.set(cmd.name, {
          ...newResults.get(cmd.name)!,
          status: 'success',
          duration,
          response: result,
        });
      } catch (error) {
        const duration = Date.now() - startTime;
        const errorMsg = error instanceof Error ? error.message : 'Unknown error';
        const isTimeout = errorMsg.includes('Timeout');
        
        newResults.set(cmd.name, {
          ...newResults.get(cmd.name)!,
            status: isTimeout ? 'timeout' : 'error',
            duration,
            error: errorMsg,
        });
      }

      completed++;
      setProgress((completed / total) * 100);
      setResults(new Map(newResults));

      // Small delay between tests
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    setCurrentTest(null);
    setIsRunning(false);
  };

  const getStatusColor = (status: TestResult['status']) => {
    switch (status) {
      case 'success':
        return 'text-green-600 bg-green-50 border-green-200';
      case 'error':
        return 'text-red-600 bg-red-50 border-red-200';
      case 'timeout':
        return 'text-orange-600 bg-orange-50 border-orange-200';
      case 'running':
        return 'text-blue-600 bg-blue-50 border-blue-200';
      case 'skipped':
        return 'text-gray-600 bg-gray-50 border-gray-200';
      default:
        return 'text-gray-400 bg-gray-50 border-gray-200';
    }
  };

  const getStatusIcon = (status: TestResult['status']) => {
    switch (status) {
      case 'success':
        return '✓';
      case 'error':
        return '✗';
      case 'timeout':
        return '⏱';
      case 'running':
        return '⟳';
      case 'skipped':
        return '⊘';
      default:
        return '○';
    }
  };

  if (!selectedDevice) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Please select a device to run tests</p>
      </div>
    );
  }

  if (!selectedDevice.serialPort) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-muted-foreground">Selected device does not have a serial port</p>
      </div>
    );
  }

  const commands = getTestCommands();
  const filteredCommands = selectedCategory === 'all' 
    ? commands 
    : commands.filter(c => c.category === selectedCategory);
  
  const categories = Array.from(new Set(commands.map(c => c.category))).sort();
  const allResults = Array.from(results.values());
  const successCount = allResults.filter(r => r.status === 'success').length;
  const errorCount = allResults.filter(r => r.status === 'error').length;
  const timeoutCount = allResults.filter(r => r.status === 'timeout').length;
  const skippedCount = allResults.filter(r => r.status === 'skipped').length;

  return (
    <div className="flex h-full flex-col p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Serial Command Testing Reference</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Complete list of all available commands. Run individual tests or all tests by category.
        </p>
      </div>

      <div className="mb-4 flex items-center gap-4 flex-wrap">
        <button
          onClick={runAllTests}
          disabled={isRunning}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isRunning ? 'Running Tests...' : `Run All Tests (${filteredCommands.length})`}
        </button>

        <select
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="px-3 py-2 rounded-md border border-border bg-background"
          disabled={isRunning}
        >
          <option value="all">All Categories</option>
          {categories.map(cat => (
            <option key={cat} value={cat}>{cat}</option>
          ))}
        </select>

        {isRunning && (
          <div className="flex-1 min-w-[200px]">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-primary h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {currentTest ? `Running: ${currentTest}` : 'Preparing...'}
            </p>
          </div>
        )}

        {!isRunning && allResults.length > 0 && (
          <div className="flex gap-4 text-sm">
            <span className="text-green-600">✓ {successCount}</span>
            <span className="text-red-600">✗ {errorCount}</span>
            <span className="text-orange-600">⏱ {timeoutCount}</span>
            {skippedCount > 0 && <span className="text-gray-600">⊘ {skippedCount}</span>}
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="space-y-4">
          {filteredCommands.map((cmd) => {
            const result = results.get(cmd.name);
            const isRunningThis = currentTest === cmd.name;
            
            return (
              <div
                key={cmd.name}
                className={`border rounded-lg p-4 ${
                  result ? getStatusColor(result.status) : 'bg-gray-50 border-gray-200'
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-lg">
                        {result ? getStatusIcon(result.status) : '○'}
                      </span>
                      <span className="font-mono font-semibold">{cmd.name}</span>
                      {cmd.warning && (
                        <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded">
                          ⚠️ May cause restart
                        </span>
                      )}
                      {result?.duration !== undefined && (
                      <span className="text-xs opacity-75">({result.duration}ms)</span>
                    )}
                      {cmd.timeout && (
                        <span className="text-xs opacity-50">timeout: {cmd.timeout}ms</span>
                    )}
                      <span className="text-xs opacity-50 bg-gray-100 px-2 py-0.5 rounded">
                        {cmd.category}
                      </span>
                  </div>
                    <p className="text-sm mt-1 opacity-75">{cmd.description}</p>

                    {cmd.jsonExample && (
                      <div className="mt-2 text-xs font-mono bg-gray-100 p-2 rounded border border-gray-200">
                        <div className="text-xs text-gray-500 mb-1">Example JSON:</div>
                        <pre className="whitespace-pre-wrap break-words text-[10px]">
                          {cmd.jsonExample}
                        </pre>
                      </div>
                    )}

                    {result?.error && (
                    <div className="mt-2 text-xs font-mono bg-red-100 p-2 rounded border border-red-200">
                      Error: {result.error}
                    </div>
                  )}

                    {result?.response && result.status === 'success' && (
                    <div className="mt-2 text-xs font-mono bg-white/50 p-2 rounded border border-current/20 max-h-32 overflow-y-auto">
                      <pre className="whitespace-pre-wrap break-words">
                        {typeof result.response === 'object'
                          ? JSON.stringify(result.response, null, 2)
                          : String(result.response)}
                      </pre>
                    </div>
                  )}
                </div>
                  
                  <button
                    onClick={() => runSingleTest(cmd.name)}
                    disabled={isRunning || isRunningThis}
                    className="px-3 py-1.5 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {isRunningThis ? 'Running...' : 'Run Test'}
                  </button>
              </div>
            </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
