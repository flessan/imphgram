import { describe, expect, it } from 'vitest';
import { classifyUrl, extractUrls, getEmbedUrl, getPostEmbed, parseEmbeds } from '../web/src/utils/embedParser.js';

describe('embed URL parsing', () => {
  it('removes sentence punctuation without losing query strings', () => {
    expect(extractUrls('Baca ini: https://example.com/story?ref=post.')).toEqual([
      'https://example.com/story?ref=post',
    ]);
  });

  it('preserves Spotify resource types in its iframe URL', () => {
    const embed = classifyUrl('https://open.spotify.com/album/abc123');
    expect(embed.type).toBe('spotify');
    expect(getEmbedUrl(embed)).toBe('https://open.spotify.com/embed/album/abc123');
  });

  it('selects a rich text URL even when the post has image attachments', () => {
    const embed = getPostEmbed({
      content: 'Lihat juga https://example.com/read-more.',
      media: [{ url: 'https://telestorage.pages.dev/photo.jpg' }],
    });
    expect(embed).toMatchObject({ type: 'link', url: 'https://example.com/read-more' });
  });

  it('does not render a registered attachment twice as a link preview', () => {
    const imageUrl = 'https://telestorage.pages.dev/photo.jpg';
    expect(getPostEmbed({
      content: 'https://telestorage.pages.dev/photo.jpg',
      media: [{ url: imageUrl }],
    })).toBeNull();
  });

  it('deduplicates image URLs when only cache query parameters differ', () => {
    const imageUrl = 'https://telestorage.pages.dev/photo.jpg';
    expect(getPostEmbed({
      embedUrl: `${imageUrl}?v=2`,
      media: [{ url: `${imageUrl}?v=1` }],
    })).toBeNull();
  });

  it('prioritizes the explicit embed URL and avoids duplicates', () => {
    const embed = getPostEmbed({
      embedUrl: 'https://youtu.be/abcdefghijk',
      content: 'https://youtu.be/abcdefghijk and https://example.com/second',
    });
    expect(embed.type).toBe('youtube');
    expect(embed.url).toBe('https://youtu.be/abcdefghijk');
    expect(parseEmbeds('https://example.com/one https://example.com/two')).toHaveLength(2);
  });
});
