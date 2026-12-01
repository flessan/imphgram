// web/src/utils/media.js
//
// Client-side media helpers: upload with progress, markdown image extraction,
// aspect-ratio layout classes and URL classification for the gallery/media tab.

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
export const ACCEPT_ATTRIBUTE = '';

export const DEFAULT_MAX_BYTES = {
  media: 5 * 1024 * 1024,
  file: 10 * 1024 * 1024,
  avatar: 2 * 1024 * 1024,
  banner: 4 * 1024 * 1024,
};

const MARKDOWN_IMAGE = /!\[([^\]]{0,200})\]\(\s*(https?:\/\/[^\s)]+)(?:\s+"[^"]*")?\s*\)/gi;
const HTML_IMAGE = /<img\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)["'][^>]*>/gi;

/** Every inline image URL in a markdown/HTML post body, de-duplicated. */
export function extractImageUrls(content) {
  const text = String(content || '');
  const urls = [];
  const seen = new Set();
  let match;

  while ((match = MARKDOWN_IMAGE.exec(text))) {
    const url = match[2];
    if (!seen.has(url)) { seen.add(url); urls.push({ url, alt: match[1] || '' }); }
  }
  while ((match = HTML_IMAGE.exec(text))) {
    const url = match[1];
    if (!seen.has(url)) { seen.add(url); urls.push({ url, alt: '' }); }
  }
  return urls;
}

/** Remove all inline images from a body (used for "text only" previews). */
export function stripImages(content) {
  return String(content || '')
    .replace(MARKDOWN_IMAGE, '')
    .replace(HTML_IMAGE, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function insertImageMarkdown(content, url, alt = 'gambar') {
  const safeAlt = String(alt || 'gambar').replace(/[[\]\\]/g, '').slice(0, 80);
  const markdown = `![${safeAlt}](${url})`;
  const current = String(content || '');
  return current.trim() ? `${current.trimEnd()}${String.fromCharCode(10).repeat(2)}${markdown}` : markdown;
}

const MARKDOWN_FILE = /(?<!!)\[([^\]]{1,180})\]\((https?:\/\/[^\s)]+\/p\/[A-Za-z0-9_-]{8,64}\/[^\s)]+)\)/gi;

export function extractFileUrls(content) {
  const value = String(content || '');
  const files = [];
  const seen = new Set();
  let match;
  while ((match = MARKDOWN_FILE.exec(value))) {
    if (seen.has(match[2])) continue;
    seen.add(match[2]);
    files.push({ url: match[2], name: match[1] || 'Berkas' });
  }
  return files;
}

export function stripFileLinks(content) {
  return String(content || '').replace(MARKDOWN_FILE, '').replace(/\n{3,}/g, '\n\n').trim();
}

export function insertFileMarkdown(content, url, name = 'Berkas') {
  const safeName = [...String(name || 'Berkas')].filter((char) => char !== '[' && char !== ']' && char.charCodeAt(0) !== 92).join('').slice(0, 160);
  const markdown = `[${safeName}](${url})`;
  const current = String(content || '');
  return current.trim() ? current.trimEnd() + String.fromCharCode(10, 10) + markdown : markdown;
}

export function isGifUrl(url) {
  return /\.gif(?:[?#]|$)/i.test(String(url || ''));
}

export function isImageUrl(url) {
  return /\.(jpe?g|png|gif|webp|avif)(?:[?#]|$)/i.test(String(url || ''));
}

/** Layout hint so a grid reserves space before the image loads (no CLS). */
export function aspectRatioOf(width, height, fallback = 4 / 3) {
  if (!width || !height || width <= 0 || height <= 0) return fallback;
  return width / height;
}

export function mediaGridClass(count) {
  if (count <= 1) return 'media-grid single';
  if (count === 2) return 'media-grid two';
  if (count === 3) return 'media-grid three';
  if (count === 4) return 'media-grid four';
  return 'media-grid many';
}

/**
 * Upload a single file through /api/media/upload with progress reporting.
 * Returns the media descriptor produced by the server.
 */
export async function uploadMedia(api, file, { kind = 'media', onProgress, signal } = {}) {
  if (!file) throw new Error('Tidak ada berkas yang dipilih.');
  const form = new FormData();
  form.append('file', file);
  form.append('kind', kind);

  const response = await api.post('/media/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 90000,
    signal,
    onUploadProgress: (event) => {
      if (!onProgress) return;
      const total = event.total || file.size || 1;
      onProgress(Math.min(100, Math.round((event.loaded / total) * 100)));
    },
  }).catch((error) => {
    if (error?.code === 'ERR_CANCELED') {
      const cancelled = new Error('upload_cancelled');
      cancelled.cancelled = true;
      throw cancelled;
    }
    throw error;
  });

  const media = response?.data?.media;
  if (!media?.url) throw new Error('Server tidak mengembalikan URL media.');
  return media;
}

/** File-saver used by the data export page. */
export function downloadJson(filename, payload) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default {
  ACCEPTED_IMAGE_TYPES,
  ACCEPT_ATTRIBUTE,
  DEFAULT_MAX_BYTES,
  extractImageUrls,
  stripImages,
  insertImageMarkdown,
  isGifUrl,
  extractFileUrls,
  stripFileLinks,
  insertFileMarkdown,
  isImageUrl,
  aspectRatioOf,
  mediaGridClass,
  uploadMedia,
  downloadJson,
};
