import { afterEach, describe, expect, it } from 'vitest';
import { updateSeo } from '../../web/src/utils/seo.js';

function meta(selector) {
  return document.head.querySelector(selector)?.getAttribute('content');
}

describe('route-aware SEO metadata', () => {
  afterEach(() => {
    document.head.innerHTML = '';
    document.title = '';
  });

  it('marks the public explore page indexable with a canonical URL', () => {
    updateSeo({ pathname: '/explore', search: '' });

    expect(document.title).toContain('Jelajahi Tulisan');
    expect(meta('meta[name="robots"]')).toContain('index,follow');
    expect(document.head.querySelector('link[rel="canonical"]').href).toBe('https://anon.thio.qzz.io/explore');
    expect(meta('meta[property="og:url"]')).toBe('https://anon.thio.qzz.io/explore');
  });

  it('keeps private and search-result pages out of search indexes', () => {
    updateSeo({ pathname: '/settings', search: '' });
    expect(meta('meta[name="robots"]')).toBe('noindex,follow');

    updateSeo({ pathname: '/explore', search: '?q=private+query' });
    expect(meta('meta[name="robots"]')).toBe('noindex,follow');
    expect(document.title).toBe('Hasil pencarian | Anonimbuz');
  });

  it('provides descriptive metadata for public profile, post, and tag routes', () => {
    updateSeo({ pathname: '/u/thio', search: '' });
    expect(document.title).toBe('Profil @thio | Anonimbuz');
    expect(meta('meta[name="robots"]')).toContain('index,follow');

    updateSeo({ pathname: '/p/post-123', search: '' });
    expect(meta('meta[property="og:type"]')).toBe('article');

    updateSeo({ pathname: '/tag/linux', search: '' });
    expect(document.title).toBe('Tulisan tentang #linux | Anonimbuz');
  });
});
