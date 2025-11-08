import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/index.css';

// Debug: Check if electronAPI is available
console.log('[Renderer] electronAPI available:', typeof window !== 'undefined' && !!window.electronAPI);
if (typeof window !== 'undefined' && window.electronAPI) {
  console.log('[Renderer] electronAPI.macropad available:', !!window.electronAPI.macropad);
  if (window.electronAPI.macropad) {
    console.log('[Renderer] macropad methods:', Object.keys(window.electronAPI.macropad));
    console.log('[Renderer] listSerialPorts available:', typeof window.electronAPI.macropad.listSerialPorts);
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

