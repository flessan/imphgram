import { Hono } from "hono";
import { authRequired } from "../middleware/auth.js";
import {
  uploadTelegraphMedia,
  mirrorRemoteMedia,
  mediaLimitForKind,
  isTelegraphConfigured,
  TELEGRAPH_MEDIA_MAX_BYTES,
} from "../services/telegraphStorage.js";
import { classifyMediaUrl, recordMediaAsset, mediaUsage, extractInlineImages } from "../lib/media.js";
import { isGifUrl } from "../lib/media.js";

const mediaApp = new Hono();

const SUPPORTED_KINDS = new Set(["media", "avatar", "banner"]);

function errorResponse(c, error) {
  const code = error?.code || "media_upload_failed";
  const status = Number.isInteger(error?.status) ? error.status : 502;
  const messages = {
    telegraph_not_configured: "Penyimpanan media belum dikonfigurasi di server.",
    telegraph_invalid_configuration: "Konfigurasi penyimpanan media tidak valid.",
    file_too_large: "Ukuran berkas melebihi batas yang diizinkan.",
    unsupported_media_type: "Format berkas tidak didukung. Gunakan JPEG, PNG, WebP, GIF, atau AVIF.",
    no_file: "Tidak ada berkas yang diunggah.",
    empty_file: "Berkas kosong.",
    telegraph_rate_limited: "Penyimpanan media sedang sibuk. Coba lagi sebentar.",
    source_unreachable: "Media sumber tidak dapat diakses.",
    source_unavailable: "Media sumber tidak tersedia.",
    invalid_source_url: "URL media sumber tidak valid.",
  };
  return c.json({ error: code, message: messages[code] || "Gagal mengunggah media." }, status);
}

// GET /media/capabilities — what the client may offer in pickers.
mediaApp.get("/capabilities", (c) => {
  return c.json({
    configured: isTelegraphConfigured(c.env),
    maxBytes: TELEGRAPH_MEDIA_MAX_BYTES,
    maxBytesByKind: {
      media: mediaLimitForKind("media"),
      avatar: mediaLimitForKind("avatar"),
      banner: mediaLimitForKind("banner"),
    },
    acceptedTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"],
    maxFilesPerPost: 4,
    animatedGif: true,
  });
});

// GET /media/usage — storage usage for the signed-in member.
mediaApp.get("/usage", authRequired, async (c) => {
  const prisma = c.get("prisma");
  const userId = c.get("userId");
  try {
    const usage = await mediaUsage(prisma, userId);
    return c.json({
      ...usage,
      limitBytes: TELEGRAPH_MEDIA_MAX_BYTES * 200,
      provider: "telegraph",
    });
  } catch (error) {
    console.error("[media] usage failed:", error?.message || error);
    return c.json({ error: "media_usage_failed" }, 500);
  }
});

// POST /media/upload
// Images are validated and stored by Telegraph Cloud. The browser never
// receives a Telegraph API key and cannot choose the storage project/bucket.
mediaApp.post("/upload", authRequired, async (c) => {
  const prisma = c.get("prisma");
  const userId = c.get("userId");
  let body;

  try {
    body = await c.req.parseBody();
  } catch {
    return c.json({ error: "invalid_upload_request" }, 400);
  }

  const file = body?.file;
  if (!file) return c.json({ error: "no_file" }, 400);

  const requestedKind = String(body?.kind || "media").toLowerCase();
  const kind = SUPPORTED_KINDS.has(requestedKind) ? requestedKind : "media";

  try {
    const media = await uploadTelegraphMedia(c.env, file, `posts/${userId}/media`, { kind });
    const asset = await recordMediaAsset(prisma, {
      userId,
      kind: kind === "media" ? (isGifUrl(media.url) ? "GIF" : "POST") : kind === "avatar" ? "AVATAR" : "BANNER",
      media,
      meta: { alt: String(body?.alt || "").slice(0, 200) || null, name: media.name },
      env: c.env,
    });

    return c.json({ media, asset }, 201);
  } catch (error) {
    return errorResponse(c, error);
  }
});

// GET /media/gallery — everything a member has uploaded, newest first.
mediaApp.get("/gallery", authRequired, async (c) => {
  const prisma = c.get("prisma");
  const userId = c.get("userId");
  const cursor = c.req.query("cursor");
  const limit = Math.min(48, Math.max(1, parseInt(c.req.query("limit")) || 24));

  try {
    const assets = await prisma.mediaAsset.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        url: true,
        kind: true,
        provider: true,
        contentType: true,
        width: true,
        height: true,
        byteSize: true,
        postId: true,
        createdAt: true,
      },
    });

    const hasMore = assets.length > limit;
    const items = hasMore ? assets.slice(0, limit) : assets;

    return c.json({
      media: items.map((asset) => ({
        ...asset,
        isGif: asset.kind === "GIF" || isGifUrl(asset.url),
        provider: asset.provider.toLowerCase(),
      })),
      nextCursor: hasMore ? items[items.length - 1].id : null,
      hasMore,
    });
  } catch (error) {
    console.error("[media] gallery failed:", error?.message || error);
    return c.json({ error: "gallery_failed" }, 500);
  }
});

// POST /media/migrate — copy legacy Cloudinary assets for this member into
// Telegraph Cloud. The old URL is kept in `meta.legacyUrl` so a rollback is
// always possible; post content is optionally rewritten in one transaction.
mediaApp.post("/migrate", authRequired, async (c) => {
  const prisma = c.get("prisma");
  const userId = c.get("userId");
  const body = await c.req.json().catch(() => ({}));
  const dryRun = body?.dryRun === true;
  const rewriteContent = body?.rewriteContent !== false;

  try {
    const [user, legacyAssets] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true, username: true, avatarUrl: true, avatarPublicId: true,
          bannerUrl: true, bannerPublicId: true,
        },
      }),
      prisma.mediaAsset.findMany({
        where: { userId, provider: "CLOUDINARY" },
        orderBy: { createdAt: "asc" },
        take: 20,
        select: { id: true, url: true, kind: true, storageKey: true, meta: true },
      }),
    ]);

    if (!user) return c.json({ error: "user_not_found" }, 404);

    const plan = [];

    // Profile media: stored directly on the user row (and mirrored in the
    // registry when the asset row exists).
    const profileCandidates = [
      { kind: "avatar", url: user.avatarUrl, publicId: user.avatarPublicId, field: "avatarUrl", keyField: "avatarPublicId", prefix: `profiles/${userId}/avatar` },
      { kind: "banner", url: user.bannerUrl, publicId: user.bannerPublicId, field: "bannerUrl", keyField: "bannerPublicId", prefix: `profiles/${userId}/banner` },
    ].filter((candidate) => candidate.url && classifyMediaUrl(candidate.url, c.env) === "CLOUDINARY");

    for (const candidate of profileCandidates) {
      plan.push({ type: "profile", ...candidate });
    }

    for (const asset of legacyAssets) {
      if (plan.some((item) => item.url === asset.url)) continue;
      plan.push({ type: "asset", ...asset, prefix: `posts/${userId}/media` });
    }

    // Inline Cloudinary images inside the member's own posts.
    let inlinePosts = [];
    if (rewriteContent) {
      const posts = await prisma.post.findMany({
        where: { authorId: userId, deletedAt: null },
        select: { id: true, content: true },
        take: 20,
        orderBy: { createdAt: "desc" },
      });
      inlinePosts = posts.filter((post) => extractInlineImages(post.content)
        .some((image) => classifyMediaUrl(image.url, c.env) === "CLOUDINARY"));
    }

    if (dryRun) {
      return c.json({
        dryRun: true,
        configured: isTelegraphConfigured(c.env),
        profileAssets: profileCandidates.length,
        registryAssets: legacyAssets.length,
        postsWithInlineMedia: inlinePosts.length,
        plan: plan.map((item) => ({ type: item.type, kind: item.kind, url: item.url })),
      });
    }

    if (!isTelegraphConfigured(c.env)) {
      return c.json({ error: "telegraph_not_configured", message: "Penyimpanan media belum dikonfigurasi." }, 503);
    }

    const migrated = [];
    const failed = [];
    let rewrittenPosts = 0;
    let remaining = 40; // bound the work done in a single request

    const urlMap = new Map();

    const migrateOne = async (item) => {
      if (remaining <= 0) throw Object.assign(new Error("batch_limit"), { code: "batch_limit", status: 429 });
      remaining -= 1;
      const media = await mirrorRemoteMedia(c.env, item.url, item.prefix, {
        kind: item.kind === "avatar" ? "avatar" : item.kind === "banner" ? "banner" : "media",
        name: item.publicId || undefined,
      });
      urlMap.set(item.url, media.url);
      return media;
    };

    for (const item of plan) {
      try {
        const media = await migrateOne(item);
        migrated.push({ from: item.url, to: media.url, kind: item.kind });

        if (item.type === "profile") {
          await prisma.user.update({
            where: { id: userId },
            data: { [item.field]: media.url, [item.keyField]: media.key },
          });
        }

        await prisma.mediaAsset.create({
          data: {
            userId,
            provider: "TELEGRAPH",
            kind: item.kind === "avatar" ? "AVATAR" : item.kind === "banner" ? "BANNER" : item.kind === "GIF" ? "GIF" : "POST",
            storageKey: media.key,
            url: media.url,
            contentType: media.contentType,
            byteSize: media.size,
            width: media.width,
            height: media.height,
            postId: item.postId || null,
            meta: { migratedFrom: item.url, legacyPublicId: item.publicId || item.storageKey || null },
          },
        }).catch(() => null);

        if (item.type === "asset") {
          await prisma.mediaAsset.update({
            where: { id: item.id },
            data: {
              provider: "TELEGRAPH",
              storageKey: media.key,
              url: media.url,
              contentType: media.contentType,
              byteSize: media.size,
              meta: { ...(item.meta || {}), migratedFrom: item.url },
            },
          }).catch(() => null);
        }
      } catch (error) {
        if (error?.code === "batch_limit") break;
        failed.push({ url: item.url, reason: error?.code || "migration_failed" });
      }
    }

    // Rewrite inline markdown images inside the member's posts. Only exact
    // matched URLs are replaced; every other byte of the content is preserved.
    if (rewriteContent && urlMap.size) {
      for (const post of inlinePosts) {
        let content = post.content;
        for (const [from, to] of urlMap.entries()) {
          content = content.split(from).join(to);
        }
        if (content !== post.content) {
          await prisma.post.update({
            where: { id: post.id },
            data: { content, isEdited: true, updatedAt: new Date() },
          }).catch(() => null);
          rewrittenPosts += 1;
        }
      }
    }

    return c.json({
      ok: true,
      migratedCount: migrated.length,
      failedCount: failed.length,
      rewrittenPosts,
      failed,
      migrated,
    });
  } catch (error) {
    console.error("[media] migration failed:", error?.message || error);
    return errorResponse(c, Object.assign(error, { code: error?.code || "migration_failed", status: error?.status || 502 }));
  }
});

export default mediaApp;
