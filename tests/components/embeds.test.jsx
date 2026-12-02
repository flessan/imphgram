import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import api from '../../web/src/api.js';
import EmbedRenderer from '../../web/src/components/EmbedRenderer.jsx';
import { classifyUrl } from '../../web/src/utils/embedParser.js';

vi.mock('../../web/src/api.js', () => ({
  default: { get: vi.fn() },
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('EmbedRenderer', () => {
  it('keeps a usable rich-link card when metadata fetching fails', async () => {
    api.get.mockRejectedValueOnce(new Error('Preview unavailable'));
    const url = 'https://example.com/article';

    render(<EmbedRenderer embed={classifyUrl(url)} />);

    const card = await screen.findByRole('link', { name: /example\.com/i });
    expect(card.getAttribute('href')).toBe(url);
    expect(screen.getByText(url)).toBeTruthy();
  });

  it('renders Open Graph metadata and resolves relative thumbnails', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        title: 'A useful article',
        description: 'An article summary.',
        domain: 'sample.com',
        thumbnail: '/images/preview.jpg',
      },
    });

    render(<EmbedRenderer embed={classifyUrl('https://sample.com/article')} />);

    expect(await screen.findByText('A useful article')).toBeTruthy();
    expect(screen.getByText('An article summary.')).toBeTruthy();
    expect(document.querySelector('.embed-rich-preview img')?.getAttribute('src')).toBe('https://sample.com/images/preview.jpg');
  });

  it('does not repeat a link thumbnail already present in post media', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        title: 'Same photo article',
        description: 'This uses the attached image.',
        domain: 'sample.com',
        thumbnail: 'https://cdn.sample.com/photo.jpg?size=large',
      },
    });

    const { container } = render(
      <EmbedRenderer
        embed={classifyUrl('https://sample.com/article')}
        media={[{ url: 'https://cdn.sample.com/photo.jpg?size=small' }]}
      />,
    );

    expect(await screen.findByText('Same photo article')).toBeTruthy();
    expect(container.querySelector('.embed-rich-preview img')).toBeNull();
  });

  it('renders provider players for supported video and music links', () => {
    const { container } = render(<EmbedRenderer embed={classifyUrl('https://youtu.be/abcdefghijk')} />);
    const frame = container.querySelector('iframe');
    expect(frame.getAttribute('src')).toBe('https://www.youtube.com/embed/abcdefghijk');
  });
});
