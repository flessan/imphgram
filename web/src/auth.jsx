// web/src/auth.jsx
import { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import api from './api';
import { authClient } from './neonAuth.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const AUTH_PROVIDER_KEY = 'anomia_auth_provider';

  // Fungsi terpusat untuk handle session expired
  const handleSessionExpired = useCallback(() => {
    const provider = localStorage.getItem(AUTH_PROVIDER_KEY);
    localStorage.removeItem('anomia_token');
    localStorage.removeItem(AUTH_PROVIDER_KEY);
    if (provider === 'neon' && authClient) authClient.signOut().catch(() => {});
    setUser(null);
    setUnreadCount(0);
    if (!window.location.pathname.includes('/login')) {
      window.location.href = '/login?error=session_expired';
    }
  }, []);

  // Fetch unread count dengan polling (setiap 30 detik)
  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }

    const fetchUnreadCount = async () => {
      try {
        const res = await api.get('/notifications/unread-count');
        setUnreadCount(res.data.unreadCount || 0);
      } catch (err) {
        if (err.response?.status === 401) {
          handleSessionExpired();
        }
        console.error('Failed to fetch unread count:', err);
      }
    };

    // Fetch langsung saat user login
    fetchUnreadCount();

    // Polling setiap 30 detik
    const interval = setInterval(fetchUnreadCount, 30000);

    return () => clearInterval(interval);
  }, [user, handleSessionExpired]);

  // Load user data saat app pertama kali dibuka
  useEffect(() => {
    const provider = localStorage.getItem(AUTH_PROVIDER_KEY);
    const token = localStorage.getItem('anomia_token');

    if (provider === 'neon') {
      if (!authClient) {
        handleSessionExpired();
        setLoading(false);
        return;
      }

      api.get('/auth/neon/session')
        .then((response) => {
          if (response.data.user) setUser(response.data.user);
          else handleSessionExpired();
        })
        .catch((err) => {
          if (err.response?.status === 401 || err.response?.status === 403) {
            handleSessionExpired();
          } else {
            console.error('Failed to restore Neon Auth session:', err);
            setUser(null);
          }
        })
        .finally(() => setLoading(false));
      return;
    }

    if (!token) {
      setLoading(false);
      return;
    }

    api.get('/auth/me')
      .then((response) => setUser(response.data.user))
      .catch((err) => {
        if (err.response?.status === 401) handleSessionExpired();
        else {
          localStorage.removeItem('anomia_token');
          localStorage.removeItem(AUTH_PROVIDER_KEY);
        }
      })
      .finally(() => setLoading(false));
  }, [handleSessionExpired]);

  // Login function
  const login = useCallback(async (username, password, formTimerMs, deviceId) => {
    try {
      const r = await api.post('/auth/login', {
        username,
        password,
        _ft: formTimerMs,
        _did: deviceId
      });
      localStorage.setItem('anomia_token', r.data.token);
      localStorage.setItem(AUTH_PROVIDER_KEY, 'legacy');
      setUser(r.data.user);
      return { success: true };
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Login gagal';
      return { success: false, error: errorMessage };
    }
  }, []);

  // Register function
  const register = useCallback(async (username, password, displayName, turnstileToken, formTimerMs, deviceId) => {
    try {
      const r = await api.post('/auth/register', {
        username,
        password,
        displayName,
        turnstileToken,
        _ft: formTimerMs,
        _did: deviceId
      });
      localStorage.setItem('anomia_token', r.data.token);
      localStorage.setItem(AUTH_PROVIDER_KEY, 'legacy');
      setUser(r.data.user);
      return { success: true };
    } catch (err) {
      const errorMessage = err.response?.data?.error || 'Registrasi gagal';
      return { success: false, error: errorMessage };
    }
  }, []);

  // Logout function
  const logout = useCallback(() => {
    const provider = localStorage.getItem(AUTH_PROVIDER_KEY);
    localStorage.removeItem('anomia_token');
    localStorage.removeItem(AUTH_PROVIDER_KEY);
    setUser(null);
    setUnreadCount(0);
    if (provider === 'neon' && authClient) authClient.signOut().catch(() => {});
  }, []);

  const completeNeonLogin = useCallback((nextUser) => {
    localStorage.removeItem('anomia_token');
    localStorage.setItem(AUTH_PROVIDER_KEY, 'neon');
    setUser(nextUser);
    setUnreadCount(0);
  }, []);

  // Update user data (untuk edit profil)
  const updateUser = useCallback((newUserData) => {
    setUser(prev => ({ ...prev, ...newUserData }));
  }, []);

  // Memoised so consumers only re-render when auth state actually changes.
  // An unstable context value makes effects that depend on `setUnreadCount`
  // re-run on every render.
  const contextValue = useMemo(() => ({
    user,
    setUser: updateUser,
    login,
    register,
    logout,
    completeNeonLogin,
    loading,
    unreadCount,
    setUnreadCount,
  }), [user, updateUser, login, register, logout, completeNeonLogin, loading, unreadCount]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};