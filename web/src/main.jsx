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
