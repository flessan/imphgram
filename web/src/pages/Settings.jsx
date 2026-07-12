import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';

export default function Settings({ theme, toggleTheme, accentIndex, setAccent, presets, onOpenShortcuts }) {
  const [exporting, setExporting] = useState(false);
  const [exportErr, setExportErr] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteErr, setDeleteErr] = useState('');

  const handleExportData = async () => {
    setExporting(true);
    setExportErr('');
    try {
      const res = await api.get('/users/me/export');
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(res.data.data, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `anonimbuz_data_export_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
    } catch (err) {
      setExportErr(err.response?.data?.error || 'Gagal mengunduh ekspor data.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('PERINGATAN: Apakah Anda yakin ingin menghapus akun secara permanen? Semua data akan dihapus dan tidak dapat dikembalikan.')) return;
    
    setDeleting(true);
    setDeleteErr('');
    try {
      await api.delete('/users/me');
      localStorage.removeItem('anomia_token');
      window.location.href = '/';
    } catch (err) {
      setDeleteErr(err.response?.data?.error || 'Gagal menghapus akun.');
      setDeleting(false);
    }
  };

  return (
    <div style={{ padding: '20px 16px', maxWidth: 640, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <h2 style={{ fontSize: 24, fontWeight: 600, color: 'var(--md-on-surface)' }}>Pengaturan</h2>
        <p style={{ fontSize: 14, color: 'var(--md-on-surface-variant)', marginTop: 4 }}>
          Sesuaikan preferensi aplikasimu
        </p>
      </div>

      {/* Settings Sections */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

        {/* Appearance Section */}
        <div style={{
          background: 'var(--md-surface-1)',
          borderRadius: 'var(--md-shape-lg)',
          border: '1px solid var(--md-outline-variant)',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--md-outline-variant)' }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--md-on-surface)', margin: 0 }}>
              🎨 Tampilan
            </h3>
          </div>

          {/* Theme Toggle */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid var(--md-outline-variant)',
          }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--md-on-surface)' }}>Tema</div>
              <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
                {theme === 'dark' ? 'Mode Gelap 🌙' : 'Mode Terang ☀️'}
              </div>
            </div>
            <button
              onClick={() => { toggleTheme(); navigator.vibrate?.(10); }}
              style={{
                width: 52,
                height: 32,
                borderRadius: 'var(--md-shape-full)',
                border: 'none',
                background: theme === 'dark' ? 'var(--md-primary)' : 'var(--md-outline-variant)',
                position: 'relative',
                cursor: 'pointer',
                transition: 'background 0.3s ease',
              }}
            >
              <div style={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                background: 'var(--md-surface)',
                position: 'absolute',
                top: 4,
                left: theme === 'dark' ? 24 : 4,
                transition: 'left 0.3s cubic-bezier(0.2, 0, 0, 1)',
                boxShadow: 'var(--md-elevation-1)',
              }} />
            </button>
          </div>

          {/* Accent Colors */}
          <div style={{ padding: '16px 20px' }}>
            <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--md-on-surface)', marginBottom: 12 }}>
              Warna Aksen
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
              {presets.map((preset, idx) => (
                <button
                  key={preset.name}
                  className={`accent-swatch ${accentIndex === idx ? 'active' : ''}`}
                  style={{
                    background: preset.dark,
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    border: accentIndex === idx ? '3px solid var(--md-on-surface)' : '2px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    boxShadow: accentIndex === idx ? `0 0 12px ${preset.dark}40` : 'none',
                  }}
                  onClick={() => { setAccent(idx); navigator.vibrate?.(10); }}
                  title={preset.name}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Navigation Section */}
        <div style={{
          background: 'var(--md-surface-1)',
          borderRadius: 'var(--md-shape-lg)',
          border: '1px solid var(--md-outline-variant)',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--md-outline-variant)' }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--md-on-surface)', margin: 0 }}>
              ⚡ Navigasi & Produktivitas
            </h3>
          </div>

          <button
            onClick={onOpenShortcuts}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              textAlign: 'left',
              color: 'var(--md-on-surface)',
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            <div>
              <div>Pintasan Keyboard</div>
              <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
                Navigasi cepat dengan keyboard
              </div>
            </div>
            <span style={{ color: 'var(--md-on-surface-variant)', fontSize: 18 }}>›</span>
          </button>
        </div>

        {/* Privacy Section */}
        <div style={{
          background: 'var(--md-surface-1)',
          borderRadius: 'var(--md-shape-lg)',
          border: '1px solid var(--md-outline-variant)',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--md-outline-variant)' }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--md-on-surface)', margin: 0 }}>
              🔒 Privasi & Keamanan
            </h3>
          </div>

          <Link
            to="/settings/blocked"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              borderBottom: '1px solid var(--md-outline-variant)',
              textDecoration: 'none',
              color: 'var(--md-on-surface)',
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            <div>
              <div>Daftar Blokir</div>
              <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
                Kelola pengguna yang diblokir
              </div>
            </div>
            <span style={{ color: 'var(--md-on-surface-variant)', fontSize: 18 }}>›</span>
          </Link>

          <Link
            to="/about"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              borderBottom: '1px solid var(--md-outline-variant)',
              textDecoration: 'none',
              color: 'var(--md-on-surface)',
              fontSize: 14,
              fontWeight: 500,
            }}
          >
            <div>
              <div>Tentang Aplikasi</div>
              <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
                Informasi, fitur, dan panduan
              </div>
            </div>
            <span style={{ color: 'var(--md-on-surface-variant)', fontSize: 18 }}>›</span>
          </Link>

          <button
            onClick={handleExportData}
            disabled={exporting}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '16px 20px',
              background: 'none',
              border: 'none',
              cursor: exporting ? 'not-allowed' : 'pointer',
              textAlign: 'left',
              color: 'var(--md-on-surface)',
              fontSize: 14,
              fontWeight: 500,
              opacity: exporting ? 0.6 : 1,
            }}
          >
            <div>
              <div>Ekspor Data (GDPR)</div>
              <div style={{ fontSize: 12, color: 'var(--md-on-surface-variant)', marginTop: 2 }}>
                {exporting ? 'Mengekspor...' : 'Unduh seluruh data dalam format JSON'}
              </div>
            </div>
            <span style={{ color: 'var(--md-on-surface-variant)', fontSize: 18 }}>↓</span>
          </button>
          {exportErr && (
            <div style={{ padding: '0 20px 12px', color: 'var(--md-error)', fontSize: 13 }}>{exportErr}</div>
          )}
        </div>

        {/* Danger Zone */}
        <div style={{
          background: 'var(--md-surface-1)',
          borderRadius: 'var(--md-shape-lg)',
          border: '1px solid var(--md-error)',
          overflow: 'hidden',
        }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--md-outline-variant)' }}>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--md-error)', margin: 0 }}>
              ⚠️ Zona Berbahaya
            </h3>
          </div>

          <div style={{ padding: '16px 20px' }}>
            <p style={{ fontSize: 13, color: 'var(--md-on-surface-variant)', marginBottom: 12, lineHeight: 1.5 }}>
              Menghapus akun akan menghapus seluruh data secara permanen dan tidak dapat dikembalikan.
            </p>
            <button
              onClick={handleDeleteAccount}
              disabled={deleting}
              style={{
                padding: '10px 20px',
                background: 'transparent',
                color: 'var(--md-error)',
                border: '1px solid var(--md-error)',
                borderRadius: 'var(--md-shape-full)',
                fontSize: 14,
                fontWeight: 500,
                cursor: deleting ? 'not-allowed' : 'pointer',
                opacity: deleting ? 0.6 : 1,
              }}
            >
              {deleting ? 'Menghapus...' : 'Hapus Akun Permanen'}
            </button>
            {deleteErr && (
              <div style={{ marginTop: 8, color: 'var(--md-error)', fontSize: 13 }}>{deleteErr}</div>
            )}
          </div>
        </div>

        {/* Version Info */}
        <div style={{
          textAlign: 'center',
          padding: '16px',
          fontSize: 12,
          color: 'var(--md-on-surface-variant)',
        }}>
          Anonimbuz v2.0.0 • Material Design 3
        </div>
      </div>
    </div>
  );
}
