import { useState, useEffect } from 'react';
import { useAppStore } from '../../store/appStore';
import type { Macro, MacroCommand } from '../../../shared/types/macropad';

function Macros() {
  const { selectedDevice } = useAppStore();
  const [macros, setMacros] = useState<Macro[]>([]);
  const [selectedMacro, setSelectedMacro] = useState<Macro | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [editedContent, setEditedContent] = useState('');

  // Serial communication will be handled via device connection
  // For now, we'll use device ID when serial communication is implemented

  useEffect(() => {
    if (selectedDevice?.id === 'mp-01') {
      loadMacros();
    }
  }, [selectedDevice]);

  const loadMacros = async () => {
    if (!window.electronAPI?.macropad) {
      setError('Electron API not available - using development mode');
      // Show placeholder data for development
      setMacros([
        { id: 'example-macro', name: 'Example Macro', description: 'This is a placeholder', commands: [] },
      ]);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // TODO: Replace with serial communication using device ID
      const result = await window.electronAPI.macropad.getMacros(selectedDevice?.id || '');
      if (result.success) {
        setMacros(result.macros);
        if (result.macros.length > 0 && !selectedMacro) {
          setSelectedMacro(result.macros[0]);
        }
      } else {
        setError(result.error || 'Failed to load macros');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const loadMacro = async (macroId: string) => {
    if (!window.electronAPI?.macropad) return;

    setLoading(true);
    setError(null);

    try {
      // TODO: Replace with serial communication using device ID
      const result = await window.electronAPI.macropad.getMacro(selectedDevice?.id || '', macroId);
      if (result.success && result.macro) {
        setSelectedMacro(result.macro);
        setEditedContent(JSON.stringify(result.macro, null, 2));
      } else {
        setError(result.error || 'Failed to load macro');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const saveMacro = async () => {
    if (!window.electronAPI?.macropad || !selectedMacro) {
      setError('Electron API not available');
      return;
    }

    try {
      let macroToSave: Macro;
      if (editing) {
        // Parse edited JSON
        macroToSave = JSON.parse(editedContent);
      } else {
        macroToSave = selectedMacro;
      }

      // TODO: Replace with serial communication using device ID
      const result = await window.electronAPI.macropad.saveMacro(selectedDevice?.id || '', macroToSave);
      if (result.success) {
        setEditing(false);
        await loadMacros();
      } else {
        setError(result.error || 'Failed to save macro');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid JSON format');
    }
  };

  const deleteMacro = async (macroId: string) => {
    if (!window.electronAPI?.macropad || !confirm('Are you sure you want to delete this macro?')) return;

    try {
      // TODO: Replace with serial communication using device ID
      const result = await window.electronAPI.macropad.deleteMacro(selectedDevice?.id || '', macroId);
      if (result.success) {
        await loadMacros();
        setSelectedMacro(null);
      } else {
        setError(result.error || 'Failed to delete macro');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    }
  };

  const createNewMacro = () => {
    const newMacro: Macro = {
      id: `macro_${Date.now()}`,
      name: 'New Macro',
      description: '',
      commands: [],
    };
    setSelectedMacro(newMacro);
    setEditedContent(JSON.stringify(newMacro, null, 2));
    setEditing(true);
  };

  return (
    <div className="flex flex-1 flex-col overflow-auto">

      {error && (
        <div className="mb-4 rounded-md bg-destructive/10 border border-destructive/20 p-3">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      <div className="flex flex-1 gap-6 min-h-0">
        {/* Macros List */}
        <div className="w-64 flex-shrink-0 rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold">Macros</h2>
            <button
              onClick={createNewMacro}
              className="px-2 py-1 text-xs rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
            >
              + New
            </button>
          </div>

          {loading && macros.length === 0 ? (
            <div className="text-sm text-muted-foreground">Loading...</div>
          ) : macros.length === 0 ? (
            <div className="text-sm text-muted-foreground">No macros found</div>
          ) : (
            <div className="space-y-2">
              {macros.map((macro) => (
                <div
                  key={macro.id}
                  className={`p-2 rounded-md cursor-pointer text-sm ${
                    selectedMacro?.id === macro.id
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted'
                  }`}
                  onClick={() => loadMacro(macro.id)}
                >
                  <div className="font-medium">{macro.name}</div>
                  {macro.description && (
                    <div className="text-xs opacity-75 mt-1">{macro.description}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Macro Editor */}
        <div className="flex-1 flex flex-col rounded-lg border border-border bg-card p-6 min-h-0">
          {selectedMacro ? (
            <>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-lg font-semibold">{selectedMacro.name}</h2>
                  {selectedMacro.description && (
                    <p className="text-sm text-muted-foreground mt-1">{selectedMacro.description}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {editing ? (
                    <>
                      <button
                        onClick={saveMacro}
                        className="px-3 py-1.5 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => {
                          setEditing(false);
                          setEditedContent(JSON.stringify(selectedMacro, null, 2));
                        }}
                        className="px-3 py-1.5 text-sm rounded-md bg-muted hover:bg-muted/80"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => setEditing(true)}
                        className="px-3 py-1.5 text-sm rounded-md bg-primary text-primary-foreground hover:bg-primary/90"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => selectedMacro && deleteMacro(selectedMacro.id)}
                        className="px-3 py-1.5 text-sm rounded-md bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>

              {editing ? (
                <textarea
                  value={editedContent}
                  onChange={(e) => setEditedContent(e.target.value)}
                  className="flex-1 font-mono text-sm p-4 rounded-md border border-border bg-background resize-none"
                  style={{ minHeight: '400px' }}
                />
              ) : (
                <div className="flex-1 overflow-auto">
                  <div className="mb-4">
                    <h3 className="font-semibold mb-2">Commands ({selectedMacro.commands.length})</h3>
                    <div className="space-y-2">
                      {selectedMacro.commands.length === 0 ? (
                        <div className="text-sm text-muted-foreground">No commands defined</div>
                      ) : (
                        selectedMacro.commands.map((cmd, idx) => (
                          <div key={idx} className="p-3 rounded-md bg-muted/50 border border-border">
                            <div className="font-medium text-sm">{cmd.type}</div>
                            <pre className="text-xs mt-1 text-muted-foreground">
                              {JSON.stringify(cmd.data, null, 2)}
                            </pre>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              Select a macro to view or edit
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Macros;
