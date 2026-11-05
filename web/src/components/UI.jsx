import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { IconAlert, IconArrowRight, IconRefreshCw } from './Icons.jsx';

export function EmptyState({ icon, title, description, children, action, compact = false, className = '' }) {
  const iconNode = typeof icon === 'function' ? React.createElement(icon, { size: 26 }) : icon;
  return <div className={`empty-state ${compact ? 'small' : ''} ${className}`}>
    {iconNode && <div className="empty-state-icon" aria-hidden="true">{iconNode}</div>}
    <h3 className="empty-state-title">{title}</h3>
    {(description || children) && <p className="empty-state-text">{description || children}</p>}
    {action && <div className="empty-state-action">{action}</div>}
  </div>;
}
export function ErrorState({ message, description, onRetry, compact = false }) {
  return <div className={`error-state ${compact ? 'small' : ''}`} role="alert"><IconAlert size={22}/><div><strong>Belum berhasil</strong><p>{message || description || 'Terjadi kesalahan. Coba lagi sebentar.'}</p></div>{onRetry && <button type="button" className="btn-tonal small" onClick={onRetry}><IconRefreshCw size={14}/>Coba lagi</button>}</div>;
}
export function Skeleton({ className = '', label = 'Memuat konten', count = 1 }) {
  return <div className={`skeleton-group ${className}`} role="status" aria-label={label}>{Array.from({ length: count }, (_, index) => <div className="skeleton-card" key={index} aria-hidden="true"><div className="skeleton-avatar"/><div className="skeleton-body"><div className="skeleton-line short"/><div className="skeleton-line long"/><div className="skeleton-line medium"/></div></div>)}<span className="sr-only">{label}…</span></div>;
}
export function Spinner({ size = 16, className = '' }) { return <span className={`spinner ${className}`} style={{ width: size, height: size }} aria-hidden="true"/>; }
export function PageHeader({ eyebrow, title, description, actions, icon: Icon, children }) {
  return <header className="page-head"><div className="page-heading">{eyebrow && <p className="page-eyebrow">{Icon && <Icon size={13}/>} {eyebrow}</p>}<h1 className="page-title">{title}</h1>{description && <p className="page-subtitle">{description}</p>}{children}</div>{actions && <div className="page-head-actions">{actions}</div>}</header>;
}
export function handleTabKeys(event) {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]:not(:disabled)')];
  const index = tabs.indexOf(document.activeElement);
  if (index < 0) return;
  event.preventDefault();
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  tabs[next].focus(); tabs[next].click();
}
export function Tabs({ children, label, className = '', value, onChange, ...props }) {
  const controlled = value !== undefined && typeof onChange === 'function';
  const kids = controlled ? React.Children.map(children, (child) => React.isValidElement(child) && child.props.value !== undefined ? React.cloneElement(child, { selected: child.props.value === value, onClick: () => onChange(child.props.value) }) : child) : children;
  return <div {...props} className={`tabs ${className}`} role="tablist" aria-label={label} onKeyDown={handleTabKeys}>{kids}</div>;
}
export function Tab({ selected, children, className = '', label, count, icon, ...props }) {
  return <button {...props} type="button" role="tab" aria-selected={selected} tabIndex={selected ? 0 : -1} className={`tab ${selected ? 'active is-active' : ''} ${className}`}>{icon}{label ?? children}{count !== undefined && <span className="tab-count">{count}</span>}</button>;
}
export function IconButton({ label, children, className = '', ...props }) {
  return <button {...props} type="button" className={`icon-button ${className}`} aria-label={label} title={label} data-tooltip={label}>{children}</button>;
}

/** One shared visual tooltip for labelled controls; native title remains the
 * fallback without JS. Never shown on touch or used as the accessible name. */
export function Tooltips() {
  const [tip, setTip] = useState(null);
  const timer = useRef(null);
  useEffect(() => {
    const hide = () => { clearTimeout(timer.current); setTip(null); };
    const show = (event) => {
      if (event.type === 'pointerover' && event.pointerType === 'touch') return;
      const target = event.target.closest?.('[data-tooltip],button[aria-label][title],a[aria-label][title]');
      if (!target || target.disabled || target.contains(event.relatedTarget)) return;
      hide();
      timer.current = setTimeout(() => {
        const rect = target.getBoundingClientRect();
        setTip({ text: target.dataset.tooltip || target.getAttribute('title'), x: Math.max(90, Math.min(window.innerWidth - 90, rect.left + rect.width / 2)), y: rect.top > 45 ? rect.top - 9 : rect.bottom + 9, above: rect.top > 45 });
      }, 450);
    };
    document.addEventListener('pointerover', show);
    document.addEventListener('focusin', show);
    document.addEventListener('pointerout', hide);
    document.addEventListener('focusout', hide);
    document.addEventListener('pointerdown', hide);
    document.addEventListener('keydown', hide);
    window.addEventListener('scroll', hide, true);
    return () => { hide(); document.removeEventListener('pointerover', show); document.removeEventListener('focusin', show); document.removeEventListener('pointerout', hide); document.removeEventListener('focusout', hide); document.removeEventListener('pointerdown', hide); document.removeEventListener('keydown', hide); window.removeEventListener('scroll', hide, true); };
  }, []);
  return tip ? createPortal(<div role="tooltip" className={`visual-tooltip ${tip.above ? 'above' : 'below'}`} style={{ left: tip.x, top: tip.y }}>{tip.text}</div>, document.body) : null;
}

/** Shared avatar with a deterministic initial fallback and error recovery. */
export function Avatar({ user, size = 40, className = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => { setFailed(false); }, [user?.avatarUrl]);
  const name = user?.displayName || user?.username || 'Anggota';
  const initial = name.charAt(0).toUpperCase();
  const style = { width: size, height: size, flexShrink: 0 };
  return user?.avatarUrl && !failed
    ? <img className={`avatar-img ${className}`} style={style} src={user.avatarUrl} alt="" onError={() => setFailed(true)} loading="lazy" />
    : <span className={`avatar-placeholder ${className}`} style={{ ...style, fontSize: size * .38 }} aria-hidden="true">{initial}</span>;
}
