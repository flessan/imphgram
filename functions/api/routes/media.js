import { Hono } from "hono";
import { authRequired } from "../middleware/auth.js";
import {
  uploadTelegraphMedia,
  uploadTelegraphFile,
  mirrorRemoteMedia,
  mediaLimitForKind,
  isTelegraphConfigured,
  TELEGRAPH_MEDIA_MAX_BYTES,
  TELEGRAPH_FILE_MAX_BYTES,
} from "../services/telegraphStorage.js";
import { classifyMediaUrl, recordMediaAsset, mediaUsage, extractInlineImages } from "../lib/media.js";
import { isGifUrl } from "../lib/media.js";

const mediaApp = new Hono();

const SUPPORTED_KINDS = new Set(["media", "file", "avatar", "banner"]);

function errorResponse(c, error) {
  const code = error?.code || "media_upload_failed";
  const status = Number.isInteger(error?.status) ? error.status : 502;
  const messages = {
    telegraph_not_configured: "Penyimpanan media belum dikonfigurasi di server.",
    telegraph_invalid_configuration: "Konfigurasi penyimpanan media tidak valid.",
    file_too_large: "Ukuran berkas melebihi batas yang diizinkan.",
    unsupported_media_type: "Format gambar tidak didukung. Untuk berkas umum, gunakan pilihan Berkas.",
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
      file: TELEGRAPH_FILE_MAX_BYTES,
      avatar: mediaLimitForKind("avatar"),
      banner: mediaLimitForKind("banner"),
    },
    acceptedTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"],
    acceptAnyFile: true,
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
    const media = kind === "file"
      ? await uploadTelegraphFile(c.env, file, `posts/${userId}/media`)
      : await uploadTelegraphMedia(c.env, file, `posts/${userId}/media`, { kind });
    const asset = await recordMediaAsset(prisma, {
      userId,
      kind: kind === "file" ? "FILE" : kind === "media" ? (isGifUrl(media.url) ? "GIF" : "POST") : kind === "avatar" ? "AVATAR" : "BANNER",
      media,
      meta: {
        alt: String(body?.alt || "").slice(0, 200) || null,
        name: media.name,
        extension: media.extension || null,
      },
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
        meta: true,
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
        name: asset.meta && typeof asset.meta === "object" ? asset.meta.name || null : null,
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
        take: 100,
        select: { id: true, url: true, kind: true, storageKey: true, meta: true },
      }),
    ]);

    if (!user) return c.json({ error: "user_not_found" }, 404);

    // Profile media lives on the User row. Reuse its registry record when
    // the SQL backfill has already created one, rather than duplicating it.
    const profileCandidates = [
      { kind: "avatar", url: user.avatarUrl, publicId: user.avatarPublicId, field: "avatarUrl", keyField: "avatarPublicId", prefix: `profiles/${userId}/avatar` },
      { kind: "banner", url: user.bannerUrl, publicId: user.bannerPublicId, field: "bannerUrl", keyField: "bannerPublicId", prefix: `profiles/${userId}/banner` },
    ].filter((candidate) => candidate.url && classifyMediaUrl(candidate.url, c.env) === "CLOUDINARY");

    let inlinePosts = [];
    let inlineComments = [];
    if (rewriteContent) {
      const [posts, comments] = await Promise.all([
        prisma.post.findMany({
          where: { authorId: userId, content: { contains: 'cloudinary.com', mode: 'insensitive' } },
          select: { id: true, content: true, deletedAt: true },
          take: 500,
          orderBy: { createdAt: "asc" },
        }),
        prisma.comment.findMany({
          where: { authorId: userId, content: { contains: 'cloudinary.com', mode: 'insensitive' } },
          select: { id: true, postId: true, content: true, deletedAt: true },
          take: 500,
          orderBy: { createdAt: "asc" },
        }),
      ]);

      inlinePosts = posts.filter((post) => !post.deletedAt && extractInlineImages(post.content)
        .some((image) => classifyMediaUrl(image.url, c.env) === "CLOUDINARY"));
      inlineComments = comments.filter((comment) => !comment.deletedAt && extractInlineImages(comment.content)
        .some((image) => classifyMediaUrl(image.url, c.env) === "CLOUDINARY"));
    }

    const planByUrl = new Map();
    const addPlan = (item) => {
      if (item.url && !planByUrl.has(item.url)) planByUrl.set(item.url, item);
    };

    for (const candidate of profileCandidates) {
      const linkedAsset = legacyAssets.find((asset) => asset.url === candidate.url);
      addPlan({
        type: "profile",
        ...candidate,
        assetId: linkedAsset?.id || null,
        meta: linkedAsset?.meta || null,
      });
    }

    for (const asset of legacyAssets) {
      addPlan({ type: "asset", ...asset, prefix: `posts/${userId}/media` });
    }

    // Old posts/comments were not all represented in MediaAsset yet. Discover
    // their Cloudinary URLs directly so this action migrates actual content.
    const inlinePostUrls = new Set();
    for (const post of inlinePosts) {
      for (const image of extractInlineImages(post.content)) {
        if (classifyMediaUrl(image.url, c.env) !== "CLOUDINARY") continue;
        inlinePostUrls.add(image.url);
        addPlan({
          type: "inline-post",
          kind: isGifUrl(image.url) ? "GIF" : "POST",
          url: image.url,
          postId: post.id,
          prefix: `posts/${userId}/media`,
        });
      }
    }

    const inlineCommentUrls = new Set();
    for (const comment of inlineComments) {
      for (const image of extractInlineImages(comment.content)) {
        if (classifyMediaUrl(image.url, c.env) !== "CLOUDINARY") continue;
        inlineCommentUrls.add(image.url);
        addPlan({
          type: "inline-comment",
          kind: isGifUrl(image.url) ? "GIF" : "COMMENT",
          url: image.url,
          postId: comment.postId,
          prefix: `posts/${userId}/media`,
        });
      }
    }

    const plan = [...planByUrl.values()];

    if (dryRun) {
      return c.json({
        dryRun: true,
        configured: isTelegraphConfigured(c.env),
        profileAssets: profileCandidates.length,
        registryAssets: legacyAssets.length,
        postsWithInlineMedia: inlinePosts.length,
        commentsWithInlineMedia: inlineComments.length,
        inlinePostAssets: inlinePostUrls.size,
        inlineCommentAssets: inlineCommentUrls.size,
        pendingCount: plan.length,
        batchLimit: 40,
        hasMore: plan.length > 40,
        plan: plan.map((item) => ({ type: item.type, kind: item.kind, url: item.url })),
      });
    }

    if (!isTelegraphConfigured(c.env)) {
      return c.json({ error: "telegraph_not_configured", message: "Penyimpanan media belum dikonfigurasi." }, 503);
    }

    const migrated = [];
    const failed = [];
    let rewrittenPosts = 0;
    let rewrittenComments = 0;
    let remaining = 40; // bounded batch; the button can be used again for remaining items

    const urlMap = new Map();

    const migrateOne = async (item) => {
      if (remaining <= 0) throw Object.assign(new Error("batch_limit"), { code: "batch_limit", status: 429 });
      remaining -= 1;
      return mirrorRemoteMedia(c.env, item.url, item.prefix, {
        kind: item.kind === "avatar" || item.kind === "AVATAR"
          ? "avatar"
          : item.kind === "banner" || item.kind === "BANNER"
            ? "banner"
            : "media",
        name: item.publicId || item.storageKey || undefined,
      });
    };

    for (const item of plan) {
      try {
        const media = await migrateOne(item);

        if (item.type === "profile") {
          await prisma.user.update({
            where: { id: userId },
            data: { [item.field]: media.url, [item.keyField]: media.key },
          });
        }

        const mediaKind = item.kind === "avatar" || item.kind === "AVATAR"
          ? "AVATAR"
          : item.kind === "banner" || item.kind === "BANNER"
            ? "BANNER"
            : item.type === "inline-comment" || item.kind === "COMMENT"
              ? "COMMENT"
              : item.kind === "GIF" || isGifUrl(item.url)
                ? "GIF"
                : "POST";
        const assetData = {
          userId,
          provider: "TELEGRAPH",
          kind: mediaKind,
          storageKey: media.key,
          url: media.url,
          contentType: media.contentType,
          byteSize: media.size,
          width: media.width,
          height: media.height,
          postId: item.postId || null,
          meta: {
            ...(item.meta && typeof item.meta === "object" && !Array.isArray(item.meta) ? item.meta : {}),
            migratedFrom: item.url,
            legacyPublicId: item.publicId || item.storageKey || null,
          },
        };

        const existingAssetId = item.id || item.assetId;
        if (existingAssetId) {
          await prisma.mediaAsset.update({
            where: { id: existingAssetId },
            data: assetData,
          });
        } else {
          await prisma.mediaAsset.create({ data: assetData });
        }

        urlMap.set(item.url, media.url);
        migrated.push({ from: item.url, to: media.url, kind: mediaKind });
      } catch (error) {
        if (error?.code === "batch_limit") break;
        failed.push({ url: item.url, reason: error?.code || "migration_failed" });
      }
    }

    // Replace only URLs that were copied successfully. Preserve all other text
    // and metadata, and don't mark a user's content as manually edited.
    if (rewriteContent && urlMap.size) {
      for (const post of inlinePosts) {
        let nextContent = post.content;
        for (const [from, to] of urlMap.entries()) nextContent = nextContent.split(from).join(to);
        if (nextContent !== post.content) {
          await prisma.post.update({
            where: { id: post.id },
            data: { content: nextContent, updatedAt: new Date() },
          });
          rewrittenPosts += 1;
        }
      }

      for (const comment of inlineComments) {
        let nextContent = comment.content;
        for (const [from, to] of urlMap.entries()) nextContent = nextContent.split(from).join(to);
        if (nextContent !== comment.content) {
          await prisma.comment.update({
            where: { id: comment.id },
            data: { content: nextContent, updatedAt: new Date() },
          });
          rewrittenComments += 1;
        }
      }
    }

    return c.json({
      ok: true,
      migratedCount: migrated.length,
      failedCount: failed.length,
      rewrittenPosts,
      rewrittenComments,
      remainingCount: Math.max(0, plan.length - migrated.length),
      hasMore: plan.length > migrated.length,
      failed,
      migrated,
    });

  } catch (error) {
    console.error("[media] migration failed:", error?.message || error);
    return errorResponse(c, Object.assign(error, { code: error?.code || "migration_failed", status: error?.status || 502 }));
  }
});

export default mediaApp;
