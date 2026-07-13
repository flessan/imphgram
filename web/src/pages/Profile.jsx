import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import PostCard from '../components/PostCard.jsx';
import BadgeRole from '../components/BadgeRole.jsx';
import AvatarStack from '../components/AvatarStack.jsx';
import UserBadges from '../components/UserBadges.jsx';

function SkeletonLoader() {
  return (
    <>
      {[1, 2, 3].map(i => (
        <div key={i} className="skeleton-card">
          <div className="skeleton-avatar" />
          <div className="skeleton-body">
            <div className="skeleton-line short" />
            <div className="skeleton-line long" />
            <div className="skeleton-line medium" />
          </div>
        </div>
      ))}
    </>
  );
}

export default function Profile() {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [activeTab, setActiveTab] = useState('posts');
  const [error, setError] = useState('');

  const isOwner = currentUser && profile && currentUser.id === profile.id;

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [profileRes, postsRes] = await Promise.all([
        api.get(`/users/${username}`),
        api.get(`/posts/user/${username}`)
      ]);

      const userData = profileRes.data.user;
      setProfile(userData);
      setPosts(postsRes.data.posts || []);
      setIsFollowing(userData.isFollowing || false);
      setFollowersCount(userData.followersCount || 0);
    } catch (err) {
      setError(err.response?.data?.error || 'Gagal memuat profil');
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => { fetchProfile(); }, [fetchProfile]);

  async function toggleFollow() {
    if (!currentUser) { navigate('/login'); return; }
    setFollowLoading(true);
    try {
      const res = await api.post(`/users/${username}/follow`);
      setIsFollowing(res.data.followed);
      setFollowersCount(res.data.user?.followersCount ?? (isFollowing ? followersCount - 1 : followersCount + 1));
    } catch (err) {
      console.error('Follow error:', err);
    } finally {
      setFollowLoading(false);
    }
  }

  if (loading) {
    return (
      <div style={{ padding: 16 }}>
        <SkeletonLoader />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="empty-state" style={{ marginTop: 48 }}>
        <div className="empty-state-icon">😕</div>
        <h3 className="empty-state-title">Profil Tidak Ditemukan</h3>
        <p className="empty-state-text">{error || 'Pengguna yang Anda cari tidak tersedia.'}</p>
        <Link to="/" className="btn-filled">Kembali ke Beranda</Link>
      </div>
    );
  }

  // Writing stats
  const totalWords = posts.reduce((sum, p) => sum + (p.content?.split(/\s+/).length || 0), 0);
  const totalPosts = posts.length;
  const uniqueDays = new Set(posts.map(p => new Date(p.createdAt).toDateString())).size;

  return (
    <div>
      {/* Banner */}
      <div className="profile-banner" style={profile.bannerUrl ? { backgroundImage: `url(${profile.bannerUrl})` } : {}} />

      <div className="profile-header-wrap">
        {/* Avatar */}
        <div className="profile-avatar-overlap">
          {profile.avatarUrl ? (
            <img src={profile.avatarUrl} alt="" />
          ) : (
            <div className="avatar-placeholder" style={{ width: '100%', height: '100%', fontSize: 32 }}>
              {(profile.displayName || profile.username || '?').charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="profile-action-row">
          {isOwner ? (
            <Link to="/settings" className="profile-btn">Edit Profil</Link>
          ) : (
            <button className={`profile-btn ${isFollowing ? '' : 'primary'}`}
              onClick={toggleFollow} disabled={followLoading}>
              {followLoading ? '...' : isFollowing ? 'Mengikuti' : 'Ikuti'}
            </button>
          )}
        </div>

        {/* Info */}
        <div className="profile-info">
          <div className="profile-name">
            {profile.displayName || profile.username}
            {profile.role && <BadgeRole role={profile.role} />}
            {profile.streaks?.current > 0 && (
              <span className="streak-badge" style={{ fontSize: 11 }}>🔥 {profile.streaks.current} hari</span>
            )}
          </div>
          <div className="profile-handle">@{profile.username}</div>

          {profile.bio && <div className="profile-bio">{profile.bio}</div>}

          {/* Writing Stats (Text-first focus) */}
          <div style={{ display: 'flex', gap: 12, marginTop: 12, flexWrap: 'wrap' }}>
            <div className="streak-badge-secondary">📝 {totalPosts} post</div>
            <div className="streak-badge-secondary">📖 {totalWords.toLocaleString()} kata</div>
            <div className="streak-badge-secondary">📅 {uniqueDays} hari aktif</div>
            {profile.streaks?.longest > 0 && (
              <div className="streak-badge-secondary">🏆 streak {profile.streaks.longest}h</div>
            )}
          </div>

          {/* Follow stats */}
          <div className="profile-stats">
            <Link to={`/u/${profile.username}/following`} style={{ color: 'inherit' }}>
              <strong>{profile.followingCount || 0}</strong> <span className="muted">Mengikuti</span>
            </Link>
            <Link to={`/u/${profile.username}/followers`} style={{ color: 'inherit' }}>
              <strong>{followersCount}</strong> <span className="muted">Pengikut</span>
            </Link>
          </div>

          {/* Top followers */}
          <AvatarStack username={profile.username} />

          {/* Connections info */}
          {!isOwner && profile.isFollowingMe && (
            <div style={{ marginTop: 8, fontSize: 13, color: 'var(--md-on-surface-variant)', background: 'var(--md-surface-container)', padding: '4px 12px', borderRadius: 'var(--md-shape-corner-full)', display: 'inline-block' }}>
              Mengikuti Anda
            </div>
          )}
        </div>

        {/* Tabs */}
        <div className="profile-tabs" style={{ marginTop: 16 }}>
          <button className={`profile-tab ${activeTab === 'posts' ? 'active' : ''}`} onClick={() => setActiveTab('posts')}>
            Postingan
          </button>
          <button className={`profile-tab ${activeTab === 'media' ? 'active' : ''}`} onClick={() => setActiveTab('media')}>
            Media
          </button>
        </div>
      </div>

      {/* Posts */}
      {activeTab === 'posts' && (
        posts.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">✍️</div>
            <h3 className="empty-state-title">Belum Ada Postingan</h3>
            <p className="empty-state-text">
              {isOwner ? 'Bagikan tulisan pertama Anda dan mulai membangun komunitas.' : `${profile.displayName || profile.username} belum membuat postingan.`}
            </p>
            {isOwner && (
              <button className="profile-btn primary"
                onClick={() => window.dispatchEvent(new CustomEvent('open-composer-modal'))}>
                Tulis Sekarang
              </button>
            )}
          </div>
        ) : (
          <div className="feed-list">
            {posts.map(p => <PostCard key={p.id} post={p} />)}
          </div>
        )
      )}

      {/* Media Tab (only embeds, text-first platform) */}
      {activeTab === 'media' && (
        posts.filter(p => p.embedUrl).length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🖼️</div>
            <h3 className="empty-state-title">Tidak Ada Media</h3>
            <p className="empty-state-text">Belum ada postingan dengan tautan atau embed.</p>
          </div>
        ) : (
          <div className="feed-list">
            {posts.filter(p => p.embedUrl).map(p => <PostCard key={p.id} post={p} />)}
          </div>
        )
      )}
    </div>
  );
}
