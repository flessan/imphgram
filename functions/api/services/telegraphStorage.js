// Telegraph Cloud media adapter for Anonimbuz.
// All credentials stay on the Cloudflare Pages server. Never import this module
// from the browser bundle or return a storage credential to a client.

const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

const IMAGE_TYPES = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/gif", "gif"],
  ["image/webp", "webp"],
  ["image/avif", "avif"],
]);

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

async function detectImageType(file) {
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const starts = (...values) => values.every((value, index) => bytes[index] === value);
  const ascii = (start, length) => String.fromCharCode(...bytes.slice(start, start + length));

  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (ascii(0, 6) === "GIF87a" || ascii(0, 6) === "GIF89a") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") return "image/webp";
  if (ascii(4, 4) === "ftyp" && ["avif", "avis"].includes(ascii(8, 4))) return "image/avif";
  return null;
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

export async function uploadTelegraphMedia(env, file, prefix) {
  if (!file || typeof file.arrayBuffer !== "function" || typeof file.size !== "number") {
    throw mediaError("no_file", 400);
  }
  if (file.size < 1) throw mediaError("empty_file", 400);
  if (file.size > MAX_MEDIA_BYTES) throw mediaError("file_too_large", 413);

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

  const url = `${config.baseUrl}/p/${encodeURIComponent(config.projectId)}/${config.bucket}/${encodeObjectKey(key)}`;
  return {
    key,
    url,
    contentType,
    size: file.size,
    name: typeof file.name === "string" ? file.name.slice(0, 180) : `image.${extension}`,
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

export const TELEGRAPH_MEDIA_MAX_BYTES = MAX_MEDIA_BYTES;
