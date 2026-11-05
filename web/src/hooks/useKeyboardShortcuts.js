import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export function useKeyboardShortcuts({ onOpenComposer, onToggleTheme, onShowShortcuts, onSearch, isLoggedIn, suspended = false }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (suspended || event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey || event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName) || document.querySelector('[role="dialog"][aria-modal="true"]')) return;
      const key = event.key.toLowerCase();
      const actions = {
        n: () => isLoggedIn && onOpenComposer?.(),
        h: () => navigate('/'),
        e: () => navigate('/explore'),
        b: () => isLoggedIn && navigate('/bookmarks'),
        p: () => isLoggedIn && user?.username && navigate(`/u/${user.username}`),
        t: () => onToggleTheme?.(),
        '?': () => onShowShortcuts?.(),
        '/': () => onSearch?.(),
      };
      if (actions[key]) { event.preventDefault(); actions[key](); }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [navigate, onOpenComposer, onToggleTheme, onShowShortcuts, onSearch, isLoggedIn, user?.username, suspended]);
}
export const KEYBOARD_SHORTCUTS = [
  { keys: ['N'], description: 'Buat postingan baru', requiresAuth: true },
  { keys: ['H'], description: 'Ke beranda' },
  { keys: ['E'], description: 'Ke jelajah' },
  { keys: ['/'], description: 'Cari ide, orang, atau topik' },
  { keys: ['B'], description: 'Ke postingan tersimpan', requiresAuth: true },
  { keys: ['P'], description: 'Ke profil saya', requiresAuth: true },
  { keys: ['T'], description: 'Ganti tema gelap / terang' },
  { keys: ['?'], description: 'Buka panduan pintasan' },
  { keys: ['Ctrl', 'Shift', 'P'], description: 'Buka playground tampilan' },
];
