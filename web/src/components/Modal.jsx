import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { IconClose } from './Icons.jsx';
import { modalEnter } from '../utils/motion.js';

let lockCount = 0;
let originalOverflow = '';
const dialogStack = [];
export function prefersReducedMotion() { return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches); }
export function scrollBehavior() { return prefersReducedMotion() ? 'auto' : 'smooth'; }
export const focusableSelector = 'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Accessible dialog: portal, stacked scroll locks, focus trap and restoration.
 * Escape and backdrop dismissal are disabled while a request is in flight. */
export default function Modal({ open = true, onClose, title, description, children, footer, className = '', busy = false, dismissible = true, hideHeader = false }) {
  const ref = useRef(null);
  const backdropRef = useRef(null);
  const closeRef = useRef(onClose);
  const busyRef = useRef(busy);
  const titleId = useId();
  const descriptionId = useId();
  closeRef.current = onClose;
  busyRef.current = busy;
  useEffect(() => {
    if (!open) return undefined;
    const previousFocus = document.activeElement;
    const node = ref.current;
    const token = {};
    dialogStack.push(token);
    if (lockCount++ === 0) { originalOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; }
    const focusTimer = setTimeout(() => {
      const target = node?.querySelector('[data-autofocus]') || node?.querySelector(focusableSelector) || node;
      target?.focus({ preventScroll: true });
    }, 30);
    const onKey = (event) => {
      if (dialogStack[dialogStack.length - 1] !== token) return;
      if (event.key === 'Escape' && !busyRef.current && dismissible) { event.preventDefault(); event.stopPropagation(); closeRef.current?.(); }
      if (event.key !== 'Tab') return;
      const focusable = [...(node?.querySelectorAll(focusableSelector) || [])].filter((element) => element.getClientRects().length && element.getAttribute('aria-hidden') !== 'true');
      if (!focusable.length) { event.preventDefault(); node?.focus(); return; }
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !node?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !node?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKey, true);
      const index = dialogStack.indexOf(token); if (index !== -1) dialogStack.splice(index, 1);
      if (--lockCount === 0) document.body.style.overflow = originalOverflow;
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open, dismissible]);
  useEffect(() => { if (open) modalEnter(backdropRef.current, ref.current); }, [open]);
  if (!open) return null;
  return createPortal(<div ref={backdropRef} className={`modal-backdrop ${className.includes('story') ? 'story-backdrop' : ''}`} onMouseDown={(event) => { if (event.button === 0 && event.target === event.currentTarget && dismissible && !busy) onClose?.(); }}>
    <section ref={ref} className={`modal-surface ${className}`} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} aria-busy={busy || undefined} tabIndex={-1}>
      <span className="modal-grip" aria-hidden="true" />
      {!hideHeader && <header className="modal-head"><div><h2 id={titleId}>{title}</h2>{description && <p id={descriptionId} className="modal-description">{description}</p>}</div><button type="button" className="icon-button" onClick={onClose} disabled={busy || !dismissible} aria-label="Tutup dialog" title="Tutup (Esc)"><IconClose size={18}/></button></header>}
      {hideHeader && <><h2 id={titleId} className="sr-only">{title}</h2>{description && <p id={descriptionId} className="sr-only">{description}</p>}</>}
      {children}
      {footer && <footer className="modal-footer">{footer}</footer>}
    </section>
  </div>, document.body);
}
