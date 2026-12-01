import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { relativeTime } from '../utils/format.js';
import { IconArrowRight, IconBell, IconCheck, IconNotification } from './Icons.jsx';

export default function NotificationPopover({ user, unreadCount = 0, onUnreadCountChange }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const rootRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open || !user) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    api.get('/notifications?page=1&limit=5')
      .then((response) => { if (active) setItems(response.data.notifications || []); })
      .catch((cause) => { if (active) setError(cause.response?.data?.error || 'Notifikasi gagal dimuat.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, user]);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  async function openNotification(notification) {
    if (!notification.isRead) {
      await api.patch(`/notifications/${notification.id}/read`).catch(() => {});
      const count = await api.get('/notifications/unread-count').catch(() => null);
      if (count?.data) onUnreadCountChange?.(count.data.count ?? count.data.unreadCount ?? 0);
    }
    setOpen(false);
    navigate(notification.deepLink || '/notifications');
  }

  return (
    <div className="community-popover-anchor notification-popover-anchor" ref={rootRef}>
      <button
        type="button"
        className={`icon-button header-notifications community-notification-trigger ${open ? 'is-open' : ''}`}
        aria-label={unreadCount ? `Notifikasi, ${unreadCount} belum dibaca` : 'Notifikasi'}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <IconNotification size={18}/>
        {unreadCount > 0 && <span className="header-notification-dot"/>}
      </button>
      {open && <section className="community-popover notification-popover" role="dialog" aria-label="Notifikasi terbaru">
        <header className="notification-popover-head">
          <div><strong>Notifikasi</strong><small>{unreadCount ? `${unreadCount} belum dibaca` : 'Semua sudah terbaca'}</small></div>
          <button type="button" className="notification-popover-close" onClick={() => setOpen(false)} aria-label="Tutup notifikasi"><IconBell size={15}/></button>
        </header>
        <div className="community-popover-divider"/>
        {loading ? <div className="notification-popover-state">Memuat notifikasi…</div>
          : error ? <div className="notification-popover-state is-error">{error}</div>
          : !items.length ? <div className="notification-popover-state">Belum ada notifikasi. Saat ada aktivitas baru, semuanya muncul di sini.</div>
          : <div className="notification-popover-list">
              {items.map((item) => (
                <button type="button" key={item.id} className={`notification-popover-item ${item.isRead ? '' : 'is-unread'}`} onClick={() => openNotification(item)}>
                  {item.sender?.avatarUrl ? <img src={item.sender.avatarUrl} alt="" className="notification-popover-avatar"/> : <span className="notification-popover-avatar is-empty">{(item.sender?.displayName || item.sender?.username || 'I').slice(0,1).toUpperCase()}</span>}
                  <span className="notification-popover-item-copy"><strong>{item.sender?.displayName || 'IMPHGRAM'}</strong> {item.message}<small>{relativeTime(item.createdAt)}</small></span>
                  {!item.isRead && <i aria-label="Belum dibaca"/>}
                </button>
              ))}
            </div>}
        <footer className="notification-popover-footer">
          <button type="button" onClick={() => { setOpen(false); navigate('/notifications'); }}>Lihat semua notifikasi <IconArrowRight size={14}/></button>
        </footer>
      </section>}
    </div>
  );
}
