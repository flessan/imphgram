import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import useFormTimer from '../hooks/useFormTimer';
import { getFingerprint } from '../utils/fingerprint';
import anonLogo from '../assets/images/anon.svg';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const { getElapsedMs } = useFormTimer();

  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) {
      setErr(decodeURIComponent(errorParam));
    }
  }, [searchParams]);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    navigator.vibrate?.(10);
    try {
      const elapsed = getElapsedMs();
      const deviceId = await getFingerprint();
      const res = await login(username, password, elapsed, deviceId);
      if (res.success) {
        navigator.vibrate?.([10, 50, 10]);
        navigate('/');
      } else {
        setErr(res.error || 'Gagal login');
        navigator.vibrate?.([50, 30, 50]);
      }
    } catch (e) {
      setErr(e.response?.data?.error || 'Gagal login');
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
          background: 'var(--md-primary-container)',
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
          Selamat Datang
        </h1>
        <p style={{
          fontSize: 14,
          color: 'var(--md-on-surface-variant)',
          lineHeight: 1.5,
        }}>
          Masuk untuk melanjutkan ke Anonimbuz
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
            placeholder="Masukkan username"
            autoComplete="username"
          />
        </div>
        <div className="field">
          <label>Password</label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Masukkan password"
            autoComplete="current-password"
          />
        </div>

        {err && (
          <div className="error" style={{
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

        <button type="submit" disabled={busy} style={{
          width: '100%',
          padding: 14,
          background: busy ? 'var(--md-surface-variant)' : 'var(--md-primary)',
          color: 'var(--md-on-primary)',
          border: 'none',
          borderRadius: 'var(--md-shape-full)',
          fontSize: 16,
          fontWeight: 500,
          cursor: busy ? 'not-allowed' : 'pointer',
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
            'Masuk'
          )}
        </button>

        <p style={{
          textAlign: 'center',
          marginTop: 20,
          fontSize: 14,
          color: 'var(--md-on-surface-variant)',
        }}>
          Belum punya akun?{' '}
          <Link to="/register" style={{
            color: 'var(--md-primary)',
            fontWeight: 600,
          }}>
            Daftar sekarang
          </Link>
        </p>
      </form>
    </div>
  );
}
