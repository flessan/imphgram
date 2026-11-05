// thio.cc.cd-inspired "playground" customization. Local-only, no account data.
export const PLAYGROUND_KEY = 'anmbz_playground';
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
export const DEFAULT_PLAYGROUND = { corners: 'soft', density: 'comfortable', motion: 'full', paper: 'plain' };

export function loadPlayground() {
  try {
    const raw = JSON.parse(localStorage.getItem(PLAYGROUND_KEY) || '{}');
    return {
      corners: CORNERS.some((c) => c.id === raw.corners) ? raw.corners : 'soft',
      density: DENSITIES.some((d) => d.id === raw.density) ? raw.density : 'comfortable',
      motion: MOTIONS.some((m) => m.id === raw.motion) ? raw.motion : 'full',
      paper: PAPERS.some((p) => p.id === raw.paper) ? raw.paper : 'plain',
    };
  } catch { return { ...DEFAULT_PLAYGROUND }; }
}
export function savePlayground(settings) {
  try { localStorage.setItem(PLAYGROUND_KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}
export function applyPlayground(settings) {
  const root = document.documentElement;
  const corner = CORNERS.find((c) => c.id === settings.corners) || CORNERS[1];
  root.dataset.corners = settings.corners;
  root.dataset.density = settings.density;
  root.dataset.motion = settings.motion;
  root.dataset.paper = settings.paper;
  root.style.setProperty('--panel-radius', `${corner.radius}px`);
  root.style.setProperty('--md-shape-corner-md', `${Math.max(6, corner.radius - 6)}px`);
  root.style.setProperty('--md-shape-corner-lg', `${Math.max(8, corner.radius - 2)}px`);
  root.style.setProperty('--md-shape-corner-xl', `${corner.radius + 4}px`);
}
export function bootPlayground() { applyPlayground(loadPlayground()); }
export function motionAllowed() {
  const settings = loadPlayground();
  if (settings.motion === 'off') return false;
  if (settings.motion === 'reduced') return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}
