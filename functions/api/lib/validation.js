// functions/api/lib/validation.js
//
// Small validators shared by routes. Keeping them together makes the rules
// easy to audit and reuse in tests.

export function clampString(value, maxLength) {
  if (value === undefined || value === null) return undefined;
  return String(value).slice(0, maxLength);
}

export function parsePositiveInt(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  const parsed = parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

export function isValidHttpUrl(value) {
  if (!value) return false;
  try {
    const url = new URL(String(value));
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isSafeHandle(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_]{3,20}$/.test(value);
}

/**
 * Reject inline markdown images that do not point at the configured storage
 * origin. Legacy content (Cloudinary) is still accepted when it already exists
 * in the incoming document, so editing old posts never breaks them.
 */
export function findUntrustedInlineMedia(content, trustedOrigin, legacyContent = '') {
  const value = String(content || '');
  const legacy = new Set(
    (String(legacyContent || '').match(/https?:\/\/[^\s)"']+/g) || []),
  );

  const candidates = [];
  const markdown = /!\[[^\]]*\]\(\s*(https?:\/\/[^\s)]+)/gi;
  const html = /<(?:img|video|source)\b[^>]*\bsrc\s*=\s*["'](https?:\/\/[^"']+)["']/gi;
  let match;
  while ((match = markdown.exec(value))) candidates.push(match[1]);
  while ((match = html.exec(value))) candidates.push(match[1]);

  if (!candidates.length) return [];

  return candidates.filter((candidate) => {
    if (legacy.has(candidate)) return false;
    if (!trustedOrigin) return true;
    try {
      const url = new URL(candidate);
      return url.origin !== trustedOrigin || !url.pathname.startsWith('/p/');
    } catch {
      return true;
    }
  });
}

export function trustedMediaOrigin(env) {
  const base = String(env?.TELEGRAPH_CLOUD_BASE_URL || '').trim();
  if (!base) return null;
  try {
    return new URL(base).origin;
  } catch {
    return null;
  }
}

export default {
  clampString,
  parsePositiveInt,
  isValidHttpUrl,
  isSafeHandle,
  findUntrustedInlineMedia,
  trustedMediaOrigin,
};
