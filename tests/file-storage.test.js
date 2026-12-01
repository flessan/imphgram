import { afterEach, describe, expect, it, vi } from 'vitest';
import { File } from 'node:buffer';
import { uploadTelegraphFile } from '../functions/api/services/telegraphStorage.js';

const env = {
  TELEGRAPH_CLOUD_BASE_URL: 'https://telestorage.pages.dev',
  TELEGRAPH_CLOUD_PROJECT_ID: 'abcdefgh1234',
  TELEGRAPH_CLOUD_BUCKET: 'media',
  TELEGRAPH_CLOUD_API_KEY: 'test-storage-key',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('generic Telegraph Cloud file uploads', () => {
  it('stores arbitrary BIN files as octet-stream with the original extension', async () => {
    const fetchMock = vi.fn(async (_url, init) => {
      expect(init.method).toBe('PUT');
      return new Response(null, { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const file = new File([new Uint8Array([0, 1, 2, 3, 255])], 'portable-tool.bin', {
      type: 'application/x-msdownload',
    });
    const result = await uploadTelegraphFile(env, file, 'posts/u_ana/media');

    expect(result.name).toBe('portable-tool.bin');
    expect(result.extension).toBe('bin');
    expect(result.contentType).toBe('application/octet-stream');
    expect(result.url.endsWith('.bin')).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not serve uploaded HTML as an inline executable document', async () => {
    const fetchMock = vi.fn(async () => new Response(null, { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const file = new File(['<script>alert(1)</script>'], 'readme.html', { type: 'text/html' });
    const result = await uploadTelegraphFile(env, file, 'posts/u_ana/media');

    expect(result.contentType).toBe('application/octet-stream');
    expect(result.extension).toBe('html');
  });

  it('rejects oversized files before contacting storage', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const file = new File([new Uint8Array(25 * 1024 * 1024 + 1)], 'large.bin');
    await expect(uploadTelegraphFile(env, file, 'posts/u_ana/media')).rejects.toMatchObject({
      code: 'file_too_large',
      status: 413,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
