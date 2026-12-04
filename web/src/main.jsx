// web/src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './auth.jsx';
import { FeatureFlagProvider } from './context/FeatureFlagContext.jsx';
import { SnackbarProvider } from './components/Snackbar.jsx';
import './styles.css';
import './design-system.css';
import './imphgram.css';
import api from './api.js';
import { auditAllEndpoints } from './utils/apiAudit.js';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { bootPlayground } from './utils/playground.js';
import { registerSW } from 'virtual:pwa-register';

bootPlayground();

// Let the HTML shell hide its splash only after React has committed a UI.
function AppReadySignal() {
  React.useEffect(() => {
    window.dispatchEvent(new Event('imphgram:app-ready'));
  }, []);
  return null;
}

// Remove cache buckets left by the previous hand-written cache-first worker.
// The current Workbox worker owns its own versioned caches.
if ('caches' in window) {
  window.caches.keys()
    .then((names) => Promise.all(
      names
        .filter((name) => ['anonimbuz-v2', 'image-cache', 'api-posts-cache'].includes(name))
        .map((name) => window.caches.delete(name)),
    ))
    .catch(() => {});
}

let applyServiceWorkerUpdate;
applyServiceWorkerUpdate = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('imphgram:update-ready', {
      detail: { update: () => applyServiceWorkerUpdate?.(true) },
    }));
  },
});

window.api = api;
window.auditAPI = auditAllEndpoints;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppReadySignal />
    <ErrorBoundary>
      <BrowserRouter>
        <FeatureFlagProvider>
          <SnackbarProvider>
            <AuthProvider>
              <App />
            </AuthProvider>
          </SnackbarProvider>
        </FeatureFlagProvider>
      </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
); 
