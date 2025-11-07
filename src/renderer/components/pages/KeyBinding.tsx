import { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';
import type { ActionsConfig, ComponentsConfig } from '../../../shared/types/macropad';

function KeyBinding() {
  const { selectedDevice } = useAppStore();
  const [components, setComponents] = useState<ComponentsConfig | null>(null);
  const [actions, setActions] = useState<ActionsConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [selectedLayer, setSelectedLayer] = useState<string>('layer-config');
  const [selectedComponent, setSelectedComponent] = useState<string | null>(null);

  // Serial communication will be handled via device connection

  useEffect(() => {
    if (selectedDevice?.id === 'mp-01') {
      loadKeyBindings();
    }
  }, [selectedDevice]);

  const loadKeyBindings = async () => {
    if (!window.electronAPI?.macropad) {
      setError('Electron API not available - using development mode');
      // Show placeholder data for development
      setComponents({
        components: [],
      });
      setActions({
        actions: {},
      });
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // TODO: Replace with serial communication using device ID
      const [componentsResult, actionsResult] = await Promise.all([
        window.electronAPI.macropad.getConfig(selectedDevice?.id || '', 'components'),
        window.electronAPI.macropad.getConfig(selectedDevice?.id || '', 'actions'),
      ]);

      if (componentsResult.success && componentsResult.data) {
        setComponents(componentsResult.data);
      }

      if (actionsResult.success && actionsResult.data) {
        setActions(actionsResult.data);
      }

      if (!componentsResult.success || !actionsResult.success) {
        setError('Failed to load key binding configuration');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const saveKeyBindings = async () => {
    if (!window.electronAPI?.macropad || !actions) {
      setError('Electron API not available');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      // TODO: Replace with serial communication using device ID
      const result = await window.electronAPI.macropad.updateConfig(selectedDevice?.id || '', 'actions', actions);
      if (result.success) {
        // Success feedback
      } else {
        setError(result.error || 'Failed to save key bindings');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  };

  const getComponentAction = (componentId: string): any => {
    if (!actions || !actions.actions[selectedLayer]) return null;
    return actions.actions[selectedLayer][componentId];
  };

  const updateComponentAction = (componentId: string, action: any) => {
    if (!actions) return;

    const updatedActions = { ...actions };
    if (!updatedActions.actions[selectedLayer]) {
      updatedActions.actions[selectedLayer] = {};
    }
    updatedActions.actions[selectedLayer][componentId] = action;
    setActions(updatedActions);
  };

  // Get available layers
  const availableLayers = actions ? Object.keys(actions.actions) : [];

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="text-muted-foreground">Loading key bindings...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center">
        <div className="text-destructive mb-4">{error}</div>
        <button
          onClick={loadKeyBindings}
          className="px-4 py-2 rounded-md bg-primary text-primary-foreground"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col overflow-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Key Binding</h1>
        <p className="text-sm text-muted-foreground mt-1">Configure key mappings and actions</p>
      </div>

      {components && actions && (
        <>
          {/* Layer Selection */}
          {availableLayers.length > 0 && (
            <div className="mb-6 flex gap-2">
              {availableLayers.map((layer) => (
                <button
                  key={layer}
                  onClick={() => setSelectedLayer(layer)}
                  className={`px-4 py-2 rounded-md ${
                    selectedLayer === layer
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted hover:bg-muted/80'
                  }`}
                >
                  {layer}
                </button>
              ))}
            </div>
          )}

          {/* Components Grid */}
          <div className="mb-6">
            <h2 className="font-semibold mb-4">Components</h2>
            <div className="grid grid-cols-4 gap-4">
              {components.components.map((component) => {
                const action = getComponentAction(component.id);
                return (
                  <div
                    key={component.id}
                    className={`p-4 rounded-lg border-2 ${
                      selectedComponent === component.id ? 'border-primary' : 'border-border'
                    } cursor-pointer hover:border-primary/50`}
                    onClick={() => setSelectedComponent(component.id)}
                  >
                    <div className="text-sm font-medium mb-2">{component.id}</div>
                    <div className="text-xs text-muted-foreground mb-2">
                      {component.type}
                    </div>
                    {action ? (
                      <div className="text-xs">
                        <div className="font-medium">Type: {action.type}</div>
                        {action.macro && <div>Macro: {action.macro}</div>}
                        {action.layer && <div>Layer: {action.layer}</div>}
                      </div>
                    ) : (
                      <div className="text-xs text-muted-foreground">No action configured</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Editor */}
          {selectedComponent && (
            <div className="mb-6 rounded-lg border border-border bg-card p-6">
              <h3 className="font-semibold mb-4">Edit {selectedComponent}</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-2 block">Action Type</label>
                  <select
                    value={getComponentAction(selectedComponent)?.type || 'none'}
                    onChange={(e) => {
                      const newAction = {
                        type: e.target.value,
                        ...(e.target.value === 'macro' && { macro: '' }),
                        ...(e.target.value === 'layer' && { layer: '' }),
                        ...(e.target.value === 'hid' && { buttonPress: ['0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00', '0x00'] }),
                      };
                      updateComponentAction(selectedComponent, newAction);
                    }}
                    className="w-full px-3 py-2 rounded-md border border-border bg-background"
                  >
                    <option value="none">None</option>
                    <option value="hid">HID Key</option>
                    <option value="macro">Macro</option>
                    <option value="layer_switch">Layer Switch</option>
                  </select>
                </div>

                {getComponentAction(selectedComponent)?.type === 'macro' && (
                  <div>
                    <label className="text-sm font-medium mb-2 block">Macro ID</label>
                    <input
                      type="text"
                      value={getComponentAction(selectedComponent)?.macro || ''}
                      onChange={(e) => {
                        const action = getComponentAction(selectedComponent);
                        updateComponentAction(selectedComponent, { ...action, macro: e.target.value });
                      }}
                      className="w-full px-3 py-2 rounded-md border border-border bg-background"
                      placeholder="Enter macro ID"
                    />
                  </div>
                )}

                {getComponentAction(selectedComponent)?.type === 'layer_switch' && (
                  <div>
                    <label className="text-sm font-medium mb-2 block">Target Layer</label>
                    <input
                      type="text"
                      value={getComponentAction(selectedComponent)?.layer || ''}
                      onChange={(e) => {
                        const action = getComponentAction(selectedComponent);
                        updateComponentAction(selectedComponent, { ...action, layer: e.target.value });
                      }}
                      className="w-full px-3 py-2 rounded-md border border-border bg-background"
                      placeholder="Enter layer name"
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Save Button */}
          <div className="flex justify-end">
            <button
              onClick={saveKeyBindings}
              disabled={saving}
              className="px-6 py-2 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Key Bindings'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default KeyBinding;
