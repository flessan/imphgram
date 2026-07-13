import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';

import { IconHeart, IconComment, IconUser, IconRepost, IconBell } from '../components/Icons.jsx';

const NOTIF_ICONS = {
  LIKE:    IconHeart,
  COMMENT: IconComment,
  FOLLOW:  IconUser,
  REPOST:  IconRepost,
  QUOTE:   IconComment,
  MENTION: IconBell,
};

function formatTime(dateStr) {
  const now = new Date();
  const past = new Date(dateStr);
  const diffMs = now - past;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMins < 1) return 'Baru saja';
  if (diffMins < 60) return `${diffMins}m`;
  if (diffHours < 24) return `${diffHours}j`;
  if (diffDays === 1) return 'Kemarin';
  return `${diffDays}h`;
}

export default function Notifications() {
  const { setUnreadCount } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const fetchNotifications = useCallback(async (pageNum = 1) => {
    try {
      const res = await api.get(`/notifications?page=${pageNum}`);
      const data = res.data;
      if (pageNum === 1) setNotifications(data.notifications || []);
      else setNotifications(prev => [...prev, ...(data.notifications || [])]);
      setHasMore(data.hasMore || false);
      setPage(pageNum);
      // Reset unread count after viewing
      setUnreadCount(0);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [setUnreadCount]);

  useEffect(() => { fetchNotifications(1); }, [fetchNotifications]);

  async function markAllRead() {
    try {
      await api.patch('/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (e) { console.error(e); }
  }

  async function deleteNotif(id) {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications(prev => prev.filter(n => n.id !== id));
    } catch (e) { console.error(e); }
  }

  function handleClick(notif) {
    if (notif.deepLink) navigate(notif.deepLink);
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottom: '1px solid var(--md-outline-variant)' }}>
        <h2 style={{ fontSize: 20, fontWeight: 600 }}>Notifikasi</h2>
        <button className="btn-text" onClick={markAllRead}>Tandai Semua Dibaca</button>
      </div>

      {loading ? (
        <div className="center"><div className="ptr-spinner" style={{ width: 24, height: 24 }} /></div>
      ) : notifications.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔔</div>
          <h3 className="empty-state-title">Belum Ada Notifikasi</h3>
          <p className="empty-state-text">Notifikasi dari interaksi dengan postingan Anda akan muncul di sini.</p>
        </div>
      ) : (
        <div>
          {notifications.map(n => (
            <div key={n.id} className="notification-item" style={{ position: 'relative' }}
              onClick={() => handleClick(n)}>
              {!n.isRead && <div className="notification-dot" />}
              <div className="notification-icon-container">{/* replaced by SVG */ (() => { const NI = NOTIF_ICONS[n.type]; return NI ? React.createElement(NI, {size:22}) : React.createElement(IconBell, {size:22}); })()}</div>
              <div className="notification-content" style={{ flex: 1 }}>
                <p className="notification-message">
                  <strong>{n.sender?.displayName || n.sender?.username || 'Seseorang'}</strong>{' '}
                  {n.message}
                  {n.post?.content && (
                    <span style={{ display: 'block', marginTop: 4, fontSize: 13, color: 'var(--md-on-surface-variant)', fontStyle: 'italic' }}>
                      "{n.post.content.length > 80 ? n.post.content.slice(0, 80) + '...' : n.post.content}"
                    </span>
                  )}
                </p>
                <span className="notification-time">{formatTime(n.createdAt)}</span>
              </div>
              <button className="delete-notif-btn" onClick={e => { e.stopPropagation(); deleteNotif(n.id); }}
                title="Hapus notifikasi">×</button>
            </div>
          ))}

          {hasMore && (
            <button className="load-more-btn" onClick={() => fetchNotifications(page + 1)}>
              Muat Lebih Banyak
            </button>
          )}
        </div>
      )}
    </div>
  );
}
