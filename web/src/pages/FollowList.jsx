// web/src/pages/FollowList.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { IconUsers } from '../components/Icons.jsx';
import { ErrorState } from '../components/UI.jsx';
import { useParams, Link } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { listEnter } from '../utils/motion.js';

function FollowSkeleton() {
  return (
    <div className="follow-list" aria-hidden="true">
      {[1, 2, 3].map((i) => (
        <div key={i} className="skeleton-card follow-list-item">
          <div className="follow-list-user">
            <div className="skeleton-avatar follow-list-avatar" />
            <div className="skeleton-body follow-list-info">
              <div className="skeleton-line short" />
              <div className="skeleton-line medium" />
            </div>
          </div>
          <div className="skeleton-line follow-list-skeleton-btn" />
        </div>
      ))}
    </div>
  );
}

export default function FollowList({ type }) {
  const { username } = useParams();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [totalCount, setTotalCount] = useState(0);
  const [followBusy, setFollowBusy] = useState({});
  const [followError, setFollowError] = useState('');
  const requestId = useRef(0);
  const listRef = useRef(null);

  const endpoint = type === 'followers' ? 'followers' : 'following';
  const label = type === 'followers' ? 'Pengikut' : 'Mengikuti';

  const loadUsers = useCallback(async (pageNum = 1) => {
    const id = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/users/${username}/${endpoint}?page=${pageNum}`);
      if (id !== requestId.current) return;
      const list = Array.isArray(res.data?.[endpoint]) ? res.data[endpoint] : [];
      setUsers((prev) => (pageNum === 1 ? list : [...prev, ...list]));
      setTotalCount(res.data?.totalCount ?? list.length);
      setHasMore(Boolean(res.data?.hasMore));
      setPage(pageNum);
    } catch (err) {
      if (id !== requestId.current) return;
      console.error('Failed to load users:', err);
      setError(err.response?.data?.error || 'Gagal memuat daftar pengguna.');
      if (pageNum === 1) setUsers([]);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [username, endpoint]);

  useEffect(() => {
    setUsers([]);
    setPage(1);
    setHasMore(false);
    setTotalCount(0);
    loadUsers(1);
  }, [loadUsers]);

  useEffect(() => {
    if (!loading && users.length) listEnter(listRef.current, '.follow-list-item');
  }, [loading, users.length]);

  const handleFollowToggle = async (targetUsername) => {
    if (followBusy[targetUsername]) return;
    setFollowBusy((prev) => ({ ...prev, [targetUsername]: true }));
    setFollowError('');

    const isFollowing = users.find((u) => u.username === targetUsername)?.isFollowing;
    setUsers((prev) => prev.map((u) => (u.username === targetUsername ? { ...u, isFollowing: !isFollowing } : u)));
    try {
      await api.post(`/users/${targetUsername}/follow`);
    } catch (err) {
      console.error('Follow toggle failed:', err);
      setUsers((prev) => prev.map((u) => (u.username === targetUsername ? { ...u, isFollowing } : u)));
      setFollowError('Gagal mengubah status follow. Coba lagi.');
      setTimeout(() => setFollowError(''), 3000);
    } finally {
      setFollowBusy((prev) => ({ ...prev, [targetUsername]: false }));
    }
  };

  return (
    <div className="follow-list-container">
      <header className="follow-list-header">
        <h2>{label}</h2>
        <p className="follow-list-count">
          @{username} · {totalCount} {type === 'followers' ? 'pengikut' : 'mengikuti'}
        </p>
      </header>

      {followError && (
        <div className="follow-list-error" role="alert">{followError}</div>
      )}

      {loading && users.length === 0 ? (
        <FollowSkeleton />
      ) : error && users.length === 0 ? (
        <ErrorState message={error} onRetry={() => loadUsers(1)} />
      ) : users.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true"><IconUsers size={24} /></div>
          <h3 className="empty-state-title">Belum Ada Pengguna</h3>
          <p className="empty-state-text">
            {type === 'followers'
              ? 'Belum ada pengguna yang mengikuti akun ini.'
              : 'Akun ini belum mengikuti siapa pun.'}
          </p>
          <Link to="/explore" className="btn-filled">Jelajahi Akun Lain</Link>
        </div>
      ) : (
        <>
          <div className="follow-list" ref={listRef}>
            {users.map((user) => (
              <div key={user.id} className="follow-list-item">
                <Link to={`/u/${user.username}`} className="follow-list-user">
                  <div className="follow-list-avatar">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt="" />
                    ) : (
                      <div className="avatar-placeholder">
                        {(user.displayName || user.username).charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="follow-list-info">
                    <div className="follow-list-name">{user.displayName || user.username}</div>
                    <div className="follow-list-username">@{user.username}</div>
                    {user.bio && <div className="follow-list-bio">{user.bio}</div>}
                  </div>
                </Link>

                {currentUser && currentUser.username !== user.username && (
                  <button
                    type="button"
                    className={`btn-tonal small ${user.isFollowing ? 'is-active' : ''}`}
                    onClick={() => handleFollowToggle(user.username)}
                    disabled={followBusy[user.username]}
                    aria-pressed={Boolean(user.isFollowing)}
                  >
                    {followBusy[user.username] ? '…' : user.isFollowing ? 'Mengikuti' : 'Ikuti'}
                  </button>
                )}
              </div>
            ))}
          </div>

          {error && <ErrorState compact message={error} onRetry={() => loadUsers(page + 1)} />}

          {hasMore && (
            <button type="button" className="btn-outlined load-more-btn" onClick={() => loadUsers(page + 1)} disabled={loading}>
              {loading ? 'Memuat…' : 'Muat Lebih Banyak'}
            </button>
          )}
        </>
      )}
    </div>
  );
}
