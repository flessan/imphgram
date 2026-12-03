// functions/api/routes/posts.js
//
// Post API: create, edit, delete, quote/repost, reactions, polls, pinning and
// per-post comments. Serialization and reaction/notification/media bookkeeping
// live in functions/api/lib so every surface stays consistent.
import { Hono } from 'hono';
import { rateLimiter } from '../middleware/rateLimiter.js';
import { authRequired, authOptional } from '../middleware/auth.js';
import {
  serializePost,
  postInclude,
  ANONYMOUS_PSEUDONYMS,
} from '../lib/serialize.js';
import { normalizeReaction, reactionMeta, summarizeReactions } from '../lib/reactions.js';
import { notify, notifyMentions } from '../lib/notifications.js';
import { syncInlineMedia } from '../lib/media.js';
import {
  findUntrustedInlineMedia,
  trustedMediaOrigin,
  isValidHttpUrl,
} from '../lib/validation.js';
import { hiddenAuthorIds, isBlockedBetween } from '../lib/privacy.js';
import { loadPostComments, createCommentForPost } from './comments.js';

const postsApp = new Hono();

const MAX_POST_LENGTH = 2000;
const MAX_POLL_OPTIONS = 4;
const MAX_POLL_DAYS = 30;
const postBurstLimiter = rateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 10,
  authMaxRequests: 10,
  keyGenerator: (c) => `post:create:${c.get('userId') || c.req.header('CF-Connecting-IP') || 'unknown'}`,
});
const createPostRateLimiter = (c, next) => (
  c.env?.ENVIRONMENT === 'test' ? next() : postBurstLimiter(c, next)
);

async function verifyTurnstile(turnstileToken, clientIp, env) {
  if (!turnstileToken) {
    // Development/test deployments without a Turnstile secret cannot issue
    // tokens, so the widget is not required there. Production stays fail-closed.
    if (!env.TURNSTILE_SECRET_KEY && env.ENVIRONMENT !== 'production') return { success: true };
    return { success: false, error: 'Verifikasi keamanan (Turnstile) diperlukan.' };
  }

  if (!env.TURNSTILE_SECRET_KEY) {
    // Local and self-hosted deployments may not configure Turnstile. Fail
    // closed in production, but allow development to keep working.
    return env.ENVIRONMENT === 'production'
      ? { success: false, error: 'Konfigurasi keamanan server belum lengkap.' }
      : { success: true };
  }

  try {
    const formData = new FormData();
    formData.append('secret', env.TURNSTILE_SECRET_KEY);
    formData.append('response', turnstileToken);
    formData.append('remoteip', clientIp);

    const turnstileResult = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      body: formData,
      method: 'POST',
    });
    const outcome = await turnstileResult.json();

    if (!outcome.success) {
      return { success: false, error: 'Verifikasi Turnstile gagal.', turnstileErrors: outcome['error-codes'] };
    }
    return { success: true };
  } catch {
    return { success: false, error: 'Gagal memverifikasi sistem keamanan.' };
  }
}

async function upsertTags(tagsList, prisma) {
  if (!Array.isArray(tagsList) || tagsList.length === 0) return [];
  const results = [];

  for (const item of tagsList.slice(0, 6)) {
    const name = (typeof item === 'string' ? item : item?.name || '').trim().slice(0, 40);
    if (!name) continue;
    const category = (typeof item === 'object' && item?.category) || 'general';
    const slug = name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    if (!slug) continue;

    let tag = await prisma.tag.findUnique({ where: { slug } });
    if (!tag) {
      try {
        tag = await prisma.tag.create({ data: { name, slug, category } });
      } catch (error) {
        if (error?.code !== 'P2002') throw error;
        tag = await prisma.tag.findUnique({ where: { slug } });
        if (!tag) throw error;
      }
    }
    results.push(tag);
  }
  return results;
}

function normalizePoll(poll) {
  if (!poll || !Array.isArray(poll.options)) return null;
  const options = poll.options
    .map((option) => String(option || '').trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, MAX_POLL_OPTIONS);
  if (options.length < 2) return null;

  const days = Math.min(MAX_POLL_DAYS, Math.max(1, parseInt(poll.durationDays, 10) || 1));
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + days);

  return {
    question: poll.question ? String(poll.question).trim().slice(0, 200) : null,
    expiresAt,
    options,
  };
}

async function applyStreak(prisma, userId) {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { currentStreak: true, longestStreak: true, lastPostDate: true },
    });
    if (!user) return;

    const today = new Date();
    const todayKey = today.toISOString().slice(0, 10);
    const lastKey = user.lastPostDate ? new Date(user.lastPostDate).toISOString().slice(0, 10) : null;
    if (lastKey === todayKey) return;

    let streak = user.currentStreak || 0;
    let longest = user.longestStreak || 0;
    if (!lastKey) {
      streak = 1;
    } else {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayKey = yesterday.toISOString().slice(0, 10);
      streak = lastKey === yesterdayKey ? streak + 1 : 1;
    }
    longest = Math.max(longest, streak);

    await prisma.user.update({
      where: { id: userId },
      data: { currentStreak: streak, longestStreak: longest, lastPostDate: today },
    });
  } catch (error) {
    console.error('[posts] streak update failed:', error?.message || error);
  }
}

// ---------------------------------------------------------------- create

postsApp.post('/', authRequired, createPostRateLimiter, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const body = await c.req.json().catch(() => ({}));
  const content = String(body.content || '').trim();
  const clientIp = c.req.header('CF-Connecting-IP') || 'unknown';
  const rawIdempotencyKey = c.req.header('Idempotency-Key') || c.req.header('X-Idempotency-Key') || '';
  const idempotencyKey = rawIdempotencyKey.trim() || null;
  if (idempotencyKey && !/^[A-Za-z0-9_-]{16,64}$/.test(idempotencyKey)) {
    return c.json({ error: 'Kunci permintaan posting tidak valid.' }, 400);
  }

  // A retry after a timeout must return the original post, not publish twice.
  if (idempotencyKey) {
    const existing = await prisma.post.findFirst({
      where: { authorId: userId, idempotencyKey },
      include: postInclude(userId),
    });
    if (existing) return c.json({ post: serializePost(existing, userId), duplicate: true }, 200);
  }

  const requestedMediaIds = Array.isArray(body.mediaAssetIds) ? body.mediaAssetIds : [];
  if (requestedMediaIds.some((id) => typeof id !== 'string' || !id.trim())) {
    return c.json({ error: 'ID lampiran tidak valid.' }, 400);
  }
  const mediaAssetIds = [...new Set(requestedMediaIds.map((id) => id.trim()))];

  if (!content && !mediaAssetIds.length) return c.json({ error: 'Tulis pesan atau lampirkan gambar terlebih dahulu.' }, 400);
  if (mediaAssetIds.length) {
    const ownedAssets = await prisma.mediaAsset.findMany({
      where: {
        id: { in: mediaAssetIds },
        userId,
        postId: null,
        provider: 'TELEGRAPH',
        kind: { in: ['POST', 'GIF', 'FILE'] },
      },
      select: { id: true },
    });
    if (ownedAssets.length !== mediaAssetIds.length) {
      return c.json({ error: 'Salah satu lampiran tidak valid atau sudah digunakan.' }, 400);
    }
  }
  if (content.length > MAX_POST_LENGTH) {
    return c.json({ error: `Konten maksimal ${MAX_POST_LENGTH} karakter` }, 400);
  }

  const untrusted = findUntrustedInlineMedia(content, trustedMediaOrigin(c.env));
  if (untrusted.length) {
    return c.json({ error: 'Gambar postingan harus diunggah melalui Telegraph Cloud.' }, 400);
  }

  const embedUrl = body.embedUrl ? String(body.embedUrl).trim() : '';
  if (embedUrl && !isValidHttpUrl(embedUrl)) {
    return c.json({ error: 'URL embed tidak valid' }, 400);
  }

  const turnstileCheck = await verifyTurnstile(body.turnstileToken, clientIp, c.env);
  if (!turnstileCheck.success) {
    return c.json({ error: turnstileCheck.error, turnstileErrors: turnstileCheck.turnstileErrors }, 403);
  }

  const tags = await upsertTags(body.tags, prisma);
  const isAnonymous = !!body.isAnonymous;
  const poll = normalizePoll(body.poll);

  let post;
  try {
    post = await prisma.$transaction(async (tx) => {
      const created = await tx.post.create({
        data: {
          authorId: userId,
          content,
          embedUrl: embedUrl || '',
          idempotencyKey,
          isAnonymous,
          anonymousName: isAnonymous
            ? ANONYMOUS_PSEUDONYMS[Math.floor(Math.random() * ANONYMOUS_PSEUDONYMS.length)]
            : '',
          mood: typeof body.mood === 'string' ? body.mood.slice(0, 32) : 'default',
          isSensitive: !!body.isSensitive,
          scheduleAt: body.scheduleAt ? new Date(body.scheduleAt) : null,
          tags: { connect: tags.map((tag) => ({ id: tag.id })) },
          poll: poll
            ? {
                create: {
                  question: poll.question,
                  expiresAt: poll.expiresAt,
                  options: { create: poll.options.map((text) => ({ text })) },
                },
              }
            : undefined,
        },
        include: postInclude(userId),
      });

      if (mediaAssetIds.length) {
        const attached = await tx.mediaAsset.updateMany({
          where: {
            id: { in: mediaAssetIds },
            userId,
            postId: null,
            provider: 'TELEGRAPH',
            kind: { in: ['POST', 'GIF', 'FILE'] },
          },
          data: { postId: created.id },
        });
        if (attached.count !== mediaAssetIds.length) {
          const conflict = new Error('Lampiran sudah dipakai atau tidak lagi tersedia.');
          conflict.code = 'MEDIA_ASSET_CONFLICT';
          throw conflict;
        }
        created.mediaAssets = await tx.mediaAsset.findMany({ where: { postId: created.id } });
      }

      return created;
    });
  } catch (error) {
    if (error?.code === 'P2002' && idempotencyKey) {
      const duplicate = await prisma.post.findFirst({
        where: { authorId: userId, idempotencyKey },
        include: postInclude(userId),
      });
      if (duplicate) return c.json({ post: serializePost(duplicate, userId), duplicate: true }, 200);
    }
    if (error?.code === 'MEDIA_ASSET_CONFLICT') {
      return c.json({ error: 'Lampiran sudah dipakai atau tidak lagi tersedia. Coba unggah ulang.' }, 409);
    }
    throw error;
  }

  // The post is committed. Optional bookkeeping must not return a false failure.
  if (tags.length) {
    try {
      await prisma.tag.updateMany({
        where: { id: { in: tags.map((tag) => tag.id) } },
        data: { usageCount: { increment: 1 } },
      });
    } catch (error) {
      console.error('[posts] tag usage update failed:', error?.message || error);
    }
  }

  try {
    await syncInlineMedia(prisma, { userId, postId: post.id, content, env: c.env });
  } catch (error) {
    console.error('[posts] inline media indexing failed:', error?.message || error);
  }
  await applyStreak(prisma, userId);
  if (!isAnonymous) {
    try {
      await notifyMentions(prisma, { content, senderId: userId, postId: post.id });
    } catch (error) {
      console.error('[posts] mention notification failed:', error?.message || error);
    }
  }

  let fresh = post;
  try {
    fresh = await prisma.post.findUnique({ where: { id: post.id }, include: postInclude(userId) }) || post;
  } catch (error) {
    console.error('[posts] post refresh failed after publish:', error?.message || error);
  }
  return c.json({ post: serializePost(fresh, userId) }, 201);
});

// ---------------------------------------------------------------- quote / repost

postsApp.post('/:id/quote', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const originalPostId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const content = String(body.content || '').trim();

  if (!content) return c.json({ error: 'Konten kutipan tidak boleh kosong' }, 400);
  if (content.length > MAX_POST_LENGTH) {
    return c.json({ error: `Konten maksimal ${MAX_POST_LENGTH} karakter` }, 400);
  }
  if (findUntrustedInlineMedia(content, trustedMediaOrigin(c.env)).length) {
    return c.json({ error: 'Gambar harus diunggah melalui Telegraph Cloud.' }, 400);
  }

  const original = await prisma.post.findFirst({
    where: { id: originalPostId, status: 'ACTIVE', deletedAt: null },
    select: { id: true, authorId: true, isAnonymous: true },
  });
  if (!original) return c.json({ error: 'Post asli tidak ditemukan atau sudah dihapus' }, 404);
  if (await isBlockedBetween(prisma, userId, original.authorId)) {
    return c.json({ error: 'Tidak dapat mengutip postingan ini' }, 403);
  }

  const isAnonymous = !!body.isAnonymous;
  let quoted;
  try {
    quoted = await prisma.post.create({
      data: {
        authorId: userId,
        content,
        quotedPostId: originalPostId,
        isAnonymous,
        anonymousName: isAnonymous
          ? ANONYMOUS_PSEUDONYMS[Math.floor(Math.random() * ANONYMOUS_PSEUDONYMS.length)]
          : '',
      },
      include: postInclude(userId),
    });
  } catch (error) {
    console.error('[posts] quote failed:', error?.message || error);
    return c.json({ error: 'Gagal mengutip postingan' }, 500);
  }

  await syncInlineMedia(prisma, { userId, postId: quoted.id, content, env: c.env });
  if (original.authorId !== userId && !original.isAnonymous) {
    await notify(prisma, { type: 'QUOTE', senderId: userId, receiverId: original.authorId, postId: quoted.id });
  }
  await notifyMentions(prisma, { content, senderId: userId, postId: quoted.id });

  return c.json({ post: serializePost(quoted, userId) }, 201);
});

postsApp.post('/:id/repost', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');

  const post = await prisma.post.findFirst({
    where: { id: postId, status: 'ACTIVE', deletedAt: null },
    select: { id: true, authorId: true, isAnonymous: true },
  });
  if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);
  if (await isBlockedBetween(prisma, userId, post.authorId)) {
    return c.json({ error: 'Tidak dapat membagikan postingan ini' }, 403);
  }

  const key = { userId_postId: { userId, postId } };
  const existing = await prisma.repost.findUnique({ where: key });

  if (existing) {
    await prisma.repost.delete({ where: key });
    const repostCount = await prisma.repost.count({ where: { postId } });
    return c.json({ ok: true, reposted: false, repostCount, message: 'Repost dibatalkan' });
  }

  await prisma.repost.create({ data: { userId, postId } });
  if (post.authorId !== userId && !post.isAnonymous) {
    await notify(prisma, { type: 'REPOST', senderId: userId, receiverId: post.authorId, postId });
  }

  const repostCount = await prisma.repost.count({ where: { postId } });
  return c.json({ ok: true, reposted: true, repostCount, message: 'Berhasil repost' });
});

// ---------------------------------------------------------------- reactions

async function reactionPayload(prisma, postId, userId) {
  const post = await prisma.post.findUnique({ where: { id: postId }, include: postInclude(userId) });
  return post ? serializePost(post, userId) : null;
}

// POST /posts/:id/react — set, switch or toggle a reaction
postsApp.post('/:id/react', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const emoji = normalizeReaction(body.emoji);

  if (!emoji) return c.json({ error: 'Reaksi tidak valid', validReactions: Object.keys(reactionMeta(emoji) || {}) }, 400);

  try {
    const post = await prisma.post.findFirst({
      where: { id: postId, status: 'ACTIVE' },
      select: { id: true, authorId: true, isAnonymous: true },
    });
    if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);
    if (await isBlockedBetween(prisma, userId, post.authorId)) {
      return c.json({ error: 'Tidak dapat bereaksi pada postingan ini' }, 403);
    }

    const existing = await prisma.reaction.findUnique({ where: { userId_postId: { userId, postId } } });
    let nextReaction = emoji;

    if (existing && existing.emoji === emoji) {
      // Same reaction again => toggle it off.
      await prisma.reaction.delete({ where: { id: existing.id } });
      nextReaction = null;
    } else if (existing) {
      await prisma.reaction.update({ where: { id: existing.id }, data: { emoji } });
    } else {
      await prisma.reaction.create({ data: { userId, postId, emoji } });
    }

    // Legacy "like" rows live in the implicit _UserLikes table. Keep them in
    // sync so old clients and the like counter stay coherent.
    if (nextReaction) {
      await prisma.post.update({ where: { id: postId }, data: { likedBy: { connect: { id: userId } } } }).catch(() => null);
      if (!post.isAnonymous) {
        await notify(prisma, {
          type: 'REACTION',
          senderId: userId,
          receiverId: post.authorId,
          postId,
          meta: `reaction:post:${reactionMeta(emoji)?.label || emoji}`,
        });
      }
    } else {
      await prisma.post.update({ where: { id: postId }, data: { likedBy: { disconnect: { id: userId } } } }).catch(() => null);
    }

    const updated = await reactionPayload(prisma, postId, userId);
    return c.json({
      post: updated,
      reactions: updated?.reactions || [],
      userReaction: updated?.userReaction || null,
      changed: true,
    });
  } catch (error) {
    console.error('[posts] react failed:', error?.message || error);
    return c.json({ error: 'Gagal menambahkan reaksi' }, 500);
  }
});

// DELETE /posts/:id/react — clear your reaction
postsApp.delete('/:id/react', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');

  const deleted = await prisma.reaction.deleteMany({ where: { userId, postId } });
  await prisma.post.update({ where: { id: postId }, data: { likedBy: { disconnect: { id: userId } } } }).catch(() => null);

  const updated = await reactionPayload(prisma, postId, userId);
  return c.json({ post: updated, ok: true, removed: deleted.count > 0 });
});

// GET /posts/:id/reactions — full reactor list (paginated), optional per-emoji
postsApp.get('/:id/reactions', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const postId = c.req.param('id');
  const emoji = c.req.query('emoji');
  const limit = Math.min(100, Math.max(1, parseInt(c.req.query('limit')) || 50));

  const normalized = emoji ? normalizeReaction(emoji) : null;
  if (emoji && !normalized) return c.json({ error: 'Reaksi tidak valid' }, 400);

  const rows = await prisma.reaction.findMany({
    where: { postId, ...(normalized ? { emoji: normalized } : {}) },
    include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });

  const grouped = summarizeReactions(rows, c.get('userId'), { previewLimit: 100 });

  return c.json({
    reactions: grouped.reactions,
    total: grouped.reactionCount,
    // Flat, already-flattened reactor rows. The client renders these directly,
    // so the person's own fields sit at the top level next to the reaction.
    reactors: rows.map((row) => ({
      id: row.user.id,
      username: row.user.username,
      displayName: row.user.displayName || row.user.username,
      avatarUrl: row.user.avatarUrl || '',
      emoji: row.emoji,
      label: reactionMeta(row.emoji)?.label || row.emoji,
      createdAt: row.createdAt,
      user: {
        id: row.user.id,
        username: row.user.username,
        displayName: row.user.displayName || row.user.username,
        avatarUrl: row.user.avatarUrl || '',
      },
    })),
  });
});

// ---------------------------------------------------------------- legacy likes

postsApp.post('/:id/like', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');

  const post = await prisma.post.findFirst({
    where: { id: postId, status: 'ACTIVE' },
    select: { id: true, authorId: true, isAnonymous: true },
  });
  if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);

  await prisma.post.update({ where: { id: postId }, data: { likedBy: { connect: { id: userId } } } }).catch(() => null);
  const existing = await prisma.reaction.findUnique({ where: { userId_postId: { userId, postId } } });
  if (!existing) {
    await prisma.reaction.create({ data: { userId, postId, emoji: 'like' } }).catch(() => null);
    if (!post.isAnonymous) {
      await notify(prisma, { type: 'LIKE', senderId: userId, receiverId: post.authorId, postId });
    }
  }

  const updated = await reactionPayload(prisma, postId, userId);
  return c.json({ ok: true, post: updated });
});

postsApp.delete('/:id/like', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');

  await prisma.post.update({ where: { id: postId }, data: { likedBy: { disconnect: { id: userId } } } }).catch(() => null);
  await prisma.reaction.deleteMany({ where: { userId, postId } });

  const updated = await reactionPayload(prisma, postId, userId);
  return c.json({ ok: true, post: updated });
});

// ---------------------------------------------------------------- moderation / lifecycle

postsApp.delete('/:id', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');

  const post = await prisma.post.findUnique({ where: { id: postId }, include: { tags: true } });
  if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);
  if (post.authorId !== userId) return c.json({ error: 'Bukan post milik Anda' }, 403);

  await prisma.post.update({
    where: { id: postId },
    data: { deletedAt: new Date(), status: 'DELETED' },
  });

  if (post.tags.length) {
    await prisma.tag.updateMany({
      where: { id: { in: post.tags.map((tag) => tag.id) } },
      data: { usageCount: { decrement: 1 } },
    });
  }

  return c.json({ ok: true });
});

postsApp.delete('/:id/moderate', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const reason = String(body.reason || '').trim();

  const currentUser = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!currentUser || (currentUser.role !== 'mod' && currentUser.role !== 'dev')) {
    return c.json({ error: 'Akses ditolak. Hanya moderator yang dapat menghapus post.' }, 403);
  }
  if (!reason) return c.json({ error: 'Alasan penghapusan wajib diisi' }, 400);

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true } });
  if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);

  await prisma.post.update({
    where: { id: postId },
    data: {
      status: 'REMOVED_BY_MOD',
      removedReason: reason.slice(0, 500),
      removedAt: new Date(),
      removedById: userId,
    },
  });

  return c.json({ ok: true, message: 'Post berhasil dihapus oleh moderator' });
});

postsApp.post('/:id/pin', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true, isPinned: true } });
  if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);
  if (post.authorId !== userId) return c.json({ error: 'Hanya author yang bisa menyematkan post' }, 403);

  if (!post.isPinned) {
    await prisma.post.updateMany({ where: { authorId: userId, isPinned: true }, data: { isPinned: false, pinnedAt: null } });
  }
  const updated = await prisma.post.update({
    where: { id: postId },
    data: { isPinned: !post.isPinned, pinnedAt: post.isPinned ? null : new Date() },
    select: { isPinned: true },
  });

  return c.json({ ok: true, isPinned: updated.isPinned });
});

// ---------------------------------------------------------------- reads

postsApp.get('/feed', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const page = Math.max(1, parseInt(c.req.query('page')) || 1);
  const limit = Math.min(50, parseInt(c.req.query('limit')) || 20);

  try {
    const [following, hidden] = await Promise.all([
      prisma.follow.findMany({ where: { followerId: userId }, select: { followingId: true } }),
      hiddenAuthorIds(prisma, userId),
    ]);

    const posts = await prisma.post.findMany({
      where: {
        authorId: { in: following.map((follow) => follow.followingId).filter((id) => !hidden.includes(id)) },
        isAnonymous: false,
        status: 'ACTIVE',
        deletedAt: null,
        OR: [{ scheduleAt: null }, { scheduleAt: { lte: new Date() } }],
      },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: postInclude(userId),
    });

    return c.json({
      posts: posts.map((post) => serializePost(post, userId)),
      page,
      hasMore: posts.length === limit,
    });
  } catch (error) {
    console.error('[posts] following feed failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat feed Mengikuti' }, 500);
  }
});

// GET /posts/user/:username/reposts — posts shared by a member.
// Reposts stay lightweight references to the original post; they do not clone content.
postsApp.get('/user/:username/reposts', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const username = c.req.param('username');

  const user = await prisma.user.findUnique({
    where: { username },
    select: { id: true, username: true, displayName: true, avatarUrl: true, role: true },
  });
  if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

  try {
    const [records, hidden] = await Promise.all([
      prisma.repost.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { post: { include: postInclude(currentUserId) } },
      }),
      hiddenAuthorIds(prisma, currentUserId),
    ]);

    const now = Date.now();
    const posts = records
      .filter(({ post }) => post
        && post.status === 'ACTIVE'
        && !post.deletedAt
        && (!post.scheduleAt || new Date(post.scheduleAt).getTime() <= now)
        && (user.id === currentUserId || !post.isAnonymous)
        && !hidden.includes(post.authorId))
      .map(({ post, createdAt }) => ({
        ...serializePost(post, currentUserId),
        repostedBy: {
          id: user.id,
          username: user.username,
          displayName: user.displayName || user.username,
          avatarUrl: user.avatarUrl || '',
          role: user.role || null,
        },
        repostedAt: createdAt,
      }));

    return c.json({ posts });
  } catch (error) {
    console.error('[posts] user reposts failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat repost' }, 500);
  }
});

postsApp.get('/user/:username', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const username = c.req.param('username');

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

  const query = {
    authorId: user.id,
    status: 'ACTIVE',
    deletedAt: null,
    OR: [{ scheduleAt: null }, { scheduleAt: { lte: new Date() } }],
  };
  if (user.id !== currentUserId) query.isAnonymous = false;

  const posts = await prisma.post.findMany({
    where: query,
    orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    take: 50,
    include: postInclude(currentUserId),
  });

  return c.json({ posts: posts.map((post) => serializePost(post, currentUserId)) });
});

postsApp.get('/:id', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const postId = c.req.param('id');

  const post = await prisma.post.findUnique({ where: { id: postId }, include: postInclude(currentUserId) });
  if (!post || post.deletedAt) return c.json({ error: 'Post tidak ditemukan' }, 404);

  return c.json({ post: serializePost(post, currentUserId) });
});

postsApp.patch('/:id', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const content = String(body.content || '').trim();

  if (!content) return c.json({ error: 'Konten tidak boleh kosong' }, 400);
  if (content.length > MAX_POST_LENGTH) {
    return c.json({ error: `Konten maksimal ${MAX_POST_LENGTH} karakter` }, 400);
  }

  const post = await prisma.post.findUnique({ where: { id: postId }, select: { id: true, authorId: true, content: true } });
  if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);
  if (post.authorId !== userId) return c.json({ error: 'Hanya author yang bisa edit post' }, 403);

  const untrusted = findUntrustedInlineMedia(content, trustedMediaOrigin(c.env), post.content);
  if (untrusted.length) {
    return c.json({ error: 'Gambar postingan baru harus diunggah melalui Telegraph Cloud.' }, 400);
  }

  try {
    const updated = await prisma.post.update({
      where: { id: postId },
      data: { content, isEdited: true },
      include: postInclude(userId),
    });
    await syncInlineMedia(prisma, { userId, postId, content, env: c.env });
    await notifyMentions(prisma, { content, senderId: userId, postId });
    return c.json({ post: serializePost(updated, userId) });
  } catch (error) {
    console.error('[posts] edit failed:', error?.message || error);
    return c.json({ error: 'Gagal edit post' }, 500);
  }
});

// ---------------------------------------------------------------- polls

postsApp.post('/:id/poll/vote', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const optionId = body.optionId ? String(body.optionId) : null;

  if (!optionId) return c.json({ error: 'ID pilihan polling diperlukan' }, 400);

  try {
    const post = await prisma.post.findFirst({
      where: { id: postId, status: 'ACTIVE' },
      include: { poll: { include: { options: true } } },
    });
    if (!post || !post.poll) return c.json({ error: 'Post atau polling tidak ditemukan' }, 404);
    if (new Date(post.poll.expiresAt) < new Date()) return c.json({ error: 'Polling sudah berakhir' }, 400);

    const option = post.poll.options.find((item) => item.id === optionId);
    if (!option) return c.json({ error: 'Pilihan polling tidak valid' }, 400);

    const existing = await prisma.pollVote.findUnique({
      where: { userId_pollId: { userId, pollId: post.poll.id } },
    });

    if (existing) {
      if (existing.optionId === optionId) {
        return c.json({ error: 'Anda sudah memilih pada polling ini' }, 400);
      }
      // Allow changing the vote before the poll closes.
      await prisma.pollVote.update({ where: { id: existing.id }, data: { optionId } });
    } else {
      await prisma.pollVote.create({ data: { userId, pollId: post.poll.id, optionId } });
    }

    const updated = await reactionPayload(prisma, postId, userId);
    return c.json({ post: updated, poll: updated?.poll || null });
  } catch (error) {
    console.error('[posts] poll vote failed:', error?.message || error);
    return c.json({ error: 'Gagal memilih pada polling' }, 500);
  }
});

// ---------------------------------------------------------------- comments

postsApp.get('/:id/comments', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const postId = c.req.param('id');

  const post = await prisma.post.findFirst({ where: { id: postId, status: 'ACTIVE' }, select: { id: true } });
  if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);

  let currentUser = null;
  if (currentUserId) currentUser = await prisma.user.findUnique({ where: { id: currentUserId }, select: { id: true, role: true } });

  const comments = await loadPostComments(prisma, postId, currentUser);
  return c.json({ comments, total: comments.filter((comment) => !comment.isDeleted).length });
});

// Kept for backwards compatibility with older clients; the implementation is
// shared with POST /comments/post/:id.
postsApp.post('/:id/comments', authRequired, (c) => createCommentForPost(c, c.req.param('id')));

postsApp.delete('/:id/comments/:commentId', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');
  const commentId = c.req.param('commentId');

  const [comment, currentUser] = await Promise.all([
    prisma.comment.findUnique({ where: { id: commentId }, select: { id: true, postId: true, authorId: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { role: true } }),
  ]);

  if (!comment) return c.json({ error: 'Komentar tidak ditemukan' }, 404);
  if (comment.postId !== postId) return c.json({ error: 'Komentar tidak cocok dengan post' }, 400);

  const moderator = currentUser?.role === 'mod' || currentUser?.role === 'dev';
  if (comment.authorId !== userId && !moderator) return c.json({ error: 'Bukan komentar milik Anda' }, 403);

  await prisma.comment.update({ where: { id: commentId }, data: { deletedAt: new Date() } });
  await prisma.notification.deleteMany({ where: { commentId } }).catch(() => null);

  return c.json({ ok: true, message: 'Komentar berhasil dihapus' });
});

// ---------------------------------------------------------------- views & stats

postsApp.post('/:id/view', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const postId = c.req.param('id');
  const userId = c.get('userId') || null;

  try {
    await prisma.postView.create({
      data: {
        postId,
        userId,
        ipAddress: c.req.header('CF-Connecting-IP') || null,
      },
    }).catch(() => null);

    await prisma.post.update({ where: { id: postId }, data: { viewCount: { increment: 1 } } });
    return c.json({ ok: true });
  } catch {
    return c.json({ ok: true, skipped: true });
  }
});

postsApp.get('/stats/:username', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const username = c.req.param('username');

  try {
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

    const [totalPosts, totalComments, totalViews, postsData, reactionsReceived] = await Promise.all([
      prisma.post.count({ where: { authorId: user.id, status: 'ACTIVE', deletedAt: null } }),
      prisma.comment.count({ where: { authorId: user.id, deletedAt: null } }),
      prisma.post.aggregate({ where: { authorId: user.id, status: 'ACTIVE' }, _sum: { viewCount: true } }),
      prisma.post.findMany({
        where: { authorId: user.id, status: 'ACTIVE', deletedAt: null },
        select: { content: true, createdAt: true },
      }),
      prisma.reaction.count({ where: { post: { authorId: user.id } } }),
    ]);

    const totalWords = postsData.reduce(
      (sum, post) => sum + (post.content || '').trim().split(/\s+/).filter(Boolean).length,
      0,
    );
    const uniqueDays = new Set(postsData.map((post) => new Date(post.createdAt).toDateString())).size;

    return c.json({
      totalPosts,
      totalComments,
      totalViews: totalViews._sum?.viewCount || 0,
      totalWords,
      uniqueDays,
      avgWordsPerPost: totalPosts > 0 ? Math.round(totalWords / totalPosts) : 0,
      reactionsReceived,
      currentStreak: user.currentStreak,
      longestStreak: user.longestStreak,
    });
  } catch (error) {
    console.error('[posts] stats failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat statistik' }, 500);
  }
});

export default postsApp;
