// Telegraph Cloud media adapter for Anonimbuz.
// All credentials stay on the Cloudflare Pages server. Never import this module
// from the browser bundle or return a storage credential to a client.

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const MAX_BANNER_BYTES = 4 * 1024 * 1024;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

const IMAGE_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/gif", "gif"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);

// Animated GIFs are uploaded as-is: the browser renders them natively and the
// `gif` extension is preserved so older clients (which used a GIF picker) keep
// producing the same markup.
const KIND_LIMITS = {
  avatar: MAX_AVATAR_BYTES,
  banner: MAX_BANNER_BYTES,
  media: MAX_MEDIA_BYTES,
  file: MAX_FILE_BYTES,
};

function storageConfig(env) {
  const baseUrl = String(env.TELEGRAPH_CLOUD_BASE_URL || "").trim().replace(/\/+$/, "");
  const projectId = String(env.TELEGRAPH_CLOUD_PROJECT_ID || "").trim();
  const bucket = String(env.TELEGRAPH_CLOUD_BUCKET || "media").trim();
  const apiKey = String(env.TELEGRAPH_CLOUD_API_KEY || "").trim();

  if (!baseUrl || !projectId || !apiKey) {
    const error = new Error("telegraph_not_configured");
    error.code = "telegraph_not_configured";
    error.status = 503;
    throw error;
  }

  let parsed;
  try {
    parsed = new URL(baseUrl);
  } catch {
    const error = new Error("telegraph_invalid_configuration");
    error.code = "telegraph_invalid_configuration";
    error.status = 503;
    throw error;
  }

  if (
    (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") ||
    parsed.username || parsed.password || parsed.search || parsed.hash || parsed.pathname !== "/" ||
    !/^[A-Za-z0-9_-]{8,64}$/.test(projectId) ||
    !/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/.test(bucket)
  ) {
    const error = new Error("telegraph_invalid_configuration");
    error.code = "telegraph_invalid_configuration";
    error.status = 503;
    throw error;
  }

  return { baseUrl, projectId, bucket, apiKey };
}

function mediaError(code, status) {
  const error = new Error(code);
  error.code = code;
  error.status = status;
  return error;
}

export function isTelegraphConfigured(env) {
  try {
    storageConfig(env);
    return true;
  } catch {
    return false;
  }
}

export async function detectImageType(file) {
  const bytes = new Uint8Array(await file.slice(0, 24).arrayBuffer());
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  const ascii = (start, length) => String.fromCharCode(...bytes.slice(start, start + length));

  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  if (ascii(4, 4) === "ftyp" && ["avif", "avis"].includes(ascii(8, 4))) return "image/avif";
  return null;
}

/**
 * Read pixel dimensions straight from the file header. This is intentionally
 * dependency-free (Cloudflare Pages Functions have a tight bundle budget) and
 * only used for layout hints, so an unknown format simply returns nulls.
 */
export async function readImageDimensions(file) {
  try {
    const buffer = new Uint8Array(await file.slice(0, 64 * 1024).arrayBuffer());
    const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const ascii = (start, length) => String.fromCharCode(...buffer.slice(start, start + length));

    // PNG: IHDR width/height at byte 16
    if (buffer[0] === 0x89 && ascii(1, 3) === "PNG" && buffer.length > 24) {
      return { width: view.getUint32(16), height: view.getUint32(20) };
    }

    // GIF: logical screen descriptor
    if (ascii(0, 3) === "GIF" && buffer.length > 10) {
      return { width: view.getUint16(6, true), height: view.getUint16(8, true) };
    }

    // JPEG: walk the segment markers until a start-of-frame is found
    if (buffer[0] === 0xff && buffer[1] === 0xd8) {
      let offset = 2;
      while (offset + 9 < buffer.length) {
        if (buffer[offset] !== 0xff) { offset += 1; continue; }
        const marker = buffer[offset + 1];
        const length = view.getUint16(offset + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) };
        }
        offset += 2 + length;
      }
    }

    // WebP (VP8X / VP8 / VP8L)
    if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP" && buffer.length > 30) {
      const chunk = ascii(12, 4);
      if (chunk === "VP8X") {
        const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16));
        const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16));
        return { width, height };
      }
      if (chunk === "VP8 " && buffer.length > 30) {
        return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
      }
      if (chunk === "VP8L" && buffer.length > 25) {
        const bits = buffer[21] | (buffer[22] << 8) | (buffer[23] << 16) | (buffer[24] << 24);
        return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
      }
    }

    // AVIF: dimensions live in an ispe box; scan for it.
    if (ascii(4, 4) === "ftyp") {
      const text = String.fromCharCode(...buffer.slice(0, Math.min(buffer.length, 4096)));
      const index = text.indexOf("ispe");
      if (index > 0 && index + 16 < buffer.length) {
        return { width: view.getUint32(index + 8), height: view.getUint32(index + 12) };
      }
    }
  } catch {
    // Dimension probing is best-effort only.
  }
  return { width: null, height: null };
}

function safePrefix(prefix) {
  const parts = String(prefix || "")
    .split("/")
    .map((part) => part.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 80))
    .filter(Boolean);

  if (!parts.length || parts.length > 4) {
    throw mediaError("invalid_media_location", 400);
  }
  return parts.join("/");
}

function encodeObjectKey(key) {
  return key.split("/").map(encodeURIComponent).join("/");
}

export function mediaLimitForKind(kind) {
  return KIND_LIMITS[kind] || MAX_MEDIA_BYTES;
}

export async function uploadTelegraphMedia(env, file, prefix, options = {}) {
  if (!file || typeof file.arrayBuffer !== "function" || typeof file.size !== "number") {
    throw mediaError("no_file", 400);
  }
  if (file.size < 1) throw mediaError("empty_file", 400);

  const limit = mediaLimitForKind(options.kind);
  if (file.size > limit) throw mediaError("file_too_large", 413);

  const contentType = await detectImageType(file);
  if (!contentType || !IMAGE_TYPES.has(contentType)) {
    throw mediaError("unsupported_media_type", 415);
  }

  const config = storageConfig(env);
  const extension = IMAGE_TYPES.get(contentType);
  const key = `${safePrefix(prefix)}/${crypto.randomUUID()}.${extension}`;
  const requestUrl = `${config.baseUrl}/api/storage/${config.bucket}/${encodeObjectKey(key)}`;

  let response;
  try {
    response = await fetch(requestUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": contentType,
        "Idempotency-Key": crypto.randomUUID(),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
      body: file,
    });
  } catch {
    throw mediaError("telegraph_unavailable", 503);
  }

  if (!response.ok) {
    // Do not reflect the upstream response: it can contain implementation or
    // provider details that should not be exposed to an Anonimbuz visitor.
    const status = response.status === 413 ? 413 : response.status === 429 ? 429 : 502;
    throw mediaError(status === 413 ? "file_too_large" : status === 429 ? "telegraph_rate_limited" : "telegraph_upload_failed", status);
  }

  const dimensions = await readImageDimensions(file);
  const url = `${config.baseUrl}/p/${encodeURIComponent(config.projectId)}/${config.bucket}/${encodeObjectKey(key)}`;
  return {
    key,
    url,
    contentType,
    size: file.size,
    width: dimensions?.width || null,
    height: dimensions?.height || null,
    isAnimatedGif: contentType === "image/gif",
    name: typeof file.name === "string" ? file.name.slice(0, 180) : `image.${extension}`,
  };
}

function originalFileName(file) {
  const raw = String(file?.name || "file").normalize("NFKC");
  const value = [...raw].map((character) => {
    const code = character.charCodeAt(0);
    return character === "/" || code === 92 || code < 32 || code === 127 ? "_" : character;
  }).join("");
  return value.replace(/[^A-Za-z0-9._ ()+-]/g, "_").slice(0, 160) || "file";
}

function extensionForFile(name) {
  const candidate = String(name || "file").split(".").pop();
  return /^[A-Za-z0-9]{1,12}$/.test(candidate) ? candidate.toLowerCase() : "bin";
}

/**
 * Upload arbitrary files without trusting the browser-provided MIME type.
 * Only a few passive formats get an inline content type; everything else is
 * stored as application/octet-stream so HTML/SVG/script uploads are downloads.
 */
export async function uploadTelegraphFile(env, file, prefix) {
  if (!file || typeof file.arrayBuffer !== "function" || typeof file.size !== "number") {
    throw mediaError("no_file", 400);
  }
  if (file.size < 1) throw mediaError("empty_file", 400);
  if (file.size > MAX_FILE_BYTES) throw mediaError("file_too_large", 413);

  const config = storageConfig(env);
  const name = originalFileName(file);
  const extension = extensionForFile(name);
  const header = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  let contentType = "application/octet-stream";

  const imageType = await detectImageType(file);
  if (imageType) contentType = imageType;
  else if (String.fromCharCode(...header.slice(0, 5)) === "%PDF-") contentType = "application/pdf";
  else if (header[0] === 0x50 && header[1] === 0x4b && header[2] === 0x03 && header[3] === 0x04) contentType = "application/zip";
  else if (header[0] === 0x1f && header[1] === 0x8b) contentType = "application/gzip";
  else if (String.fromCharCode(...header.slice(0, 4)) === "Rar!") contentType = "application/vnd.rar";

  const key = `${safePrefix(prefix)}/${crypto.randomUUID()}.${extension}`;
  const requestUrl = `${config.baseUrl}/api/storage/${config.bucket}/${encodeObjectKey(key)}`;
  let response;
  try {
    response = await fetch(requestUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": contentType,
        "Idempotency-Key": crypto.randomUUID(),
        "Cache-Control": "public, max-age=31536000, immutable",
      },
      body: file,
    });
  } catch {
    throw mediaError("telegraph_unavailable", 503);
  }

  if (!response.ok) {
    const status = response.status === 413 ? 413 : response.status === 429 ? 429 : 502;
    throw mediaError(status === 413 ? "file_too_large" : status === 429 ? "telegraph_rate_limited" : "telegraph_upload_failed", status);
  }

  const url = `${config.baseUrl}/p/${encodeURIComponent(config.projectId)}/${config.bucket}/${encodeObjectKey(key)}`;
  return {
    key,
    url,
    contentType,
    size: file.size,
    width: null,
    height: null,
    name,
    extension,
  };
}

export async function deleteTelegraphMedia(env, key) {
  // Only delete objects that match Anonimbuz-owned key namespaces. This also
  // means legacy Cloudinary public IDs are left untouched during migration.
  if (typeof key !== "string" || !/^(?:profiles|posts)\/[A-Za-z0-9_-]+\/(?:avatar|banner|media)\/[A-Za-z0-9._-]+$/.test(key)) {
    return false;
  }

  const config = storageConfig(env);
  const requestUrl = `${config.baseUrl}/api/storage/${config.bucket}/${encodeObjectKey(key)}`;
  let response;
  try {
    response = await fetch(requestUrl, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Idempotency-Key": crypto.randomUUID(),
      },
    });
  } catch {
    return false;
  }
  return response.ok || response.status === 404;
}

/**
 * Download a remote asset (used only by the explicit Cloudinary migration
 * endpoint) and re-upload it to Telegraph. Size-capped so a hostile or huge
 * remote file cannot exhaust the worker.
 */
async function readBoundedResponse(response, limit) {
  const reader = response.body?.getReader?.();
  if (!reader) {
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength > limit) throw mediaError("file_too_large", 413);
    return buffer;
  }

  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw mediaError("file_too_large", 413);
      }
      chunks.push(value);
    }
  } catch (error) {
    try { await reader.cancel(); } catch { /* already closed */ }
    throw error;
  }

  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return output.buffer;
}

/**
 * Download a remote asset (used only by the explicit Cloudinary migration
 * endpoint) and re-upload it to Telegraph. Only Cloudinary delivery hosts are
 * accepted, redirects are re-validated, and response bytes are capped before
 * they are fully buffered.
 */
export async function mirrorRemoteMedia(env, sourceUrl, prefix, options = {}) {
  if (!isTelegraphConfigured(env)) throw mediaError("telegraph_not_configured", 503);

  let url;
  try {
    url = new URL(String(sourceUrl));
  } catch {
    throw mediaError("invalid_source_url", 400);
  }

  const isCloudinaryHost = (hostname) => {
    const normalized = String(hostname || "").toLowerCase();
    return normalized === "res.cloudinary.com" || normalized === "cloudinary.com";
  };
  const isAllowedUrl = (candidate) =>
    candidate.protocol === "https:" &&
    isCloudinaryHost(candidate.hostname) &&
    !candidate.port &&
    !candidate.username &&
    !candidate.password;

  if (!isAllowedUrl(url)) throw mediaError("invalid_source_url", 400);

  const limit = mediaLimitForKind(options.kind);
  let response;
  let currentUrl = url;

  try {
    for (let hop = 0; hop <= 3; hop += 1) {
      if (!isAllowedUrl(currentUrl)) throw mediaError("invalid_source_url", 400);

      response = await fetch(currentUrl.toString(), {
        method: "GET",
        headers: { Accept: "image/*" },
        redirect: "manual",
      });

      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get("location");
      if (!location || hop === 3) throw mediaError("source_unavailable", 502);
      currentUrl = new URL(location, currentUrl);
    }
  } catch (error) {
    if (error?.code) throw error;
    throw mediaError("source_unreachable", 502);
  }

  if (!response?.ok) throw mediaError("source_unavailable", 502);
  const declared = Number(response.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > limit) throw mediaError("file_too_large", 413);

  const buffer = await readBoundedResponse(response, limit);
  const blob = new File([buffer], options.name || "migrated", {
    type: response.headers.get("content-type") || "",
  });
  return uploadTelegraphMedia(env, blob, prefix, options);
}

export const TELEGRAPH_MEDIA_MAX_BYTES = MAX_MEDIA_BYTES;
export const TELEGRAPH_FILE_MAX_BYTES = MAX_FILE_BYTES;
export const TELEGRAPH_AVATAR_MAX_BYTES = MAX_AVATAR_BYTES;
export const TELEGRAPH_BANNER_MAX_BYTES = MAX_BANNER_BYTES;
