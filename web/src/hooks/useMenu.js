import { useEffect } from 'react';
/** Pointer dismissal and roving arrow-key navigation for an action menu. */
export default function useMenu(ref, open, onClose) {
  useEffect(() => {
    if (!open) return undefined;
    const container = ref.current;
    const previousFocus = document.activeElement;
    const items = () => [...(container?.querySelectorAll('button[role="menuitem"]:not(:disabled), a[role="menuitem"]') || [])];
    const frame = requestAnimationFrame(() => items()[0]?.focus());
    function onPointer(event) { if (!container?.contains(event.target)) onClose(); }
    function onKey(event) {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); (previousFocus instanceof HTMLElement ? previousFocus : container?.querySelector('button'))?.focus(); return; }
      const options = items(); const index = options.indexOf(document.activeElement);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
        options[next]?.focus();
      } else if (event.key === 'Tab') onClose();
    }
    document.addEventListener('pointerdown', onPointer);
    container?.addEventListener('keydown', onKey);
    return () => { cancelAnimationFrame(frame); document.removeEventListener('pointerdown', onPointer); container?.removeEventListener('keydown', onKey); };
  }, [open, ref, onClose]);
}
