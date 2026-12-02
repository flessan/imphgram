// Utility untuk parse dan classify URLs untuk embed

const EMBED_PATTERNS = {
    youtube: /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i,
    spotify: /open\.spotify\.com\/(track|playlist|album|artist)\/([a-zA-Z0-9]+)/i,
    soundcloud: /soundcloud\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)/i,
    giphy: /giphy\.com\/gifs\/(?:[a-zA-Z0-9_-]+-)?([a-zA-Z0-9]+)/i,
    tenor: /tenor\.com\/(?:view|[a-zA-Z0-9_-]+)\/(?:[a-zA-Z0-9_-]+-)?([0-9]+)/i,
    twitter: /(?:twitter\.com|x\.com)\/([a-zA-Z0-9_]+)\/status\/([0-9]+)/i,
    tiktok: /tiktok\.com\/@([a-zA-Z0-9_.]+)\/video\/([0-9]+)/i,
    instagram: /instagram\.com\/(?:p|reel)\/([a-zA-Z0-9_-]+)/i,
    facebook: /facebook\.com\/(?:[^\/]+\/videos|watch\/?\?v=|video\.php\?v=)\/?([0-9]+)/i
};

/**
 * Classify URL ke tipe embed
 * @param {string} url - URL untuk di-classify
 * @returns {Object} { type, id, metadata }
 */
export function classifyUrl(value) {
    if (!value) return null;

    // Explicit embedUrl values can be older persisted records, so normalize them
    // here too instead of relying only on body-text URL extraction.
    const url = cleanUrlToken(String(value).trim());
    if (!url) return null;

    try {
        const parsed = new URL(url);
        if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    } catch {
        return null;
    }

    for (const [type, pattern] of Object.entries(EMBED_PATTERNS)) {
        const match = url.match(pattern);
        if (match) {
            return {
                type,
                url,
                id: match[match.length - 1], // ID terakhir biasanya yang paling spesifik
                metadata: type === 'spotify' ? { type: match[1] } : {}
            };
        }
    }

    // Default: rich link preview
    return {
        type: 'link',
        url,
        id: null,
        metadata: {}
    };
}

/**
 * Strip prose punctuation from a URL without removing balanced delimiters that
 * are part of a real path (for example, Wikipedia-style "(topic)" URLs).
 */
export function cleanUrlToken(value) {
    let url = String(value || '').replace(/[.,!?;:]+$/g, '');
    const pairs = { ')': '(', ']': '[', '}': '{' };
    while (pairs[url.at(-1)]) {
        const close = url.at(-1);
        const open = pairs[close];
        const closes = [...url].filter((char) => char === close).length;
        const opens = [...url].filter((char) => char === open).length;
        if (closes <= opens) break;
        url = url.slice(0, -1);
    }
    return url;
}

/**
 * Extract semua URLs dari text content
 * @param {string} text - Text content
 * @returns {Array<string>} Array of URLs
 */
export function extractUrls(text) {
    if (!text) return [];

    const urlRegex = /https?:\/\/[^\s<>"']+/g;
    const matches = text.match(urlRegex) || [];
    const normalized = matches
        .map(cleanUrlToken)
        .filter((url) => {
            try {
                const parsed = new URL(url);
                return parsed.protocol === 'http:' || parsed.protocol === 'https:';
            } catch {
                return false;
            }
        });

    return [...new Set(normalized)];
}

/**
 * Parse content dan extract embeds
 * @param {string} content - Post content
 * @returns {Array<Object>} Array of embed objects
 */
export function parseEmbeds(content) {
    const urls = extractUrls(content);
    return urls.map(url => classifyUrl(url)).filter(Boolean);
}

/**
 * Normalize media URLs for duplicate detection without changing the URL used to load it.
 * Tracking parameters and image cache-busters do not represent a different image asset.
 */
export function normalizeMediaResourceUrl(value) {
    const token = cleanUrlToken(String(value || '').trim());
    if (!token) return '';

    try {
        const parsed = new URL(token);
        if (!['http:', 'https:'].includes(parsed.protocol)) return '';
        parsed.hash = '';
        parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\\./i, '');

        const directImage = /\\.(avif|jpeg|jpg|gif|png|webp|svg)$/i.test(parsed.pathname);
        if (directImage) return parsed.origin + parsed.pathname;

        for (const key of [...parsed.searchParams.keys()]) {
            if (/^utm_/i.test(key) || ['fbclid', 'gclid', 'mc_cid', 'mc_eid', 'ref_src'].includes(key.toLowerCase())) {
                parsed.searchParams.delete(key);
            }
        }
        parsed.searchParams.sort();
        return parsed.origin + parsed.pathname + (parsed.search ? parsed.search : '');
    } catch {
        return token;
    }
}

export function sameMediaResource(first, second) {
    const normalizedFirst = normalizeMediaResourceUrl(first);
    return Boolean(normalizedFirst) && normalizedFirst === normalizeMediaResourceUrl(second);
}

/**
 * Pick one preview URL for a post without repeating registered attachments.
 * Explicit post embeds take priority, followed by links in the post body.
 */
export function getPostEmbed({ content = '', embedUrl = '', media = [] } = {}) {
    const attachedUrls = new Set((media || []).map((item) => normalizeMediaResourceUrl(item?.url)).filter(Boolean));
    const candidates = [
        ...(embedUrl ? [classifyUrl(embedUrl)] : []),
        ...parseEmbeds(content),
    ].filter(Boolean);
    const seen = new Set();

    return candidates.find((embed) => {
        const normalizedUrl = normalizeMediaResourceUrl(embed.url);
        if (!embed.url || attachedUrls.has(normalizedUrl) || seen.has(normalizedUrl)) return false;
        seen.add(normalizedUrl);
        return true;
    }) || null;
}

/**
 * Generate embed URL untuk iframe
 * @param {Object} embed - Embed object dari classifyUrl
 * @returns {string|null} Embed URL atau null jika tidak support iframe
 */
export function getEmbedUrl(embed) {
    if (!embed) return null;

    switch (embed.type) {
        case 'youtube':
            return `https://www.youtube.com/embed/${embed.id}`;

        case 'spotify':
            return `https://open.spotify.com/embed/${embed.metadata.type || 'track'}/${embed.id}`;

        case 'soundcloud':
            return `https://w.soundcloud.com/player/?url=${encodeURIComponent(embed.url)}&auto_play=false&visual=true`;

        case 'twitter':
            return null; // Twitter butuh special handling dengan oEmbed

        case 'tiktok':
            return null; // TikTok butuh special handling

        case 'instagram':
            return null; // Instagram butuh special handling

        default:
            return null;
    }
}

/**
 * Check apakah URL adalah direct image/GIF
 * @param {string} url - URL untuk di-check
 * @returns {boolean}
 */
export function isDirectImage(url) {
    if (!url) return false;
    return /\.(avif|jpeg|jpg|gif|png|webp|svg)(?:\?.*)?$/i.test(url);
}

/**
 * Check apakah URL adalah direct video
 * @param {string} url - URL untuk di-check
 * @returns {boolean}
 */
export function isDirectVideo(url) {
    if (!url) return false;
    return /\.(mp4|webm|mov|m4v)(?:\?.*)?$/i.test(url);
}