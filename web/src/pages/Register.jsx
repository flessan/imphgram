import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Turnstile } from '@marsidev/react-turnstile';
import useFormTimer from '../hooks/useFormTimer';
import AuthLayout from '../components/AuthLayout.jsx';
import { IconAlert, IconEye, IconEyeSlash, IconCheck } from '../components/Icons.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState('');
  const { getElapsedMs } = useFormTimer();
  const usernameValid = /^[A-Za-z0-9_]{3,20}$/.test(username);
  const passwordValid = password.length >= 8;
  async function submit(event) {
    event.preventDefault(); setErr('');
    if (!usernameValid || !passwordValid) { setErr('Periksa username dan password Anda.'); return; }
    if (!turnstileToken) { setErr('Selesaikan verifikasi keamanan terlebih dahulu.'); return; }
    setBusy(true); navigator.vibrate?.(10);
    try {
      const deviceId = await import('../utils/fingerprint.js')
        .then(({ getFingerprint }) => getFingerprint())
        .catch(() => null);
      const result = await register(username, password, displayName.trim() || username, turnstileToken, getElapsedMs(), deviceId);
      if (result.success) { navigator.vibrate?.([10, 50, 10]); navigate('/'); }
      else { setErr(result.error || 'Pendaftaran gagal. Coba lagi.'); navigator.vibrate?.([50, 30, 50]); }
    } catch (error) { setErr(error.response?.data?.error || 'Tidak dapat terhubung. Periksa koneksi lalu coba lagi.'); navigator.vibrate?.([50, 30, 50]); }
    finally { setBusy(false); }
  }
  return <AuthLayout title="Buat akun IMPHGRAM" subtitle="Satu langkah menuju percakapan yang bermakna." footer={<>Sudah punya akun? <Link to="/login">Masuk di sini</Link></>}>
    <form onSubmit={submit} className="auth-form" aria-busy={busy}>
      <div className="field"><label htmlFor="register-username">Username</label><input id="register-username" value={username} onChange={(event) => setUsername(event.target.value.replace(/\s/g, ''))} autoFocus placeholder="3–20 karakter, huruf/angka/_" autoComplete="username" required aria-describedby="username-hint" disabled={busy}/><span id="username-hint" className={`field-hint ${username && usernameValid ? 'is-valid' : ''}`}>{username && usernameValid ? <IconCheck size={12}/> : null}Huruf, angka, atau underscore; tanpa spasi.</span></div>
      <div className="field"><label htmlFor="register-display">Nama tampilan <span className="optional">opsional</span></label><input id="register-display" value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Nama yang dilihat anggota lain" autoComplete="name" maxLength={50} disabled={busy}/></div>
      <div className="field"><label htmlFor="register-password">Password</label><div className="input-with-action"><input id="register-password" type={showPassword ? 'text' : 'password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Minimal 8 karakter" autoComplete="new-password" required minLength={8} aria-describedby="password-hint" disabled={busy}/><button type="button" className="icon-button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'} aria-pressed={showPassword}>{showPassword ? <IconEyeSlash size={16}/> : <IconEye size={16}/>}</button></div><span id="password-hint" className={`field-hint ${passwordValid ? 'is-valid' : ''}`}>{passwordValid ? <IconCheck size={12}/> : null}{passwordValid ? 'Panjang password sudah cukup.' : 'Gunakan minimal 8 karakter.'}</span></div>
      <div className="auth-verification"><Turnstile siteKey="0x4AAAAAADptq3u1zNIT7v01" onSuccess={setTurnstileToken} onExpire={() => setTurnstileToken('')} onError={() => setErr('Verifikasi keamanan gagal dimuat. Periksa koneksi atau blokir pelacak, lalu coba lagi.')}/></div>
      {err && <div className="inline-alert error" role="alert"><IconAlert size={16}/><span>{err}</span></div>}
      <button type="submit" className="btn-filled auth-submit" disabled={busy || !turnstileToken || !usernameValid || !passwordValid}>{busy ? <span className="spinner"/> : null}{busy ? 'Memproses…' : 'Buat akun'}</button>
      <p className="auth-terms">Dengan mendaftar, Anda setuju menjaga komunitas tetap aman dan saling menghormati.</p>
    </form>
  </AuthLayout>;
}
