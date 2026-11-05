// Playful pointer feedback powered by anime.js (see utils/motion.js).
import { motionAllowed, pop, ripple } from './motion.js';

export { pop };

const RIPPLE_SELECTOR = '.btn-filled,.btn-tonal,.btn-outlined,.sidebar-link,.chip,.reaction-picker-item,.create-post-bar-action';
export function initPlayfulEffects() {
  function onPointerDown(event) {
    if (!motionAllowed()) return;
    const target = event.target.closest?.(RIPPLE_SELECTOR);
    if (!target || target.disabled) return;
    pop(target);
    ripple(target, event.clientX, event.clientY);
  }
  document.addEventListener('pointerdown', onPointerDown);
  return () => document.removeEventListener('pointerdown', onPointerDown);
}
