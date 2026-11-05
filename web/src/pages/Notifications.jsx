import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../auth.jsx';
import { ReactionGlyph, resolveReaction } from '../components/Reactions.jsx';
import { groupNotificationsByDay, relativeTime, fullTimestamp, truncate } from '../utils/format.js';
import { IconAtSign, IconBell, IconCheck, IconComment, IconHeart, IconNotification, IconRepost, IconShield, IconSparkles, IconTrash, IconUser, IconVote } from '../components/Icons.jsx';

/* ============================================
   NOTIFICATIONS
   Inbox grouped by day with unread state that survives navigation, filters,
   per-row read toggles, keyboard activation and rich previews.
   ============================================ */

const TYPE_META = {
  LIKE: { icon: IconHeart, tone: 'reaction', label: 'Reaksi' },
  REACTION: { icon: IconHeart, tone: 'reaction', label: 'Reaksi' },
  COMMENT: { icon: IconComment, tone: 'comment', label: 'Komentar' },
  REPLY: { icon: IconComment, tone: 'comment', label: 'Balasan' },
  FOLLOW: { icon: IconUser, tone: 'follow', label: 'Pengikut' },
  REPOST: { icon: IconRepost, tone: 'repost', label: 'Bagikan ulang' },
  QUOTE: { icon: IconRepost, tone: 'repost', label: 'Kutipan' },
  MENTION: { icon: IconAtSign, tone: 'mention', label: 'Sebutan' },
  POLL_ENDED: { icon: IconVote, tone: 'poll', label: 'Polling' },
  SYSTEM: { icon: IconBell, tone: 'system', label: 'Sistem' },
  MODERATION: { icon: IconShield, tone: 'system', label: 'Moderasi' },
  NEW_POST: { icon: IconSparkles, tone: 'follow', label: 'Postingan baru' },
};

const FILTERS = [
  { id: 'all', label: 'Semua', match: () => true },
  { id: 'unread', label: 'Belum dibaca', match: (notification) => !notification.isRead },
  { id: 'reactions', label: 'Reaksi', match: (notification) => ['LIKE', 'REACTION'].includes(notification.type) },
  { id: 'comments', label: 'Komentar', match: (notification) => ['COMMENT', 'REPLY', 'MENTION'].includes(notification.type) },
  { id: 'follows', label: 'Pengikut', match: (notification) => ['FOLLOW', 'NEW_POST'].includes(notification.type) },
];

function NotificationRow({ notification, onOpen, onToggleRead, onDelete }) {
  const meta = TYPE_META[notification.type] || TYPE_META.SYSTEM;
  const IconComponent = meta.icon;
  const reactionId = notification.emoji || resolveReaction(notification.meta?.reaction)?.id;
  const reaction = reactionId ? resolveReaction(reactionId) : null;

  return (
    <article
      className={`notification-row ${notification.isRead ? '' : 'is-unread'}`}
      data-tone={meta.tone}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(notification)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpen(notification); }
        if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); onDelete(notification.id); }
      }}
      aria-label={`${notification.sender?.displayName || notification.sender?.username || 'Seseorang'} ${notification.message || meta.label}${notification.isRead ? '' : ' (belum dibaca)'}`}
    >
      <span className={`notification-icon ${meta.tone}`} aria-hidden="true">
        {reaction ? <ReactionGlyph reaction={reaction.id} size={20} /> : <IconComponent size={19} />}
      </span>

      <div className="notification-body">
        <p className="notification-message">
          {notification.sender && (
            <strong className="notification-sender">{notification.sender.displayName || notification.sender.username}</strong>
          )}{' '}
          <span>{notification.message}</span>
        </p>

        {notification.post?.content && (
          <span className="notification-preview">“{truncate(notification.post.content, 90)}”</span>
        )}
        {notification.comment?.content && (
          <span className="notification-preview">“{truncate(notification.comment.content, 90)}”</span>
        )}

        <span className="notification-meta-line">
          <time dateTime={notification.createdAt} title={fullTimestamp(notification.createdAt)}>
            {relativeTime(notification.createdAt)}
          </time>
          <span className="notification-type-chip">{meta.label}</span>
          {notification.isRead && <span className="notification-read-chip"><IconCheck size={11} /> dibaca</span>}
        </span>
      </div>

      <div className="notification-actions">
        {!notification.isRead && <span className="notification-dot" aria-hidden="true" />}
        <button
          type="button"
          className="icon-button subtle tiny"
          onClick={(event) => { event.stopPropagation(); onToggleRead(notification); }}
          aria-label={notification.isRead ? 'Tandai belum dibaca' : 'Tandai sudah dibaca'}
          title={notification.isRead ? 'Tandai belum dibaca' : 'Tandai sudah dibaca'}
        >
          <IconCheck size={15} />
        </button>
        <button
          type="button"
          className="icon-button subtle tiny"
          onClick={(event) => { event.stopPropagation(); onDelete(notification.id); }}
          aria-label="Hapus notifikasi"
          title="Hapus notifikasi"
        >
          <IconTrash size={15} />
        </button>
      </div>
    </article>
  );
}

export default function Notifications() {
  const { setUnreadCount } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [unread, setUnread] = useState(0);
  const [filter, setFilter] = useState('all');
  const [error, setError] = useState('');

  const fetchNotifications = useCallback(async (pageNum = 1) => {
    if (pageNum === 1) setLoading(true);
    else setLoadingMore(true);
    setError('');
    try {
      const response = await api.get(`/notifications?page=${pageNum}`);
      const incoming = response.data.notifications || [];
      setNotifications((prev) => (pageNum === 1 ? incoming : [...prev, ...incoming.filter((n) => !prev.some((p) => p.id === n.id))]));
      setHasMore(response.data.hasMore ?? incoming.length >= 20);
      setPage(pageNum);

      // Reading the inbox does not clear the badge — only explicit actions do.
      const count = response.data.unreadCount;
      if (typeof count === 'number') {
        setUnread(count);
        setUnreadCount(count);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Notifikasi gagal dimuat.');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [setUnreadCount]);

  useEffect(() => { fetchNotifications(1); }, [fetchNotifications]);

  const counts = useMemo(() => {
    const base = { all: notifications.length, unread: notifications.filter((n) => !n.isRead).length };
    for (const entry of FILTERS) {
      if (entry.id === 'all' || entry.id === 'unread') continue;
      base[entry.id] = notifications.filter(entry.match).length;
    }
    return base;
  }, [notifications]);

  const visible = useMemo(() => {
    const matcher = FILTERS.find((entry) => entry.id === filter)?.match || (() => true);
    return notifications.filter(matcher);
  }, [notifications, filter]);

  const groups = useMemo(() => groupNotificationsByDay(visible), [visible]);

  async function markAllRead() {
    const previous = notifications;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnread(0);
    setUnreadCount(0);
    try {
      await api.patch('/notifications/read-all');
    } catch {
      setNotifications(previous);
      setUnread(previous.filter((n) => !n.isRead).length);
      setError('Gagal menandai semua notifikasi sebagai dibaca.');
    }
  }

  async function toggleRead(notification) {
    const nextRead = !notification.isRead;
    setNotifications((prev) => prev.map((n) => (n.id === notification.id ? { ...n, isRead: nextRead } : n)));
    const delta = nextRead ? -1 : 1;
    setUnread((value) => {
      const next = Math.max(0, value + delta);
      setUnreadCount(next);
      return next;
    });

    try {
      if (nextRead) await api.patch(`/notifications/${notification.id}/read`);
    } catch {
      setNotifications((prev) => prev.map((n) => (n.id === notification.id ? { ...n, isRead: notification.isRead } : n)));
      setUnread((value) => { const next = Math.max(0, value - delta); setUnreadCount(next); return next; });
    }
  }

  async function remove(id) {
    const previous = notifications;
    const removed = notifications.find((n) => n.id === id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (removed && !removed.isRead) {
      setUnread((value) => { const next = Math.max(0, value - 1); setUnreadCount(next); return next; });
    }
    try {
      await api.delete(`/notifications/${id}`);
    } catch {
      setNotifications(previous);
    }
  }

  function open(notification) {
    if (!notification.isRead) toggleRead(notification);
    if (notification.deepLink) navigate(notification.deepLink);
  }

  return (
    <div className="notifications-page">
      <header className="page-head">
        <div>
          <h1 className="page-title">Notifikasi</h1>
          <p className="page-subtitle">
            {unread > 0 ? `${unread} belum dibaca` : 'Semua sudah dibaca'}
          </p>
        </div>
        <div className="page-head-actions">
          <button type="button" className="btn-text" onClick={() => fetchNotifications(1)}>Muat ulang</button>
          <button type="button" className="btn-tonal" onClick={markAllRead} disabled={unread === 0}>
            <IconCheck size={16} /> Tandai semua
          </button>
        </div>
      </header>

      <div className="chip-row" role="tablist" aria-label="Filter notifikasi">
        {FILTERS.map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={filter === entry.id}
            className={`chip ${filter === entry.id ? 'is-active' : ''}`}
            onClick={() => setFilter(entry.id)}
          >
            {entry.label}
            {counts[entry.id] > 0 && <span className="chip-count">{counts[entry.id]}</span>}
          </button>
        ))}
      </div>

      {error && (
        <div className="inline-alert error" role="alert">
          {error}
          <button type="button" className="btn-text" onClick={() => fetchNotifications(1)}>Coba lagi</button>
        </div>
      )}

      {loading ? (
        <div className="notification-skeletons" aria-live="polite">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="notification-skeleton">
              <div className="skeleton-avatar small" />
              <div className="skeleton-body">
                <div className="skeleton-line medium" />
                <div className="skeleton-line short" />
              </div>
            </div>
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon" aria-hidden="true"><IconNotification size={24}/></div>
          <h3 className="empty-state-title">
            {filter === 'all' ? 'Belum ada notifikasi' : 'Tidak ada notifikasi pada filter ini'}
          </h3>
          <p className="empty-state-text">
            {filter === 'all'
              ? 'Interaksi seperti reaksi, komentar dan pengikut baru akan muncul di sini.'
              : 'Coba pilih filter lain untuk melihat notifikasi Anda.'}
          </p>
          {filter !== 'all' && (
            <button type="button" className="btn-tonal" onClick={() => setFilter('all')}>Lihat semua</button>
          )}
          {filter === 'all' && <Link to="/explore" className="btn-filled">Jelajahi komunitas</Link>}
        </div>
      ) : (
        <div className="notification-groups">
          {groups.map((group) => (
            <section key={group.key} className="notification-group" aria-label={group.label}>
              <h2 className="notification-group-label">{group.label}</h2>
              {group.items.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  onOpen={open}
                  onToggleRead={toggleRead}
                  onDelete={remove}
                />
              ))}
            </section>
          ))}

          {hasMore && (
            <button type="button" className="btn-outlined load-more-btn" onClick={() => fetchNotifications(page + 1)} disabled={loadingMore}>
              {loadingMore ? 'Memuat…' : 'Muat lebih banyak'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
