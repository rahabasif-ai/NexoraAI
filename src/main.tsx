import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.DEV) {
    const hadDevSwController = Boolean(
      navigator.serviceWorker.controller?.scriptURL?.includes('dev-sw.js')
    );
    void navigator.serviceWorker
      .getRegistrations()
      .then(async (registrations) => {
        let unregisteredAny = false;
        for (const reg of registrations) {
          const scriptUrl =
            reg.active?.scriptURL ||
            reg.waiting?.scriptURL ||
            reg.installing?.scriptURL ||
            '';
          if (scriptUrl.includes('dev-sw.js')) {
            const didUnregister = await reg.unregister();
            if (didUnregister) {
              unregisteredAny = true;
            }
          }
        }
        if (unregisteredAny && hadDevSwController) {
          try {
            if (!window.sessionStorage.getItem('nexora-dev-sw-cleaned')) {
              window.sessionStorage.setItem('nexora-dev-sw-cleaned', '1');
              window.location.reload();
            }
          } catch {
            // ignore sessionStorage errors
          }
        }
      })
      .catch(() => {});
  } else {
    void import('virtual:pwa-register')
      .then(({registerSW}) => {
        registerSW({
          immediate: true,
          onRegisteredSW(_swUrl, registration) {
            if (!registration) return;
            window.setInterval(() => {
              if (navigator.onLine) {
                void registration.update().catch(() => {});
              }
            }, 60 * 60 * 1000);
          },
        });
      })
      .catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(<App />);
