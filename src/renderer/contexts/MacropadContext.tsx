import { createContext, useContext, ReactNode } from 'react';

interface MacropadContextValue {
  pendingChangesCount: number;
  saveConfig: () => Promise<void>;
  saving: boolean;
}

const MacropadContext = createContext<MacropadContextValue | null>(null);

export function MacropadProvider({ 
  children, 
  pendingChangesCount, 
  saveConfig, 
  saving 
}: { 
  children: ReactNode;
  pendingChangesCount: number;
  saveConfig: () => Promise<void>;
  saving: boolean;
}) {
  return (
    <MacropadContext.Provider value={{ pendingChangesCount, saveConfig, saving }}>
      {children}
    </MacropadContext.Provider>
  );
}

export function useMacropadContext() {
  const context = useContext(MacropadContext);
  if (!context) {
    return { pendingChangesCount: 0, saveConfig: async () => {}, saving: false };
  }
  return context;
}

