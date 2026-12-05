import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Tabs, Tab } from '../components/UI.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import api from '../api';
import { authClient } from '../neonAuth.js';
import { useAuth } from '../auth.jsx';
import LazyImage from '../components/LazyImage.jsx';
import { useSnackbar } from '../components/Snackbar.jsx';
import { downloadJson, ACCEPT_ATTRIBUTE, DEFAULT_MAX_BYTES } from '../utils/media.js';
import { formatBytes, relativeTime } from '../utils/format.js';
import {
  IconBack, IconCamera, IconImage, IconDownload, IconTrash, IconRefreshCw,
  IconCheck, IconClose, IconShield, IconCopy, IconSettings, IconSun, IconMoon, IconPalette, IconKeyboard,
} from '../components/Icons.jsx';

/* ============================================
   SETTINGS
   Tabs: Profil, Media, Privasi, Tampilan, Akun.
   Every tab has loading, empty and error states; destructive actions confirm.
   ============================================ */

const TABS = [
  { id: 'profile', label: 'Profil' },
  { id: 'media', label: 'Media' },
  { id: 'privacy', label: 'Privasi' },
  { id: 'appearance', label: 'Tampilan' },
  { id: 'account', label: 'Akun' },
];

function Field({ label, hint, children, counter }) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      <div className="field-foot">
        {hint && <span className="field-hint">{hint}</span>}
        {counter && <span className="field-counter">{counter}</span>}
      </div>
    </div>
  );
}

function Toggle({ checked, onChange, label, description, disabled = false }) {
  return (
    <label className="toggle-row">
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        {description && <span className="toggle-desc">{description}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} role="switch" aria-label={label} disabled={disabled} />
      <span className="toggle-track" aria-hidden="true"><span className="toggle-thumb" /></span>
    </label>
  );
}

export default function Settings({ theme, themeMode, setThemeMode, accentIndex, setAccent, presets, onOpenShortcuts, onOpenPlayground }) {
  const { user, setUser, logout } = useAuth();
  const { showSnackbar } = useSnackbar();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TABS.some((entry) => entry.id === searchParams.get('tab')) ? searchParams.get('tab') : 'profile';
  const [tab, setTabState] = useState(initialTab);
  function setTab(next) { setTabState(next); setSearchParams(next === 'profile' ? {} : { tab: next }, { replace: true }); }
  useEffect(() => { const next = TABS.some((entry) => entry.id === searchParams.get('tab')) ? searchParams.get('tab') : 'profile'; setTabState(next); }, [searchParams]);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [province, setProvince] = useState(user?.province || '');
  const [showProvinceOnMap, setShowProvinceOnMap] = useState(Boolean(user?.showProvinceOnMap));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [removeTarget, setRemoveTarget] = useState(null);
  const [googleLinkBusy, setGoogleLinkBusy] = useState(false);

  const [gallery, setGallery] = useState([]);
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryError, setGalleryError] = useState('');
  const [usage, setUsage] = useState(null);

  const [prefs, setPrefs] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('anonia_prefs') || '{}');
    } catch { return {}; }
  });

  const avatarRef = useRef(null);
  const bannerRef = useRef(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || '');
      setBio(user.bio || '');
      setProvince(user.province || '');
      setShowProvinceOnMap(Boolean(user.showProvinceOnMap));
    }
  }, [user]);

  const flash = (text) => { setErr(''); showSnackbar(text); };

  const loadMedia = useCallback(async () => {
    setGalleryLoading(true);
    setGalleryError('');
    try {
      const [galleryResponse, usageResponse] = await Promise.all([
        api.get('/media/gallery'),
        api.get('/media/usage'),
      ]);
      setGallery((galleryResponse.data.assets || galleryResponse.data.media || []).filter((asset) => asset.kind !== 'FILE'));
      setUsage(usageResponse.data);
    } catch (error) {
      setGalleryError(error.response?.data?.error || 'Media gagal dimuat.');
    } finally {
      setGalleryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'media' && gallery.length === 0 && !galleryLoading && !galleryError) loadMedia();
  }, [tab, gallery.length, galleryLoading, galleryError, loadMedia]);

  async function saveProfile(e) {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const response = await api.patch('/users/me', { displayName: displayName.trim(), bio: bio.trim(), province, showProvinceOnMap });
      setUser(response.data.user);
      flash('Profil diperbarui.');
    } catch (error) {
      setErr(error.response?.data?.error || 'Gagal menyimpan profil.');
    } finally {
      setBusy(false);
    }
  }

  async function uploadImage(kind, event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const limit = kind === 'avatar' ? DEFAULT_MAX_BYTES.avatar : DEFAULT_MAX_BYTES.banner;
    if (!file.type.startsWith('image/')) { setErr('Berkas harus berupa gambar.'); return; }
    if (file.size > limit) { setErr(`Ukuran maksimal ${formatBytes(limit)}.`); return; }

    setBusy(true);
    setErr('');
    const form = new FormData();
    form.append('file', file);
    try {
      const response = await api.post(`/users/me/${kind}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 60000,
      });
      setUser(response.data.user);
      flash(kind === 'avatar' ? 'Avatar diperbarui.' : 'Banner diperbarui.');
    } catch (error) {
      setErr(error.response?.data?.error || 'Gagal mengunggah gambar.');
    } finally {
      setBusy(false);
    }
  }

  async function removeImage(kind) {
    setBusy(true);
    try {
      const response = await api.delete(`/users/me/${kind}`);
      setUser(response.data.user);
      flash(kind === 'avatar' ? 'Avatar dihapus.' : 'Banner dihapus.');
    } catch (error) {
      setErr(error.response?.data?.error || 'Gagal menghapus gambar.');
    } finally {
      setBusy(false);
    }
  }

  function updatePref(key, value) {
    const next = { ...prefs, [key]: value };
    setPrefs(next);
    localStorage.setItem('anonia_prefs', JSON.stringify(next));
  }

  async function exportData() {
    try {
      const response = await api.get('/users/me/export');
      downloadJson(`anonimbuz-${user.username}.json`, response.data);
      flash('Data diekspor.');
    } catch (error) {
      setErr(error.response?.data?.error || 'Ekspor data gagal.');
    }
  }

  async function linkGoogleAccount() {
    if (!authClient) {
      setErr('Login Google belum dikonfigurasi untuk deployment ini.');
      return;
    }
    setGoogleLinkBusy(true);
    setErr('');
    try {
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}/auth/callback?link=1`,
      });
      if (result.error) throw result.error;
    } catch (error) {
      setErr(error.message || 'Tidak dapat memulai proses hubungkan Google.');
      setGoogleLinkBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleting(true);
    try {
      await api.delete('/users/me');
      logout();
      navigate('/login', { replace: true });
    } catch {
      setErr('Gagal menghapus akun.'); setDeleteConfirm(false);
    } finally { setDeleting(false); }
  }

  if (!user) return null;

  return (
    <div className="settings-page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Pengaturan</h1>
          <p className="page-subtitle">@{user.username}</p>
        </div>
        <Link to={`/u/${user.username}`} className="btn-text">Lihat profil</Link>
      </header>

      <Tabs className="settings-tabs" label="Bagian pengaturan" value={tab} onChange={setTab}>
        {TABS.map((entry) => <Tab key={entry.id} value={entry.id} label={entry.label} id={`settings-tab-${entry.id}`} aria-controls={`settings-panel-${entry.id}`}/>)}
      </Tabs>

      {err && <div className="inline-alert error" role="alert" aria-live="assertive">{err}</div>}

      {tab === 'profile' && (
        <div role="tabpanel" id="settings-panel-profile" aria-labelledby="settings-tab-profile">
          <section className="card settings-card">
            <h2 className="settings-card-title">Gambar profil</h2>

            <div className="banner-editor">
              {user.bannerUrl ? (
                <LazyImage src={user.bannerUrl} alt="Banner profil" className="banner-preview" priority />
              ) : (
                <div className="banner-preview banner-empty">Belum ada banner</div>
              )}
              <div className="banner-actions">
                <button type="button" className="btn-tonal small" onClick={() => bannerRef.current?.click()} disabled={busy}>
                  <IconImage size={15} /> Ganti banner
                </button>
                {user.bannerUrl && (
                  <button type="button" className="btn-text small" onClick={() => setRemoveTarget('banner')} disabled={busy}>Hapus</button>
                )}
              </div>
              <input ref={bannerRef} type="file" accept={ACCEPT_ATTRIBUTE} onChange={(event) => uploadImage('banner', event)} hidden />
            </div>

            <div className="avatar-editor">
              {user.avatarUrl ? (
                <LazyImage src={user.avatarUrl} alt="Avatar" className="avatar-preview" width={72} height={72} />
              ) : (
                <div className="avatar-placeholder" style={{ width: 72, height: 72, fontSize: 26 }}>
                  {(user.displayName || user.username).charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <button type="button" className="btn-tonal small" onClick={() => avatarRef.current?.click()} disabled={busy}>
                  <IconCamera size={15} /> Unggah avatar
                </button>
                {user.avatarUrl && (
                  <button type="button" className="btn-text small" onClick={() => setRemoveTarget('avatar')} disabled={busy}>Hapus avatar</button>
                )}
                <p className="field-hint">JPG, PNG, WEBP, GIF atau AVIF — maks {formatBytes(DEFAULT_MAX_BYTES.avatar)}.</p>
              </div>
              <input ref={avatarRef} type="file" accept={ACCEPT_ATTRIBUTE} onChange={(event) => uploadImage('avatar', event)} hidden />
            </div>
          </section>

          <section className="card settings-card">
            <h2 className="settings-card-title">Informasi profil</h2>
            <form onSubmit={saveProfile}>
              <Field label="Nama tampilan" counter={`${displayName.length}/50`}>
                <input type="text" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={50} disabled={busy} />
              </Field>
              <Field label="Bio" hint="Muncul di profil dan kartu pengikut." counter={`${bio.length}/280`}>
                <textarea value={bio} onChange={(event) => setBio(event.target.value)} maxLength={280} rows={3} disabled={busy} style={{ resize: 'vertical' }} />
              </Field>
              <Field label="Provinsi" hint="Opsional. Total anggota di peta tetap agregat, tanpa menampilkan identitas.">
                <select value={province} onChange={(event) => { setProvince(event.target.value); if (!event.target.value) setShowProvinceOnMap(false); }} disabled={busy}>
                  <option value="">Tidak ditampilkan di peta</option>
                  {["Aceh","Bali","Banten","Bengkulu","DKI Jakarta","Daerah Istimewa Yogyakarta","Gorontalo","Jambi","Jawa Barat","Jawa Tengah","Jawa Timur","Kalimantan Barat","Kalimantan Selatan","Kalimantan Tengah","Kalimantan Timur","Kalimantan Utara","Kepulauan Bangka Belitung","Kepulauan Riau","Lampung","Maluku","Maluku Utara","Nusa Tenggara Barat","Nusa Tenggara Timur","Papua","Papua Barat","Papua Barat Daya","Papua Pegunungan","Papua Selatan","Papua Tengah","Riau","Sulawesi Barat","Sulawesi Selatan","Sulawesi Tengah","Sulawesi Tenggara","Sulawesi Utara","Sumatera Barat","Sumatera Selatan","Sumatera Utara"].map((name) => <option key={name} value={name}>{name}</option>)}
                </select>
              </Field>
              <Toggle
                label="Tampilkan akun saya di peta"
                description={province ? 'Nama akun dan avatar terlihat saat orang memilih provinsi ini. Bisa dimatikan kapan saja.' : 'Pilih provinsi terlebih dahulu. Pengaturan ini nonaktif secara default.'}
                checked={showProvinceOnMap}
                disabled={busy || !province}
                onChange={setShowProvinceOnMap}
              />
              <button type="submit" className="btn-filled" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan perubahan'}</button>
            </form>
          </section>
        </div>
      )}

      {tab === 'media' && (
        <div role="tabpanel" id="settings-panel-media" aria-labelledby="settings-tab-media">
          <section className="card settings-card">
            <div className="settings-card-head">
              <h2 className="settings-card-title">Penyimpanan</h2>
              <button type="button" className="btn-text" onClick={loadMedia} disabled={galleryLoading}>
                <IconRefreshCw size={14} /> Segarkan
              </button>
            </div>

            {usage ? (
              <>
                <div className="usage-bar" role="img" aria-label={`Terpakai ${formatBytes(usage.bytes)} dari ${formatBytes(usage.limitBytes)}`}>
                  <span className="usage-fill" style={{ width: `${Math.min(100, Math.round((usage.bytes / Math.max(1, usage.limitBytes)) * 100))}%` }} />
                </div>
                <p className="usage-caption">
                  <strong>{formatBytes(usage.bytes)}</strong> terpakai · {usage.count || usage.assets || gallery.length} berkas
                  {usage.limitBytes ? ` dari ${formatBytes(usage.limitBytes)}` : ''}
                </p>
              </>
            ) : (
              <p className="muted">Menghitung penggunaan…</p>
            )}

          </section>

          <section className="card settings-card">
            <h2 className="settings-card-title">Galeri media</h2>

            {galleryLoading ? (
              <div className="media-gallery media-gallery-skeleton" aria-live="polite">
                {[0, 1, 2, 3, 4, 5].map((tile) => <div key={tile} className="media-gallery-tile skeleton" />)}
              </div>
            ) : galleryError ? (
              <div className="empty-state small" role="alert">
                <p>{galleryError}</p>
                <button type="button" className="btn-tonal" onClick={loadMedia}>Coba lagi</button>
              </div>
            ) : gallery.length === 0 ? (
              <div className="empty-state small">
                <IconImage size={24} />
                <p>Belum ada media yang diunggah.</p>
                <Link to="/" className="btn-tonal">Tulis postingan dengan gambar</Link>
              </div>
            ) : (
              <div className="media-gallery">
                {gallery.map((asset) => (
                  <a
                    key={asset.id}
                    href={asset.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="media-gallery-tile"
                    title={`${asset.kind || 'IMAGE'} · ${formatBytes(asset.size || 0)} · ${relativeTime(asset.createdAt)}`}
                  >
                    <LazyImage src={asset.thumbnailUrl || asset.url} alt="" width={140} height={140} />
                    <span className="media-gallery-badge">{asset.provider === 'CLOUDINARY' ? 'lama' : asset.kind || 'IMG'}</span>
                  </a>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'privacy' && (
        <div role="tabpanel" id="settings-panel-privacy" aria-labelledby="settings-tab-privacy">
        <section className="card settings-card">
          <h2 className="settings-card-title">Privasi & keamanan</h2>
          <p className="field-hint">
            Preferensi ini disimpan di perangkat Anda. Sembunyikan konten sensitif dan kendalikan siapa yang bisa menemukan akun Anda.
          </p>

          <Toggle
            label="Filter konten sensitif"
            description="Sembunyikan media bertanda sensitif sampai Anda mengetuknya."
            checked={prefs.hideSensitive !== false}
            onChange={(value) => updatePref('hideSensitive', value)}
          />
          <Toggle
            label="Tampilkan status online"
            description="Bagikan indikator aktivitas kepada pengguna lain."
            checked={Boolean(prefs.showOnline)}
            onChange={(value) => updatePref('showOnline', value)}
          />
          <Toggle
            label="Autoplay GIF"
            description="Putar animasi GIF secara otomatis di feed."
            checked={prefs.autoplayGif !== false}
            onChange={(value) => updatePref('autoplayGif', value)}
          />
          <Toggle
            label="Email notifikasi"
            description="Kirim ringkasan aktivitas ke email terdaftar."
            checked={Boolean(prefs.emailDigest)}
            onChange={(value) => updatePref('emailDigest', value)}
          />

          <div className="settings-links">
            <Link to="/settings/blocked" className="btn-outlined">
              <IconShield size={16} /> Pengguna diblokir
            </Link>
            <button type="button" className="btn-outlined" onClick={exportData}>
              <IconDownload size={16} /> Unduh data saya
            </button>
          </div>
        </section>
        </div>
      )}

      {tab === 'appearance' && (
        <div role="tabpanel" id="settings-panel-appearance" aria-labelledby="settings-tab-appearance">
        <section className="card settings-card">
          <h2 className="settings-card-title">Tampilan</h2>

          <div className="setting-row column">
            <span className="setting-row-label">Tema</span>
            <div className="theme-mode-row" role="radiogroup" aria-label="Tema">
              {[{ id: 'light', label: 'Terang', Icon: IconSun }, { id: 'dark', label: 'Gelap', Icon: IconMoon }, { id: 'system', label: 'Sistem', Icon: IconSettings }].map(({ id, label, Icon }) => (
                <button key={id} type="button" role="radio" aria-checked={themeMode === id} className={`chip ${themeMode === id ? 'active' : ''}`} onClick={() => setThemeMode(id)}>
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row column">
            <span className="setting-row-label">Warna aksen</span>
            <div className="accent-picker-row">
              {presets.map((preset, index) => (
                <button
                  key={preset.name}
                  type="button"
                  className={`accent-swatch ${accentIndex === index ? 'active' : ''}`}
                  onClick={() => setAccent(index)}
                  style={{ background: preset.light }}
                  title={preset.name}
                  aria-label={`Warna ${preset.name}`}
                  aria-pressed={accentIndex === index}
                >
                  {accentIndex === index && <IconCheck size={14} />}
                </button>
              ))}
            </div>
          </div>

          <div className="settings-links">
            <button type="button" className="btn-outlined" onClick={onOpenPlayground}><IconPalette size={16}/> Playground tampilan</button>
            <button type="button" className="btn-outlined" onClick={onOpenShortcuts}><IconKeyboard size={16}/> Pintasan keyboard</button>
          </div>
        </section>
        </div>
      )}

      {tab === 'account' && (
        <div role="tabpanel" id="settings-panel-account" aria-labelledby="settings-tab-account">
          <section className="card settings-card">
            <h2 className="settings-card-title">Akun</h2>
            <div className="setting-row">
              <span className="setting-row-label">Nama pengguna</span>
              <code className="setting-row-value">@{user.username}</code>
            </div>
            <div className="setting-row">
              <span className="setting-row-label">Peran</span>
              <span className="setting-row-value">{user.role === 'dev' ? 'Developer' : user.role === 'mod' ? 'Moderator' : 'Anggota'}</span>
            </div>
            <div className="setting-row">
              <span className="setting-row-label">Bergabung</span>
              <span className="setting-row-value">{user.createdAt ? new Date(user.createdAt).toLocaleDateString('id-ID', { year: 'numeric', month: 'long' }) : '—'}</span>
            </div>
            <div className="setting-row">
              <span className="setting-row-label">Login Google</span>
              {user.hasGoogleLogin ? (
                <span className="setting-row-value">Terhubung</span>
              ) : authClient ? (
                <button type="button" className="btn-outlined small" onClick={linkGoogleAccount} disabled={googleLinkBusy}>
                  {googleLinkBusy ? 'Membuka Google…' : 'Hubungkan Google'}
                </button>
              ) : (
                <span className="setting-row-value">Belum dikonfigurasi</span>
              )}
            </div>
            {!user.hasGoogleLogin && authClient && (
              <p className="field-hint">Hubungkan secara manual agar akun lama ini bisa digunakan untuk masuk dengan Google. Email yang sama tidak akan otomatis menggabungkan akun.</p>
            )}
            <button type="button" className="btn-outlined" onClick={() => { logout(); navigate('/login'); }} style={{ width: '100%', marginTop: 8 }}>
              Keluar dari akun
            </button>
          </section>

          <section className="card settings-card danger-card">
            <h2 className="settings-card-title danger">Zona berbahaya</h2>
            <p className="field-hint">Hapus akun Anda secara permanen beserta seluruh postingan, komentar, dan media.</p>
            <button type="button" className="btn-outlined danger" onClick={() => setDeleteConfirm(true)}><IconTrash size={16}/> Hapus akun</button>
          </section>
        </div>
      )}
      <ConfirmDialog open={deleteConfirm} onClose={() => setDeleteConfirm(false)} onConfirm={handleDeleteAccount} busy={deleting} title="Hapus akun permanen?" description="Semua postingan, komentar, dan media Anda akan hilang. Tindakan ini tidak bisa dibatalkan." confirmLabel="Hapus akun saya" danger/>
      <ConfirmDialog open={Boolean(removeTarget)} onClose={() => setRemoveTarget(null)} onConfirm={async () => { const kind = removeTarget; setRemoveTarget(null); await removeImage(kind); }} busy={busy} title={removeTarget === 'avatar' ? 'Hapus avatar?' : 'Hapus banner?'} description="Gambar akan dihapus dari profil Anda. Anda bisa mengunggah yang baru kapan saja." confirmLabel="Hapus gambar" danger/>
    </div>
  );
}
