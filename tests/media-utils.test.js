import { describe, it, expect } from 'vitest';
import {
  extractImageUrls, stripImages, insertImageMarkdown, extractFileUrls, stripFileLinks, insertFileMarkdown, isGifUrl, isImageUrl,
  aspectRatioOf, mediaGridClass, DEFAULT_MAX_BYTES,
} from '../web/src/utils/media.js';

describe('extractImageUrls', () => {
  it('finds markdown and legacy HTML images once each', () => {
    const content = [
      'Halo ![pantai](https://telestorage.pages.dev/p/p1/media/a.png)',
      'dan <img src="https://telestorage.pages.dev/p/p1/media/b.gif" alt="gif">',
      'duplikat ![lagi](https://telestorage.pages.dev/p/p1/media/a.png)',
    ].join('\n');

    const images = extractImageUrls(content);
    expect(images).toHaveLength(2);
    expect(images[0]).toEqual({ url: 'https://telestorage.pages.dev/p/p1/media/a.png', alt: 'pantai' });
    expect(images[1].url).toContain('b.gif');
  });

  it('returns an empty array for text-only content', () => {
    expect(extractImageUrls('tidak ada gambar')).toEqual([]);
    expect(extractImageUrls(null)).toEqual([]);
  });
});

describe('generic file links', () => {
  it('extracts uploaded file links without treating image markdown as files', () => {
    const content = 'Dokumen [Panduan.pdf](https://telestorage.pages.dev/p/abcdefgh1234/media/panduan.pdf) dan ![gambar](https://telestorage.pages.dev/p/abcdefgh1234/media/a.png)';
    expect(extractFileUrls(content)).toEqual([{
      url: 'https://telestorage.pages.dev/p/abcdefgh1234/media/panduan.pdf',
      name: 'Panduan.pdf',
    }]);
  });

  it('strips file links and preserves normal text', () => {
    expect(stripFileLinks('Baca ini [tool.bin](https://telestorage.pages.dev/p/abcdefgh1234/media/tool.bin) ya'))
      .toBe('Baca ini  ya');
  });

  it('inserts file links as simple Markdown links for legacy draft compatibility', () => {
    expect(insertFileMarkdown('Catatan', 'https://telestorage.pages.dev/p/abcdefgh1234/media/tool.bin', 'tool.bin'))
      .toBe(['Catatan', '[tool.bin](https://telestorage.pages.dev/p/abcdefgh1234/media/tool.bin)'].join(String.fromCharCode(10).repeat(2)));
  });
});

describe('stripImages', () => {
  it('removes media but keeps prose', () => {
    const content = 'Halo dunia\n\n![a](https://x.dev/a.png)\n\nTerima kasih';
    expect(stripImages(content)).toBe('Halo dunia\n\nTerima kasih');
  });
});

describe('insertImageMarkdown', () => {
  it('appends new images with a blank line', () => {
    expect(insertImageMarkdown('teks', 'https://x.dev/a.png', 'foto'))
      .toBe('teks\n\n![foto](https://x.dev/a.png)');
    expect(insertImageMarkdown('', 'https://x.dev/a.png', 'foto'))
      .toBe('![foto](https://x.dev/a.png)');
  });

  it('sanitizes alt text', () => {
    expect(insertImageMarkdown('', 'https://x.dev/a.png', 'a[b]\\c'))
      .toBe('![abc](https://x.dev/a.png)');
  });
});

describe('media classification', () => {
  it('detects gifs and images', () => {
    expect(isGifUrl('https://x.dev/a.gif')).toBe(true);
    expect(isGifUrl('https://x.dev/a.gif?x=1')).toBe(true);
    expect(isGifUrl('https://x.dev/a.png')).toBe(false);
    expect(isImageUrl('https://x.dev/a.AVIF')).toBe(true);
    expect(isImageUrl('https://x.dev/a.mp4')).toBe(false);
  });

  it('picks grid classes by count', () => {
    expect(mediaGridClass(1)).toBe('media-grid single');
    expect(mediaGridClass(2)).toBe('media-grid two');
    expect(mediaGridClass(3)).toBe('media-grid three');
    expect(mediaGridClass(4)).toBe('media-grid four');
    expect(mediaGridClass(9)).toBe('media-grid many');
  });

  it('computes aspect ratios with a safe fallback', () => {
    expect(aspectRatioOf(1600, 900)).toBeCloseTo(1.78, 2);
    expect(aspectRatioOf(0, 0)).toBeCloseTo(4 / 3, 5);
    expect(aspectRatioOf(null, undefined)).toBeCloseTo(4 / 3, 5);
  });

  it('exposes per-kind limits that the UI displays', () => {
    expect(DEFAULT_MAX_BYTES.avatar).toBeLessThan(DEFAULT_MAX_BYTES.banner);
    expect(DEFAULT_MAX_BYTES.banner).toBeLessThanOrEqual(DEFAULT_MAX_BYTES.media);
    expect(DEFAULT_MAX_BYTES.file).toBe(10 * 1024 * 1024);
  });
});
