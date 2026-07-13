import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { IconBack } from '../components/Icons.jsx';

export default function Settings({ theme, toggleTheme, accentIndex, setAccent, presets, onOpenShortcuts }) {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  const avatarRef = useRef(null);
  const bannerRef = useRef(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      setBio(user.bio || '');
    }
  }, [user]);

  async function saveProfile(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setMsg('');
    try {
      const res = await api.patch('/users/me', { displayName, bio });
      setUser(res.data.user);
      setMsg('Profil berhasil diperbarui');
      setTimeout(() => setMsg(''), 3000);
    } catch (error) {
      setErr(error.response?.data?.error || 'Gagal menyimpan');
    } finally {
      setBusy(false);
    }
  }

  async function uploadAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setErr('Ukuran file maks 5MB'); return; }

    setBusy(true);
    setErr('');
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/users/me/avatar', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setUser(res.data.user);
      setMsg('Avatar berhasil diunggah');
      setTimeout(() => setMsg(''), 3000);
    } catch (error) {
      setErr(error.response?.data?.error || 'Gagal upload');
    } finally {
      setBusy(false);
    }
  }

  async function uploadBanner(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { setErr('Ukuran file maks 5MB'); return; }

    setBusy(true);
    setErr('');
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await api.post('/users/me/banner', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setUser(res.data.user);
      setMsg('Banner berhasil diunggah');
      setTimeout(() => setMsg(''), 3000);
    } catch (error) {
      setErr(error.response?.data?.error || 'Gagal upload');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    if (!deleteConfirm) { setDeleteConfirm(true); return; }
    try {
      await api.delete('/users/me');
      logout();
      navigate('/login', { replace: true });
    } catch (error) {
      setErr('Gagal menghapus akun');
    }
  }

  if (!user) return null;

  return (
    <div style={{ padding: 16, maxWidth: 600, margin: '0 auto' }}>
      {/* Theme */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12, fontSize: 16, fontWeight: 600 }}>Tampilan</h3>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 14 }}>Tema Gelap</span>
          <button className="btn-tonal" onClick={toggleTheme}>
            {theme === 'dark' ? '🌙 Gelap' : '☀️ Terang'}
          </button>
        </div>
        <div style={{ marginTop: 16 }}>
          <span style={{ fontSize: 14, display: 'block', marginBottom: 8 }}>Warna Aksen</span>
          <div className="accent-picker-row">
            {presets.map((p, i) => (
              <button key={i} className={`accent-swatch ${accentIndex === i ? 'active' : ''}`}
                onClick={() => setAccent(i)}
                style={{ background: p.light }}
                title={p.name} />
            ))}
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn-outlined" onClick={onOpenShortcuts} style={{ width: '100%' }}>
            ⌨️ Pintasan Keyboard
          </button>
        </div>
      </div>

      {/* Profile */}
      <div className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 16, fontSize: 16, fontWeight: 600 }}>Profil</h3>

        {/* Avatar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt="" style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            <div className="avatar-placeholder" style={{ width: 64, height: 64, fontSize: 24 }}>
              {(user.displayName || user.username).charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <button className="btn-tonal" onClick={() => avatarRef.current?.click()} disabled={busy}>Ubah Avatar</button>
            <input ref={avatarRef} type="file" accept="image/*" onChange={uploadAvatar} style={{ display: 'none' }} />
            <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 4 }}>Maks 5MB</div>
          </div>
        </div>

        {/* Banner */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
          {user.bannerUrl ? (
            <div style={{ width: 120, height: 60, borderRadius: 8, backgroundImage: `url(${user.bannerUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
          ) : (
            <div style={{ width: 120, height: 60, borderRadius: 8, background: 'var(--md-primary-container)' }} />
          )}
          <button className="btn-tonal" onClick={() => bannerRef.current?.click()} disabled={busy}>Ubah Banner</button>
          <input ref={bannerRef} type="file" accept="image/*" onChange={uploadBanner} style={{ display: 'none' }} />
        </div>

        <form onSubmit={saveProfile}>
          <div className="field">
            <label>Nama Tampilan</label>
            <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={50} disabled={busy} />
          </div>
          <div className="field">
            <label>Bio</label>
            <textarea value={bio} onChange={e => setBio(e.target.value)} maxLength={280} rows={3} disabled={busy}
              style={{ resize: 'vertical' }} />
            <span style={{ fontSize: 11, color: 'var(--md-on-surface-variant)', textAlign: 'right' }}>{bio.length}/280</span>
          </div>
          <button type="submit" className="btn-filled" style={{ width: '100%', marginTop: 8 }} disabled={busy}>
            {busy ? 'Menyimpan...' : 'Simpan'}
          </button>
        </form>
      </div>

      {/* Messages */}
      {msg && <div style={{ padding: 10, background: 'var(--md-primary-container)', color: 'var(--md-on-primary-container)', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>{msg}</div>}
      {err && <div style={{ padding: 10, background: 'var(--md-error-container)', color: 'var(--md-on-error-container)', borderRadius: 8, marginBottom: 16, fontSize: 14 }}>{err}</div>}

      {/* Danger Zone */}
      <div className="card" style={{ borderColor: 'var(--md-error)', marginBottom: 16 }}>
        <h3 style={{ marginBottom: 12, fontSize: 16, fontWeight: 600, color: 'var(--md-error)' }}>Zona Berbahaya</h3>
        <p style={{ fontSize: 13, color: 'var(--md-on-surface-variant)', marginBottom: 12 }}>
          {deleteConfirm
            ? 'Menghapus akun akan menghapus semua data secara permanen. Tindakan ini tidak dapat dibatalkan.'
            : 'Hapus akun Anda secara permanen. Semua postingan, komentar, dan data akan hilang.'}
        </p>
        <button className="btn-outlined" style={{ borderColor: 'var(--md-error)', color: 'var(--md-error)', width: '100%' }}
          onClick={handleDeleteAccount}>
          {deleteConfirm ? 'Konfirmasi: Hapus Akun Saya' : 'Hapus Akun'}
        </button>
        {deleteConfirm && (
          <button className="btn-text" style={{ width: '100%', marginTop: 8 }}
            onClick={() => setDeleteConfirm(false)}>Batal</button>
        )}
      </div>

      {/* Links */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
        <Link to="/settings/blocked" className="btn-outlined" style={{ textAlign: 'center', justifyContent: 'center' }}>
          🚫 Pengguna Diblokir
        </Link>
        <Link to="/about" className="btn-outlined" style={{ textAlign: 'center', justifyContent: 'center' }}>
          ℹ️ Tentang Anonimbuz
        </Link>
      </div>
    </div>
  );
}
