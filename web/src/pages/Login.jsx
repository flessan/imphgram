import { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import useFormTimer from '../hooks/useFormTimer';
import AuthLayout from '../components/AuthLayout.jsx';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faGoogle } from '@fortawesome/free-brands-svg-icons';
import { authClient } from '../neonAuth.js';
import { IconAlert, IconEye, IconEyeSlash } from '../components/Icons.jsx';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const { getElapsedMs } = useFormTimer();
  useEffect(() => { const errorParam = searchParams.get('error'); if (errorParam) setErr(errorParam); }, [searchParams]);
  async function signInWithGoogle() {
    if (!authClient) {
      setErr('Login Google belum dikonfigurasi untuk deployment ini.');
      return;
    }
    setErr('');
    setBusy(true);
    try {
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}/auth/callback`,
      });
      if (result.error) throw result.error;
    } catch (error) {
      setErr(error.message || 'Tidak dapat memulai login Google. Coba lagi.');
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault(); setErr(''); setBusy(true); navigator.vibrate?.(10);
    try {
      const deviceId = await import('../utils/fingerprint.js')
        .then(({ getFingerprint }) => getFingerprint())
        .catch(() => null);
      const result = await login(username.trim(), password, getElapsedMs(), deviceId);
      if (result.success) { navigator.vibrate?.([10, 50, 10]); navigate('/'); }
      else { setErr(result.error || 'Username atau password tidak sesuai.'); navigator.vibrate?.([50, 30, 50]); }
    } catch (error) { setErr(error.response?.data?.error || 'Tidak dapat terhubung. Periksa koneksi lalu coba lagi.'); navigator.vibrate?.([50, 30, 50]); }
    finally { setBusy(false); }
  }
  return <AuthLayout title="Selamat datang kembali" subtitle="Masuk untuk melanjutkan percakapan." footer={<>Belum punya akun? <Link to="/register">Daftar sekarang</Link></>}>
    <form onSubmit={submit} className="auth-form" aria-busy={busy}>
      <div className="field"><label htmlFor="login-username">Username</label><input id="login-username" value={username} onChange={(event) => setUsername(event.target.value)} autoFocus placeholder="username_anda" autoComplete="username" required disabled={busy}/></div>
      <div className="field"><label htmlFor="login-password">Password</label><div className="input-with-action"><input id="login-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Password Anda" autoComplete="current-password" required disabled={busy}/><button type="button" className="icon-button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={showPassword}>{showPassword ? <IconEyeSlash size={16}/> : <IconEye size={16}/>}</button></div></div>
      {err && <div className="inline-alert error" role="alert"><IconAlert size={16}/><span>{err}</span></div>}
      <button type="submit" className="btn-filled auth-submit" disabled={busy || !username.trim() || !password}>{busy ? <span className="spinner"/> : null}{busy ? 'Memproses…' : 'Masuk'}</button>
    </form>
    {authClient && <>
      <div className="auth-divider"><span>atau</span></div>
      <button type="button" className="btn-outlined auth-submit auth-google-button" onClick={signInWithGoogle} disabled={busy}>
        <FontAwesomeIcon icon={faGoogle} aria-hidden="true" />
        {busy ? 'Menghubungkan…' : 'Lanjutkan dengan Google'}
      </button>
    </>}
  </AuthLayout>;
}
