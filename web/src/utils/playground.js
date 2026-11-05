// Local-only appearance playground. No account data is touched.
export const PLAYGROUND_KEY = 'anmbz_playground';
export const DEFAULT_THEME_MODE = 'light';
export const DEFAULT_ACCENT_INDEX = 1; // Blue

export const THEME_MODES = [
  { id: 'light', label: 'Terang' },
  { id: 'dark', label: 'Gelap' },
  { id: 'system', label: 'Sistem' },
];
export const CORNERS = [
  { id: 'sharp', label: 'Tegas', radius: 8 },
  { id: 'soft', label: 'Lembut', radius: 16 },
  { id: 'round', label: 'Bulat', radius: 24 },
];
export const DENSITIES = [
  { id: 'comfortable', label: 'Lega' },
  { id: 'compact', label: 'Ringkas' },
];
export const MOTIONS = [
  { id: 'full', label: 'Penuh' },
  { id: 'reduced', label: 'Hemat' },
  { id: 'off', label: 'Mati' },
];
export const PAPERS = [
  { id: 'plain', label: 'Polos' },
  { id: 'dotted', label: 'Titik' },
  { id: 'grid', label: 'Kotak' },
];
export const CONTRASTS = [
  { id: 'normal', label: 'Normal' },
  { id: 'high', label: 'Tinggi' },
];
export const FEED_WIDTHS = [
  { id: 'standard', label: 'Standar', max: 720 },
  { id: 'wide', label: 'Lebar', max: 840 },
];
export const DEFAULT_PLAYGROUND = { corners: 'soft', density: 'comfortable', motion: 'full', paper: 'plain', contrast: 'normal', feedWidth: 'standard' };

const pick = (list, value, fallback) => (list.some((item) => item.id === value) ? value : fallback);

export function loadPlayground() {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYGROUND_KEY) || '{}');
    return {
      corners: pick(CORNERS, raw.corners, DEFAULT_PLAYGROUND.corners),
      density: pick(DENSITIES, raw.density, DEFAULT_PLAYGROUND.density),
      motion: pick(MOTIONS, raw.motion, DEFAULT_PLAYGROUND.motion),
      paper: pick(PAPERS, raw.paper, DEFAULT_PLAYGROUND.paper),
      contrast: pick(CONTRASTS, raw.contrast, DEFAULT_PLAYGROUND.contrast),
      feedWidth: pick(FEED_WIDTHS, raw.feedWidth, DEFAULT_PLAYGROUND.feedWidth),
    };
  } catch { return { ...DEFAULT_PLAYGROUND }; }
}
export function savePlayground(settings) {
  try { localStorage.setItem(PLAYGROUND_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}
export function applyPlayground(settings) {
  const root = document.documentElement;
  const corner = CORNERS.find((c) => c.id === settings.corners) || CORNERS[1];
  const feed = FEED_WIDTHS.find((f) => f.id === settings.feedWidth) || FEED_WIDTHS[0];
  root.dataset.corners = settings.corners;
  root.dataset.density = settings.density;
  root.dataset.motion = settings.motion;
  root.dataset.paper = settings.paper;
  root.dataset.contrast = settings.contrast;
  root.dataset.feedWidth = settings.feedWidth;
  root.style.setProperty('--panel-radius', `${corner.radius}px`);
  root.style.setProperty('--md-shape-corner-md', `${Math.max(6, corner.radius - 6)}px`);
  root.style.setProperty('--md-shape-corner-lg', `${Math.max(8, corner.radius - 2)}px`);
  root.style.setProperty('--md-shape-corner-xl', `${corner.radius + 4}px`);
  root.style.setProperty('--feed-max', `${feed.max}px`);
}
export function bootPlayground() { applyPlayground(loadPlayground()); }
export function motionAllowed() {
  const settings = loadPlayground();
  if (settings.motion === 'off') return false;
  if (settings.motion === 'reduced') return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
