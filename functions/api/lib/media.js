// functions/api/lib/media.js
//
// Media helpers shared by the API routes:
//   * classification of Telegraph vs legacy Cloudinary vs external URLs
//   * extraction of inline media from post/comment markdown
//   * writing MediaAsset rows so galleries, quotas and migrations have data
//
// Nothing in here performs network calls on the read path.

export const TELEGRAPH_URL_PATTERN = /\/p\/[A-Za-z0-9_-]{8,64}\//;
export const CLOUDINARY_URL_PATTERN = /res\.cloudinary\.com|cloudinary\.com\/[^/]+\/(?:image|video|raw)\/upload/i;

const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif'];

export function classifyMediaUrl(url, env) {
  const value = String(url || '').trim();
  if (!value) return 'EXTERNAL';

  const base = String(env?.TELEGRAPH_CLOUD_BASE_URL || '').trim().replace(/\/+$/, '');
  if (base && value.startsWith(`${base}/p/`)) return 'TELEGRAPH';
  if (CLOUDINARY_URL_PATTERN.test(value)) return 'CLOUDINARY';
  if (TELEGRAPH_URL_PATTERN.test(value)) return 'TELEGRAPH';
  return 'EXTERNAL';
}

export function isGifUrl(url) {
  return /\.gif(?:[?#]|$)/i.test(String(url || ''));
}

/**
 * Inline images written by the composer as markdown: ![alt](url)
 * Also understands the legacy HTML <img> form so old content is indexed.
 */
export function extractInlineImages(content) {
  const value = String(content || '');
  const found = [];
  const seen = new Set();

  const markdown = /!\[([^\]]{0,200})\]\(\s*(https?:\/\/[^\s)]+)(?:\s+"[^"]*")?\s*\)/gi;
  let match;
  while ((match = markdown.exec(value))) {
    const url = match[2];
    if (seen.has(url)) continue;
    seen.add(url);
    found.push({ url, alt: (match[1] || '').slice(0, 200) });
  }

  const html = /<img\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)["'][^>]*>/gi;
  while ((match = html.exec(value))) {
    const url = match[1];
    if (seen.has(url)) continue;
    seen.add(url);
    const altMatch = match[0].match(/\balt\s*=\s*["']([^"']*)["']/i);
    found.push({ url, alt: (altMatch?.[1] || '').slice(0, 200) });
  }

  return found;
}

export function looksLikeImageUrl(url) {
  const value = String(url || '');
  if (!/^https?:\/\//i.test(value)) return false;
  const withoutQuery = value.split(/[?#]/)[0].toLowerCase();
  return IMAGE_EXTENSIONS.some((extension) => withoutQuery.endsWith(`.${extension}`));
}

/**
 * Files inserted by the chat-style composer use ordinary Markdown links.
 * Only provider-owned URLs are indexed, so outbound links are never treated
 * as uploads or attachment permissions.
 */
export function extractInlineFiles(content) {
  const value = String(content || '');
  const markdown = /(?<!!)\\[([^\\]]{1,180})\\]\\(\\s*(https?:\\/\\/[^\\s)]+)\\s*\\)/gi;
  const found = [];
  const seen = new Set();
  let match;
  while ((match = markdown.exec(value))) {
    const url = match[2];
    if (seen.has(url)) continue;
    seen.add(url);
    found.push({ url, name: (match[1] || 'Berkas').slice(0, 180) });
  }
  return found;
}

/**
 * Record every inline image of a post/comment in the media registry.
 * Failures are swallowed: media bookkeeping must never break publishing.
 */
export async function syncInlineMedia(prisma, { userId, postId = null, content, kind = 'POST', env }) {
  const images = extractInlineImages(content).map((item) => ({ ...item, assetKind: kind === 'COMMENT' ? 'COMMENT' : isGifUrl(item.url) ? 'GIF' : 'POST' }));
  const files = kind === 'COMMENT' ? [] : extractInlineFiles(content)
    .filter((item) => classifyMediaUrl(item.url, env) === 'TELEGRAPH')
    .map((item) => ({ ...item, assetKind: 'FILE' }));
  const assets = [...images, ...files];
  if (!assets.length) return [];

  const created = [];
  for (const item of assets) {
    try {
      const provider = classifyMediaUrl(item.url, env);
      const existing = await prisma.mediaAsset.findFirst({
        where: item.assetKind === 'FILE'
          ? { url: item.url, userId: userId || null, postId: null }
          : { url: item.url, postId: postId || undefined },
        select: { id: true },
      });
      if (existing) {
        if (item.assetKind === 'FILE' && postId) {
          await prisma.mediaAsset.update({
            where: { id: existing.id },
            data: { postId },
          });
        }
        continue;
      }

      created.push(await prisma.mediaAsset.create({
        data: {
          userId: userId || null,
          postId: postId || null,
          provider,
          kind: item.assetKind,
          url: item.url,
          meta: item.assetKind === 'FILE'
            ? { name: item.name || 'Berkas', source: 'inline-file-link' }
            : { alt: item.alt || '', source: 'inline-markdown' },
        },
      }));
    } catch (error) {
      console.error('[media] Failed to index inline media:', error?.message || error);
    }
  }
  return created;
}

export async function recordMediaAsset(prisma, { userId, kind, meta = null, env, media }) {
  if (!media?.url) return null;
  try {
    return await prisma.mediaAsset.create({
      data: {
        userId: userId || null,
        provider: classifyMediaUrl(media.url, env),
        kind,
        storageKey: media.key || null,
        url: media.url,
        contentType: media.contentType || null,
        byteSize: Number.isFinite(media.size) ? media.size : null,
        width: Number.isFinite(media.width) ? media.width : null,
        height: Number.isFinite(media.height) ? media.height : null,
        meta: meta || { name: media.name || null },
      },
    });
  } catch (error) {
    console.error('[media] Failed to record media asset:', error?.message || error);
    return null;
  }
}

/**
 * Storage usage for the settings page. Counts only Telegraph assets because
 * Cloudinary/EXTERNAL entries are legacy references we do not control.
 */
export async function mediaUsage(prisma, userId) {
  const [aggregate, count, recent] = await Promise.all([
    prisma.mediaAsset.aggregate({
      where: { userId, provider: 'TELEGRAPH' },
      _sum: { byteSize: true },
    }),
    prisma.mediaAsset.count({ where: { userId, provider: 'TELEGRAPH' } }),
    prisma.mediaAsset.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 12,
      select: { id: true, url: true, kind: true, provider: true, createdAt: true, byteSize: true, contentType: true },
    }),
  ]);

  return {
    bytes: aggregate._sum.byteSize || 0,
    count,
    recent,
  };
}
