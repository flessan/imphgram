// Keep existing localStorage keys and accent indices; no account data changes.
export const ACCENT_PRESETS = [
  { name: 'Purple', dark: '#D0BCFF', light: '#6750A4', darkHover: '#E0D0FF', lightHover: '#5B4595', darkSoft: 'rgba(208,188,255,.12)', lightSoft: 'rgba(103,80,164,.08)' },
  { name: 'Blue', dark: '#A8C7FA', light: '#0B57D0', darkHover: '#C2D7FB', lightHover: '#0842A0', darkSoft: 'rgba(168,199,250,.12)', lightSoft: 'rgba(11,87,208,.08)' },
  { name: 'Green', dark: '#94d5b1', light: '#146C2E', darkHover: '#b4e4c9', lightHover: '#0D5521', darkSoft: 'rgba(148,213,177,.12)', lightSoft: 'rgba(20,108,46,.08)' },
  { name: 'Rose', dark: '#FFB2B9', light: '#BC1738', darkHover: '#FFC9CE', lightHover: '#A0142F', darkSoft: 'rgba(255,178,185,.12)', lightSoft: 'rgba(188,23,56,.08)' },
  { name: 'Teal', dark: '#78D9D2', light: '#006A65', darkHover: '#97E7E1', lightHover: '#005250', darkSoft: 'rgba(120,217,210,.12)', lightSoft: 'rgba(0,106,101,.08)' },
  { name: 'Orange', dark: '#FFB784', light: '#A83900', darkHover: '#FFCB9F', lightHover: '#8A2F00', darkSoft: 'rgba(255,183,132,.12)', lightSoft: 'rgba(168,57,0,.08)' },
  { name: 'Honey', dark: '#edbf76', light: '#8b5b16', darkHover: '#f6d399', lightHover: '#70470d', darkSoft: 'rgba(237,191,118,.12)', lightSoft: 'rgba(139,91,22,.09)' },
];
export function applyAccentColor(preset, theme) {
  if (!preset) return;
  const root = document.documentElement;
  const dark = theme === 'dark';
  root.style.setProperty('--md-primary', dark ? preset.dark : preset.light);
  root.style.setProperty('--color-accent', dark ? preset.dark : preset.light);
  root.style.setProperty('--color-accent-hover', dark ? preset.darkHover : preset.lightHover);
  root.style.setProperty('--color-accent-soft', dark ? preset.darkSoft : preset.lightSoft);
  root.style.setProperty('--md-primary-container', dark ? `${preset.dark}24` : preset.lightSoft);
  root.style.setProperty('--md-on-primary', dark ? '#252018' : '#ffffff');
  root.style.setProperty('--md-on-primary-container', dark ? preset.dark : preset.light);
}
