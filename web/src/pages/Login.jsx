import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import useFormTimer from '../hooks/useFormTimer';
import { getFingerprint } from '../utils/fingerprint';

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
      setErr(errorParam);
    }
  }, [searchParams]);

  async function submit(e) {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      const elapsed = getElapsedMs();
      const deviceId = await getFingerprint();
      const res = await login(username, password, elapsed, deviceId);
      if (res.success) {
        navigate('/');
      } else {
        setErr(res.error || 'Gagal login');
      }
    } catch (e) {
      setErr(e.response?.data?.error || 'Gagal login');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form-card" onSubmit={submit}>
      <h2>Masuk ke Anonimbuz</h2>
      <div className="field">
        <label>Username</label>
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
      </div>
      <div className="field">
        <label>Password</label>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      <button type="submit" disabled={busy}>{busy ? '...' : 'Masuk'}</button>
      {err && <div className="error">{err}</div>}
      <p className="muted" style={{ marginTop: 16 }}>
        Belum punya akun? <Link to="/register">Daftar</Link>
      </p>
    </form>
  );
}
