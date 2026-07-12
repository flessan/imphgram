import React, { createContext, useContext, useState, useCallback } from 'react';

/**
 * Snackbar Context — Material Design 3
 * Global toast/notification system
 */
const SnackbarContext = createContext(null);

export function SnackbarProvider({ children }) {
  const [snackbar, setSnackbar] = useState(null);

  const showSnackbar = useCallback((message, action = null, duration = 3000) => {
    setSnackbar({ message, action, id: Date.now() });
    if (duration > 0) {
      setTimeout(() => {
        setSnackbar(null);
      }, duration);
    }
  }, []);

  const hideSnackbar = useCallback(() => {
    setSnackbar(null);
  }, []);

  return (
    <SnackbarContext.Provider value={{ showSnackbar, hideSnackbar }}>
      {children}
      {snackbar && (
        <div className="snackbar" key={snackbar.id}>
          <span style={{ flex: 1 }}>{snackbar.message}</span>
          {snackbar.action && (
            <button
              className="snackbar-action"
              onClick={() => {
                snackbar.action.onClick?.();
                hideSnackbar();
              }}
            >
              {snackbar.action.label}
            </button>
          )}
        </div>
      )}
    </SnackbarContext.Provider>
  );
}

export function useSnackbar() {
  const context = useContext(SnackbarContext);
  if (!context) {
    throw new Error('useSnackbar must be used within SnackbarProvider');
  }
  return context;
}
