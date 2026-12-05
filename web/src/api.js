// web/src/api.js
import axios from 'axios';
import { authClient } from './neonAuth.js';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(async (config) => {
  const existingAuthorization = config.headers?.Authorization || config.headers?.authorization;
  if (existingAuthorization) return config;

  const provider = localStorage.getItem('anomia_auth_provider');
  if (provider === 'neon' && authClient) {
    try {
      const { data, error } = await authClient.token();
      if (!error && data?.token) {
        config.headers.Authorization = `Bearer ${data.token}`;
      }
    } catch (error) {
      if (import.meta.env.DEV) console.warn('Could not refresh Neon Auth token:', error);
    }
  } else {
    const token = localStorage.getItem('anomia_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }

  // ➕ LOGGING UNTUK DEBUG
  if (import.meta.env.DEV) {
    console.log(`📤 API Request: ${config.method?.toUpperCase()} ${config.url}`);
  }

  return config;
});

api.interceptors.response.use(
  (response) => {
    // ➕ LOGGING UNTUK DEBUG
    if (import.meta.env.DEV) {
      console.log(`✅ API Response: ${response.config.method?.toUpperCase()} ${response.config.url} → ${response.status}`);
    }
    return response;
  },
  (error) => {
    if (error.config?.skipAuthErrorHandling) return Promise.reject(error);

    // ➕ LOGGING ERROR YANG LEBIH DETAIL
    if (import.meta.env.DEV) {
      console.error(`❌ API Error: ${error.config?.method?.toUpperCase()} ${error.config?.url}`);
      console.error(`   Status: ${error.response?.status}`);
      console.error(`   Data:`, error.response?.data);
    }

    // Handle 401
    if (error.response?.status === 401) {
      const provider = localStorage.getItem('anomia_auth_provider');
      localStorage.removeItem('anomia_token');
      localStorage.removeItem('anomia_auth_provider');
      if (provider === 'neon' && authClient) authClient.signOut().catch(() => {});
      if (!window.location.pathname.includes('/login')) {
        window.location.href = '/login?error=session_expired';
      }
    }

    // Handle 403
    if (error.response?.status === 403) {
      const errorMessage = error.response.data?.error || '';
      if (errorMessage.includes('ditangguhkan') || errorMessage.includes('suspended')) {
        const provider = localStorage.getItem('anomia_auth_provider');
        localStorage.removeItem('anomia_token');
        localStorage.removeItem('anomia_auth_provider');
        if (provider === 'neon' && authClient) authClient.signOut().catch(() => {});
        window.location.href = `/login?error=${encodeURIComponent(errorMessage)}`;
      }
    }

    // Handle 404 - Tampilkan pesan yang lebih jelas
    if (error.response?.status === 404) {
      console.warn(`⚠️  Endpoint not found: ${error.config?.url}`);
      console.warn(`   Ini berarti backend belum mengimplementasikan endpoint ini.`);
    }

    return Promise.reject(error);
  }
);

export default api;