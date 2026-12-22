import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  try {
    if (import.meta.env.PROD) {
      registerSW({ immediate: true });
    } else {
      void navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => {
          void reg.unregister();
        });
      });
      if ('caches' in window) {
        void caches.keys().then((keys) => {
          keys
            .filter((k) => k.includes('workbox') || k.includes('precache') || k.includes('vite-pwa'))
            .forEach((k) => {
              void caches.delete(k);
            });
        });
      }
    }
  } catch {
    // Ignore SW registration failure in restricted environments
  }
}

createRoot(document.getElementById('root')!).render(<App />);
