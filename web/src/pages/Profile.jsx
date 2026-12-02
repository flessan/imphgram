import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import PostCard from '../components/PostCard.jsx';
import BadgeRole from '../components/BadgeRole.jsx';
import AvatarStack from '../components/AvatarStack.jsx';
import LazyImage from '../components/LazyImage.jsx';
import MediaGrid from '../components/MediaGrid.jsx';
import { compactNumber, relativeTime } from '../utils/format.js';
import { IconBack, IconBookOpen, IconCalendar, IconDownload, IconFeather, IconFileText, IconFlame, IconImage, IconLink, IconMore, IconRepost, IconShield, IconTrophy, IconUser, IconUsers } from '../components/Icons.jsx';
import { useSnackbar } from '../components/Snackbar.jsx';

/* ============================================
   PROFILE
   Cover + identity header, writing stats, tabs (postingan, media, tentang),
   follow / block actions and honest loading + empty + error states.
   ============================================ */

const TABS = [
  { id: 'posts', label: 'Postingan' },
  { id: 'reposts', label: 'Repost' },
  { id: 'media', label: 'Media' },
  { id: 'about', label: 'Tentang' },
];

export default function Profile() {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  const { showSnackbar } = useSnackbar();
  const notify = (message) => showSnackbar(message, /gagal|tidak dapat/i.test(String(message)) ? { error: true } : null);
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab');

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [reposts, setReposts] = useState([]);
  const [repostsError, setRepostsError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [activeTab, setActiveTab] = useState(() => TABS.some((entry) => entry.id === requestedTab) ? requestedTab : 'posts');
  const [error, setError] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [blocked, setBlocked] = useState(false);

  const isOwner = Boolean(currentUser && profile && currentUser.id === profile.id);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [profileResponse, postsResponse, repostsResponse] = await Promise.all([
        api.get(`/users/${username}`),
        api.get(`/posts/user/${username}`).catch(() => ({ data: { posts: [] } })),
        api.get(`/posts/user/${username}/reposts`).catch(() => ({ data: { posts: [], unavailable: true } })),
      ]);

      const data = profileResponse.data.user;
      setProfile(data);
      setPosts(postsResponse.data.posts || []);
      setReposts(repostsResponse.data.posts || []);
      setRepostsError(repostsResponse.data.unavailable ? 'Repost belum bisa dimuat.' : '');
      setIsFollowing(Boolean(data.isFollowing));
      setFollowersCount(data.followersCount || 0);
    } catch (err) {
      setError(err.response?.status === 404 ? 'not_found' : (err.response?.data?.error || 'Profil gagal dimuat.'));
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  useEffect(() => {
    if (TABS.some((entry) => entry.id === requestedTab)) setActiveTab(requestedTab);
    else setActiveTab('posts');
  }, [requestedTab]);

  function selectProfileTab(tab) {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    if (tab === 'posts') next.delete('tab');
    else next.set('tab', tab);
    setSearchParams(next, { replace: true });
  }

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = () => setMenuOpen(false);
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [menuOpen]);

  const mediaPosts = useMemo(
    () => posts.filter((post) => (post.media?.length || 0) > 0 || post.embedUrl),
    [posts],
  );

  const stats = useMemo(() => {
    const words = posts.reduce((sum, post) => sum + (post.content?.trim().split(/\s+/).filter(Boolean).length || 0), 0);
    const uniqueDays = new Set(posts.map((post) => new Date(post.createdAt).toDateString())).size;
    return { words, uniqueDays, posts: posts.length };
  }, [posts]);

  async function toggleFollow() {
    if (!currentUser) { navigate('/login'); return; }
    setBusy(true);
    navigator.vibrate?.(10);
    const next = !isFollowing;
    setIsFollowing(next);
    setFollowersCount((count) => Math.max(0, count + (next ? 1 : -1)));
    try {
      const response = await api.post(`/users/${username}/follow`);
      setIsFollowing(Boolean(response.data.followed));
      if (typeof response.data.user?.followersCount === 'number') {
        setFollowersCount(response.data.user.followersCount);
      }
      notify(response.data.followed ? `Mengikuti @${username}` : `Berhenti mengikuti @${username}`);
    } catch (err) {
      setIsFollowing(!next);
      setFollowersCount((count) => Math.max(0, count + (next ? -1 : 1)));
      notify(err.response?.data?.error || 'Gagal memperbarui status mengikuti.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleBlock() {
    if (!currentUser) { navigate('/login'); return; }
    setMenuOpen(false);
    const next = !blocked;
    if (next && !window.confirm(`Blokir @${username}? Kalian tidak akan saling melihat postingan.`)) return;
    setBusy(true);
    try {
      if (next) await api.post(`/blocks/users/${username}/block`);
      else await api.delete(`/blocks/users/${username}/block`);
      setBlocked(next);
      notify(next ? `@${username} diblokir` : `Blokir @${username} dilepas`);
    } catch (err) {
      notify(err.response?.data?.error || 'Gagal memperbarui blokir.');
    } finally {
      setBusy(false);
    }
  }

  async function copyProfileLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/u/${username}`);
      notify('Tautan profil disalin');
    } catch {
      notify('Tidak dapat menyalin tautan');
    }
    setMenuOpen(false);
  }

  if (loading) {
    return (
      <div className="profile-loading" aria-live="polite">
        <div className="profile-banner skeleton-banner" />
        <div className="profile-skeleton-body">
          <div className="skeleton-avatar large" />
          <div className="skeleton-line medium" />
          <div className="skeleton-line short" />
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="empty-state" role="alert" style={{ marginTop: 32 }}>
        <div className="empty-state-icon" aria-hidden="true"><IconUser size={26}/></div>
        <h3 className="empty-state-title">{error === 'not_found' ? 'Profil tidak ditemukan' : 'Gagal memuat profil'}</h3>
        <p className="empty-state-text">
          {error === 'not_found' ? `@${username} tidak tersedia atau sudah dihapus.` : error}
        </p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
          <button type="button" className="btn-tonal" onClick={fetchProfile}>Coba lagi</button>
          <Link to="/" className="btn-filled">Ke beranda</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <button type="button" className="detail-back-btn" onClick={() => (window.history.length > 1 ? window.history.back() : navigate('/'))}>
        <IconBack size={18} /> Kembali
      </button>

      <div className="profile-cover">
        {profile.bannerUrl ? (
          <LazyImage src={profile.bannerUrl} alt={`Banner ${profile.displayName || profile.username}`} className="profile-banner-img" priority />
        ) : (
          <div className="profile-banner-fallback" aria-hidden="true" />
        )}
      </div>

      <div className="profile-head">
        <div className="profile-avatar-overlap">
          {profile.avatarUrl ? (
            <LazyImage src={profile.avatarUrl} alt={`Avatar ${profile.username}`} className="profile-avatar-img" priority />
          ) : (
            <div className="avatar-placeholder" style={{ width: '100%', height: '100%', fontSize: 34 }}>
              {(profile.displayName || profile.username || '?').charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <div className="profile-action-row">
          {isOwner ? (
            <>
              <Link to="/settings" className="btn-tonal small">Edit profil</Link>
              <Link to="/settings?tab=media" className="btn-text small">Galeri</Link>
            </>
          ) : (
            <>
              <button
                type="button"
                className={isFollowing ? 'btn-tonal small' : 'btn-filled small'}
                onClick={toggleFollow}
                disabled={busy}
                aria-pressed={isFollowing}
              >
                {busy ? '…' : isFollowing ? 'Mengikuti' : 'Ikuti'}
              </button>
              <div className="profile-menu-wrap">
                <button
                  type="button"
                  className="icon-button"
                  onClick={(event) => { event.stopPropagation(); setMenuOpen((value) => !value); }}
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  aria-label="Opsi profil"
                >
                  <IconMore size={18} />
                </button>
                {menuOpen && (
                  <div className="menu-surface" role="menu" onPointerDown={(event) => event.stopPropagation()}>
                    <button type="button" role="menuitem" className="menu-item" onClick={copyProfileLink}>
                      <IconLink size={15} /> Salin tautan profil
                    </button>
                    <button type="button" role="menuitem" className="menu-item danger" onClick={toggleBlock}>
                      <IconShield size={15} /> {blocked ? 'Lepas blokir' : 'Blokir pengguna'}
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <div className="profile-info">
          <h1 className="profile-name">
            {profile.displayName || profile.username}
            {profile.role && <BadgeRole role={profile.role} />}
            {profile.streaks?.current > 0 && (
              <span className="streak-badge" title={`Streak ${profile.streaks.current} hari`}><IconFlame size={17}/> {profile.streaks.current}</span>
            )}
          </h1>
          <p className="profile-handle">@{profile.username}</p>

          {profile.bio && <p className="profile-bio">{profile.bio}</p>}
          {!isOwner && profile.isFollowingMe && <span className="profile-follows-you">Mengikuti Anda</span>}
          {blocked && <span className="profile-blocked-flag">Anda memblokir pengguna ini</span>}

          <div className="profile-meta-row">
            {profile.createdAt && (
              <span className="profile-meta-item">
                <IconCalendar size={13} /> Bergabung {new Date(profile.createdAt).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
              </span>
            )}
            <Link to={`/u/${profile.username}/followers`} className="profile-meta-item" aria-label={`${followersCount} pengikut`}>
              <IconUsers size={13} /> <strong>{compactNumber(followersCount)}</strong> pengikut
            </Link>
            <Link to={`/u/${profile.username}/following`} className="profile-meta-item" aria-label={`${profile.followingCount || 0} mengikuti`}>
              <strong>{compactNumber(profile.followingCount || 0)}</strong> mengikuti
            </Link>
          </div>

          <div className="profile-stat-chips">
            <span className="streak-badge-secondary"><IconFileText size={12}/> {stats.posts} post</span>
            <span className="streak-badge-secondary"><IconBookOpen size={14}/> {stats.words.toLocaleString('id-ID')} kata</span>
            <span className="streak-badge-secondary"><IconCalendar size={14}/> {stats.uniqueDays} hari aktif</span>
            {profile.streaks?.longest > 0 && <span className="streak-badge-secondary"><IconTrophy size={14}/> {profile.streaks.longest} hari</span>}
          </div>

          <AvatarStack username={profile.username} />
        </div>
      </div>

      <div className="profile-tabs" role="tablist" aria-label="Bagian profil">
        {TABS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={activeTab === entry.id}
            className={`profile-tab ${activeTab === entry.id ? 'active' : ''}`}
            onClick={() => selectProfileTab(entry.id)}
          >
            {entry.label}
            {entry.id === 'posts' && stats.posts > 0 && <span className="tab-count">{stats.posts}</span>}
            {entry.id === 'reposts' && reposts.length > 0 && <span className="tab-count">{reposts.length}</span>}
            {entry.id === 'media' && mediaPosts.length > 0 && <span className="tab-count">{mediaPosts.length}</span>}
          </button>
        ))}
      </div>

      {activeTab === 'posts' && (
        posts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true"><IconFeather size={22}/></div>
            <h3 className="empty-state-title">Belum ada postingan</h3>
            <p className="empty-state-text">
              {isOwner ? 'Bagikan tulisan pertama Anda dan mulai membangun komunitas.' : `${profile.displayName || profile.username} belum membuat postingan.`}
            </p>
            {isOwner && (
              <button type="button" className="btn-filled" onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>
                Tulis sekarang
              </button>
            )}
          </div>
        ) : (
          <div className="feed-list">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} onDeleted={(id) => setPosts((prev) => prev.filter((item) => item.id !== id))} />
            ))}
          </div>
        )
      )}

      {activeTab === 'reposts' && (
        repostsError ? (
          <div className="empty-state profile-reposts-empty">
            <div className="empty-state-icon" aria-hidden="true"><IconRepost size={23}/></div>
            <h3 className="empty-state-title">Repost gagal dimuat</h3>
            <p className="empty-state-text">{repostsError}</p>
            <button type="button" className="btn-tonal" onClick={fetchProfile}>Coba lagi</button>
          </div>
        ) : reposts.length === 0 ? (
          <div className="empty-state profile-reposts-empty">
            <div className="empty-state-icon" aria-hidden="true"><IconRepost size={23}/></div>
            <h3 className="empty-state-title">Belum ada repost</h3>
            <p className="empty-state-text">{isOwner ? 'Postingan yang kamu bagikan ulang akan terkumpul di sini.' : `${profile.displayName || profile.username} belum membagikan ulang postingan.`}</p>
          </div>
        ) : (
          <div className="feed-list profile-reposts-list">
            {reposts.map((post) => (
              <PostCard key={`${post.id}-${post.repostedAt || 'repost'}`} post={post}/>
            ))}
          </div>
        )
      )}
      {activeTab === 'media' && (
        mediaPosts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true"><IconImage size={24}/></div>
            <h3 className="empty-state-title">Belum ada media</h3>
            <p className="empty-state-text">Postingan dengan gambar, GIF atau embed akan muncul di sini.</p>
          </div>
        ) : (
          <div className="profile-media-grid">
            {mediaPosts.map((post) => (
              <div key={post.id} className="profile-media-post">
                {post.media?.length > 0
                  ? <MediaGrid media={post.media} postId={post.id} />
                  : <Link to={`/p/${post.id}`} className="profile-media-embed">{post.embedUrl}</Link>}
                <p className="profile-media-caption">{relativeTime(post.createdAt)}</p>
              </div>
            ))}
          </div>
        )
      )}

      {activeTab === 'about' && (
        <section className="profile-about card">
          <h2 className="settings-card-title">Tentang {profile.displayName || profile.username}</h2>
          <dl className="about-list">
            <div><dt>Nama pengguna</dt><dd>@{profile.username}</dd></div>
            <div><dt>Bio</dt><dd>{profile.bio || 'Belum menulis bio.'}</dd></div>
            <div><dt>Peran</dt><dd>{profile.role === 'dev' ? 'Developer' : profile.role === 'mod' ? 'Moderator' : 'Anggota'}</dd></div>
            <div><dt>Bergabung</dt><dd>{profile.createdAt ? new Date(profile.createdAt).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</dd></div>
            <div><dt>Total kata</dt><dd>{stats.words.toLocaleString('id-ID')}</dd></div>
            <div><dt>Hari aktif</dt><dd>{stats.uniqueDays}</dd></div>
          </dl>
          {isOwner && (
            <button type="button" className="btn-outlined small" onClick={async () => {
              try {
                const response = await api.get('/users/me/export');
                const blob = new Blob([JSON.stringify(response.data, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = `anonimbuz-${profile.username}.json`;
                anchor.click();
                URL.revokeObjectURL(url);
              } catch { notify('Ekspor data gagal'); }
            }}>
              <IconDownload size={15} /> Unduh data saya
            </button>
          )}
        </section>
      )}

    </div>
  );
}
