// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { loadPlayground, savePlayground, applyPlayground, DEFAULT_PLAYGROUND } from '../../web/src/utils/playground.js';

beforeEach(() => localStorage.clear());

describe('playground settings', () => {
  it('falls back to safe defaults for invalid stored values', () => {
    localStorage.setItem('anmbz_playground', JSON.stringify({ corners: 'nope', density: 42 }));
    expect(loadPlayground()).toEqual(DEFAULT_PLAYGROUND);
  });
  it('persists and applies appearance attributes without touching account data', () => {
    const next = { corners: 'round', density: 'compact', motion: 'reduced', paper: 'grid' };
    savePlayground(next);
    applyPlayground(next);
    expect(loadPlayground()).toEqual(next);
    expect(document.documentElement.dataset.corners).toBe('round');
    expect(document.documentElement.dataset.motion).toBe('reduced');
    expect(document.documentElement.style.getPropertyValue('--panel-radius')).toBe('24px');
    expect(localStorage.getItem('anomia_token')).toBeNull();
  });
});
