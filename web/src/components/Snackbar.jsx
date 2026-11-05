import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { IconCheck, IconClose, IconAlert } from './Icons.jsx';
const SnackbarContext = createContext(null);
export function SnackbarProvider({ children }) {
  const [snackbar, setSnackbar] = useState(null);
  const timer = useRef(null);
  const hideSnackbar = useCallback(() => { clearTimeout(timer.current); setSnackbar(null); }, []);
  const showSnackbar = useCallback((message, action = null, duration = 4500) => {
    clearTimeout(timer.current);
    setSnackbar({ message, action, id: Date.now(), error: action?.error === true });
    if (duration > 0) timer.current = setTimeout(() => setSnackbar(null), duration);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return <SnackbarContext.Provider value={{ showSnackbar, hideSnackbar }}>{children}{snackbar && <div className="snackbar" key={snackbar.id} role={snackbar.error ? 'alert' : 'status'} aria-live={snackbar.error ? 'assertive' : 'polite'}>{snackbar.error ? <IconAlert size={17}/> : <IconCheck size={17}/>}<span className="snackbar-message">{snackbar.message}</span>{snackbar.action?.label && <button type="button" className="snackbar-action" onClick={() => { snackbar.action.onClick?.(); hideSnackbar(); }}>{snackbar.action.label}</button>}<button type="button" className="snackbar-close" onClick={hideSnackbar} aria-label="Tutup pemberitahuan"><IconClose size={14}/></button></div>}</SnackbarContext.Provider>;
}
export function useSnackbar() { const context = useContext(SnackbarContext); if (!context) throw new Error('useSnackbar must be used within SnackbarProvider'); return context; }
