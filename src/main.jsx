import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);

const emitSwUpdate = (worker) => {
  if (!worker) return;
  window.dispatchEvent(new CustomEvent('lba-sw-update', { detail: { worker } }));
};

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        if (registration.waiting) {
          emitSwUpdate(registration.waiting);
        }
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (!newWorker) return;
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              emitSwUpdate(newWorker);
            }
          });
        });
      })
      .catch(() => {
        // Service worker registration failed silently in non-secure contexts
      });
  });
}
