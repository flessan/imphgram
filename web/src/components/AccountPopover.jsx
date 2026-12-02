import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconBookmark, IconFileText, IconLogOut, IconSettings, IconUser } from './Icons.jsx';

export default function AccountPopover({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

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
  const initial = (user.displayName || user.username || '?').slice(0, 1).toUpperCase();

  return (
    <div className="community-popover-anchor account-popover-anchor" ref={rootRef}>
      <button
        type="button"
        className={`header-avatar community-avatar-trigger ${open ? 'is-open' : ''}`}
        aria-label="Buka menu akun"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {user.avatarUrl ? <img src={user.avatarUrl} alt=""/> : <span className="avatar-placeholder">{initial}</span>}
      </button>
      {open && <div className="community-popover account-popover" role="menu" aria-label="Menu akun">
        <div className="account-popover-heading">
          {user.avatarUrl ? <img src={user.avatarUrl} alt="" className="account-popover-avatar"/> : <span className="account-popover-avatar is-empty">{initial}</span>}
          <span className="account-popover-heading-copy"><strong>{user.displayName || user.username}</strong><small>@{user.username}</small></span>
        </div>
        <div className="community-popover-divider"/>
        <Link role="menuitem" to={`/u/${user.username}`} onClick={() => setOpen(false)}><IconUser size={16}/><span>Profil</span></Link>
        <Link role="menuitem" to="/settings" onClick={() => setOpen(false)}><IconSettings size={16}/><span>Pengaturan</span></Link>
        <Link role="menuitem" to="/files" onClick={() => setOpen(false)}><IconFileText size={16}/><span>Berkas</span></Link>
        <Link role="menuitem" to="/bookmarks" onClick={() => setOpen(false)}><IconBookmark size={16}/><span>Disimpan</span></Link>
        <Link role="menuitem" to="/drafts" onClick={() => setOpen(false)}><IconFileText size={16}/><span>Draft</span></Link>
        <div className="community-popover-divider"/>
        <button type="button" role="menuitem" className="community-popover-danger" onClick={() => { setOpen(false); onLogout?.(); }}><IconLogOut size={16}/><span>Keluar</span></button>
      </div>}
    </div>
  );
}
