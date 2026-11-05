// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { motionProfile, pop, listEnter, cleanupMotion } from '../../web/src/utils/motion.js';

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute('data-motion');
  window.matchMedia = vi.fn(() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
});

describe('anime.js motion profile', () => {
  it('defaults to full motion and honours the playground off/reduced settings', () => {
    expect(motionProfile()).toMatchObject({ level: 'full', enabled: true, reduced: false });
    localStorage.setItem('anmbz_playground', JSON.stringify({ motion: 'off' }));
    expect(motionProfile().enabled).toBe(false);
    localStorage.setItem('anmbz_playground', JSON.stringify({ motion: 'reduced' }));
    expect(motionProfile()).toMatchObject({ level: 'reduced', enabled: true, reduced: true });
  });

  it('respects prefers-reduced-motion even when the playground asks for full motion', () => {
    window.matchMedia = vi.fn(() => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    expect(motionProfile().reduced).toBe(true);
  });

  it('is a no-op when motion is disabled', () => {
    localStorage.setItem('anmbz_playground', JSON.stringify({ motion: 'off' }));
    const el = document.createElement('button');
    document.body.appendChild(el);
    expect(pop(el)).toBeNull();
    const list = document.createElement('div');
    const card = document.createElement('article');
    card.className = 'post-card';
    list.appendChild(card);
    expect(listEnter(list)).toBeNull();
    expect(card.style.opacity).toBe('');
    cleanupMotion(el);
    el.remove();
  });
});
