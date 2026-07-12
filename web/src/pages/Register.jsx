// web/src/pages/Register.jsx

import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Turnstile } from '@marsidev/react-turnstile';
import useFormTimer from '../hooks/useFormTimer';
import { getFingerprint } from '../utils/fingerprint';
import anonLogo from '../assets/images/anon.svg';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const { getElapsedMs } = useFormTimer();

  async function submit(e) {
    e.preventDefault();
    setErr('');

    if (!turnstileToken) {
      setErr('Selesaikan verifikasi keamanan terlebih dahulu.');
      return;
    }

    setBusy(true);
    navigator.vibrate?.(10);
    try {
      const elapsed = getElapsedMs();
      const deviceId = await getFingerprint();
      const result = await register(username, password, displayName || username, turnstileToken, elapsed, deviceId);

      if (result.success) {
        navigator.vibrate?.([10, 50, 10]);
        navigate('/');
      } else {
        setErr(result.error || 'Gagal mendaftar');
        navigator.vibrate?.([50, 30, 50]);
      }
    } catch (e) {
      setErr(e.response?.data?.error || 'Gagal mendaftar');
      navigator.vibrate?.([50, 30, 50]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{
      minHeight: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '24px 16px',
    }}>
      {/* Logo & Header */}
      <div style={{
        textAlign: 'center',
        marginBottom: 32,
        animation: 'page-enter 0.4s cubic-bezier(0.05, 0.7, 0.1, 1)',
      }}>
        <div style={{
          width: 72,
          height: 72,
          borderRadius: 20,
          background: 'var(--md-tertiary-container)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 16px',
          boxShadow: 'var(--md-elevation-2)',
        }}>
          <img src={anonLogo} alt="Anonimbuz" style={{ width: 40, height: 40 }} />
        </div>
        <h1 style={{
          fontSize: 28,
          fontWeight: 700,
          color: 'var(--md-on-surface)',
          marginBottom: 8,
        }}>
          Buat Akun Baru
        </h1>
        <p style={{
          fontSize: 14,
          color: 'var(--md-on-surface-variant)',
          lineHeight: 1.5,
        }}>
          Bergabung dengan komunitas Anonimbuz
        </p>
      </div>

      {/* Form */}
      <form
        className="form-card"
        onSubmit={submit}
        style={{
          width: '100%',
          maxWidth: 400,
          animation: 'page-enter 0.4s cubic-bezier(0.05, 0.7, 0.1, 1) 0.1s both',
        }}
      >
        <div className="field">
          <label>Username</label>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
            placeholder="3-20 karakter, huruf/angka/_"
            autoComplete="username"
          />
          <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
            3-20 karakter, huruf, angka, atau underscore
          </span>
        </div>
        <div className="field">
          <label>Nama Tampilan</label>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Nama yang ditampilkan (opsional)"
          />
        </div>
        <div className="field">
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimal 8 karakter"
            autoComplete="new-password"
          />
          <span style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
            Minimal 8 karakter
          </span>
        </div>

        <div className="field" style={{ marginBottom: 16, marginTop: 8 }}>
          <Turnstile
            siteKey="0x4AAAAAADptq3u1zNIT7v01"
            onSuccess={(token) => setTurnstileToken(token)}
            onExpire={() => setTurnstileToken('')}
            onError={() => setErr('Gagal memuat sistem keamanan.')}
          />
        </div>

        {err && (
          <div style={{
            background: 'var(--md-error-container)',
            color: 'var(--md-on-error-container)',
            padding: '12px 16px',
            borderRadius: 'var(--md-shape-sm)',
            fontSize: 14,
            marginBottom: 16,
          }}>
            {err}
          </div>
        )}

        <button type="submit" disabled={busy || !turnstileToken} style={{
          width: '100%',
          padding: 14,
          background: (busy || !turnstileToken) ? 'var(--md-surface-variant)' : 'var(--md-primary)',
          color: 'var(--md-on-primary)',
          border: 'none',
          borderRadius: 'var(--md-shape-full)',
          fontSize: 16,
          fontWeight: 500,
          cursor: (busy || !turnstileToken) ? 'not-allowed' : 'pointer',
          minHeight: 48,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          transition: 'all 0.2s ease',
        }}>
          {busy ? (
            <>
              <div className="ptr-spinner" style={{ width: 20, height: 20, borderWidth: 2 }}></div>
              <span>Memproses...</span>
            </>
          ) : (
            'Daftar'
          )}
        </button>

        <p style={{
          textAlign: 'center',
          marginTop: 20,
          fontSize: 14,
          color: 'var(--md-on-surface-variant)',
        }}>
          Sudah punya akun?{' '}
          <Link to="/login" style={{
            color: 'var(--md-primary)',
            fontWeight: 600,
          }}>
            Masuk di sini
          </Link>
        </p>
      </form>
    </div>
  );
}
