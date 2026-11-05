// Lightweight playful feedback: spring pop + state-layer ripple. No dependency.
import { motionAllowed } from './playground.js';

export function pop(element) {
  if (!element || !motionAllowed() || typeof element.animate !== 'function') return;
  element.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(0.94)' }, { transform: 'scale(1.04)' }, { transform: 'scale(1)' }],
    { duration: 260, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' },
  );
}

const RIPPLE_SELECTOR = '.btn-filled,.btn-tonal,.btn-outlined,.sidebar-link,.chip,.reaction-picker-item,.create-post-bar-action';
export function initPlayfulEffects() {
  function onPointerDown(event) {
    if (!motionAllowed()) return;
    const target = event.target.closest?.(RIPPLE_SELECTOR);
    if (!target || target.disabled) return;
    pop(target);
    const rect = target.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'play-ripple';
    const size = Math.max(rect.width, rect.height) * 1.6;
    ripple.style.width = ripple.style.height = `${size}px`;
    ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
    const position = getComputedStyle(target).position;
    if (position === 'static') target.style.position = 'relative';
    target.style.overflow = 'hidden';
    target.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), { once: true });
    setTimeout(() => ripple.remove(), 700);
  }
  document.addEventListener('pointerdown', onPointerDown);
  return () => document.removeEventListener('pointerdown', onPointerDown);
}
