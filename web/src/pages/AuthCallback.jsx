// web/src/pages/AuthCallback.jsx
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout.jsx';
import { useAuth } from '../auth.jsx';
import api from '../api.js';
import { authClient } from '../neonAuth.js';
import { IconAlert } from '../components/Icons.jsx';

export default function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { completeNeonLogin } = useAuth();
  const started = useRef(false);
  const [status, setStatus] = useState('Memverifikasi sesi Google…');
  const [error, setError] = useState('');
  const [needsProfile, setNeedsProfile] = useState(false);
  const [neonToken, setNeonToken] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);

  const linkMode = searchParams.get('link') === '1';

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    async function finishOAuth() {
      try {
        if (!authClient) {
          throw new Error('Konfigurasi Neon Auth belum tersedia pada aplikasi ini.');
        }

        const sessionResult = await authClient.getSession();
        if (sessionResult.error || !sessionResult.data?.user) {
          throw new Error('Sesi Google tidak ditemukan. Silakan ulangi proses masuk.');
        }

        const tokenResult = await authClient.token();
        const token = tokenResult.data?.token;
        if (tokenResult.error || !token) {
          throw new Error('Token sesi tidak berhasil diterbitkan. Silakan coba lagi.');
        }
        setNeonToken(token);

        const headers = { Authorization: `Bearer ${token}` };

        if (linkMode) {
          const legacyToken = localStorage.getItem('anomia_token');
          if (!legacyToken) {
            throw new Error('Sesi akun lama tidak ditemukan. Masuk kembali ke akun IMPHGRAM lalu hubungkan Google dari Pengaturan.');
          }

          const response = await api.post('/auth/neon/link', {}, {
            headers: { ...headers, 'X-App-Token': legacyToken },
            skipAuthErrorHandling: true,
          });
          completeNeonLogin(response.data.user);
          navigate('/', { replace: true });
          return;
        }

        const response = await api.get('/auth/neon/session', {
          headers,
          skipAuthErrorHandling: true,
        });

        if (response.data.user) {
          completeNeonLogin(response.data.user);
          navigate('/', { replace: true });
          return;
        }

        if (response.data.needsProfile) {
          setNeedsProfile(true);
          setStatus('Buat profil IMPHGRAM');
        } else {
          throw new Error('Respons sesi tidak dikenali. Silakan coba masuk kembali.');
        }
      } catch (cause) {
        setError(cause.response?.data?.error || cause.message || 'Google login gagal. Silakan coba lagi.');
      }
    }

    finishOAuth();
  }, [completeNeonLogin, linkMode, navigate]);

  async function createProfile(event) {
    event.preventDefault();
    setError('');

    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(cleanUsername)) {
      setError('Username harus 3–20 karakter dan hanya berisi huruf, angka, atau underscore.');
      return;
    }

    setBusy(true);
    try {
      const response = await api.post('/auth/neon/complete', {
        username: cleanUsername,
        displayName: displayName.trim() || cleanUsername,
      }, {
        headers: { Authorization: `Bearer ${neonToken}` },
        skipAuthErrorHandling: true,
      });
      completeNeonLogin(response.data.user);
      navigate('/', { replace: true });
    } catch (cause) {
      setError(cause.response?.data?.error || 'Profil belum berhasil dibuat. Silakan coba lagi.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title={needsProfile ? 'Lengkapi profil IMPHGRAM' : 'Menyiapkan akun'}
      subtitle={needsProfile
        ? 'Pilih identitas publik yang ingin digunakan di komunitas.'
        : status}
      footer={<>Kembali ke <Link to="/login">halaman masuk</Link></>}
    >
      {needsProfile ? (
        <form className="auth-form" onSubmit={createProfile} aria-busy={busy}>
          <div className="field">
            <label htmlFor="neon-username">Username</label>
            <input
              id="neon-username"
              value={username}
              onChange={(event) => setUsername(event.target.value.replace(/\s/g, ''))}
              placeholder="username_anda"
              autoComplete="username"
              minLength={3}
              maxLength={20}
              required
              disabled={busy}
            />
            <span className="field-hint">Nama ini akan terlihat di profil dan diskusi Anda.</span>
          </div>
          <div className="field">
            <label htmlFor="neon-display-name">Nama tampilan <span className="optional">opsional</span></label>
            <input
              id="neon-display-name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="Nama publik Anda"
              maxLength={50}
              disabled={busy}
            />
            <span className="field-hint">Nama Google dan alamat email tidak otomatis ditampilkan.</span>
          </div>
          {error && <div className="inline-alert error" role="alert"><IconAlert size={16}/><span>{error}</span></div>}
          <button className="btn-filled auth-submit" type="submit" disabled={busy || !username.trim()}>
            {busy ? 'Membuat profil…' : 'Buat profil'}
          </button>
        </form>
      ) : (
        <div className="auth-form" aria-live="polite">
          {error ? (
            <div className="inline-alert error" role="alert"><IconAlert size={16}/><span>{error}</span></div>
          ) : (
            <p className="field-hint">{status}</p>
          )}
          <Link to="/login" className="btn-outlined auth-submit">Kembali ke login</Link>
        </div>
      )}
    </AuthLayout>
  );
}
