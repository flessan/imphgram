// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  loadPlayground, savePlayground, applyPlayground, DEFAULT_PLAYGROUND,
  DEFAULT_THEME_MODE, DEFAULT_ACCENT_INDEX, THEME_MODES, CONTRASTS, FEED_WIDTHS,
} from '../../web/src/utils/playground.js';

beforeEach(() => localStorage.clear());

describe('playground settings', () => {
  it('defaults to a light blue interface with safe appearance fallbacks', () => {
    expect(DEFAULT_THEME_MODE).toBe('light');
    expect(DEFAULT_ACCENT_INDEX).toBe(1);
    expect(THEME_MODES.map((m) => m.id)).toEqual(['light', 'dark', 'system']);
    expect(CONTRASTS.map((c) => c.id)).toEqual(['normal', 'high']);
    expect(FEED_WIDTHS.map((f) => f.id)).toEqual(['standard', 'wide']);
    localStorage.setItem('anmbz_playground', JSON.stringify({ corners: 'nope', density: 42 }));
    expect(loadPlayground()).toEqual(DEFAULT_PLAYGROUND);
  });

  it('persists and applies appearance attributes without touching account data', () => {
    const next = { corners: 'round', density: 'compact', motion: 'reduced', paper: 'grid', contrast: 'high', feedWidth: 'wide' };
    savePlayground(next);
    applyPlayground(next);
    expect(loadPlayground()).toEqual(next);
    expect(document.documentElement.dataset.corners).toBe('round');
    expect(document.documentElement.dataset.motion).toBe('reduced');
    expect(document.documentElement.dataset.contrast).toBe('high');
    expect(document.documentElement.dataset.feedWidth).toBe('wide');
    expect(document.documentElement.style.getPropertyValue('--panel-radius')).toBe('24px');
    expect(document.documentElement.style.getPropertyValue('--feed-max')).toBe('840px');
    expect(localStorage.getItem('anomia_token')).toBeNull();
  });
});
