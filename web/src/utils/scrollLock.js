// Keep all overlays on one reference-counted body scroll lock.
// Independent modal and lightbox locks can otherwise restore stale overflow styles.
let activeLocks = 0;
let previousOverflow = '';

export function acquireBodyScrollLock() {
  if (typeof document === 'undefined' || !document.body) return () => {};

  if (activeLocks === 0) {
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  activeLocks += 1;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    activeLocks = Math.max(0, activeLocks - 1);

    if (activeLocks === 0 && typeof document !== 'undefined' && document.body) {
      document.body.style.overflow = previousOverflow;
      previousOverflow = '';
    }
  };
}
