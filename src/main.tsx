import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx'


const originalConsoleWarn = console.warn;
console.warn = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('Using maximum backoff delay')) {
    return;
  }
  if (typeof args[1] === 'string' && args[1].includes('Using maximum backoff delay')) {
    return;
  }
  originalConsoleWarn(...args);
};

const originalConsoleError = console.error;
console.error = (...args) => {
  if (typeof args[0] === 'string' && (args[0].includes('quota') || args[0].includes('resource-exhausted') || args[0].includes('Quota limit exceeded'))) {
    return; // Ignore Firebase quota errors
  }
  if (args[0] && args[0].code === 'resource-exhausted') {
    return;
  }
  if (typeof args[1] === 'string' && (args[1].includes('quota') || args[1].includes('resource-exhausted'))) {
    return;
  }
  if (args[0] && args[0].message && args[0].message.includes('Quota')) {
    return;
  }
  originalConsoleError(...args);
};
;
import './index.css';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then((reg) => {
        console.log('ServiceWorker registered successfully:', reg.scope);
      })
      .catch((err) => {
        console.warn('ServiceWorker registration failed:', err);
      });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
