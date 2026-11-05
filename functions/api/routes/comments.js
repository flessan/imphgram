// functions/api/routes/comments.js
//
// Comment + reply API. Covers listing (threaded, with reactions), writing,
// editing, soft deletion, moderation and per-comment reactions.
import { Hono } from 'hono';
import { authRequired, authOptional } from '../middleware/auth.js';
import { serializeComment, commentInclude, serializeCommentReactions } from '../lib/serialize.js';
import { normalizeReaction, reactionMeta } from '../lib/reactions.js';
import { notify, notifyMentions } from '../lib/notifications.js';
import { syncInlineMedia } from '../lib/media.js';
import { findUntrustedInlineMedia, trustedMediaOrigin } from '../lib/validation.js';
import { isBlockedBetween } from '../lib/privacy.js';

const commentsApp = new Hono();

const MAX_COMMENT_LENGTH = 1000;

function isModerator(user) {
  return user?.role === 'mod' || user?.role === 'dev';
}

function canModerateComment(user, comment) {
  return isModerator(user) && String(comment.authorId) !== String(user?.id);
}

/**
 * Load every comment of a post (including soft-deleted ones so replies keep
 * their thread shape) and mark moderation capability per row.
 */
export async function loadPostComments(prisma, postId, currentUser) {
  const rows = await prisma.comment.findMany({
    where: { postId },
    orderBy: { createdAt: 'asc' },
    include: commentInclude(),
  });

  return rows.map((comment) => {
    const shaped = { ...comment, __canModerate: canModerateComment(currentUser, comment) };
    return serializeComment(shaped, currentUser?.id);
  });
}

// GET /comments/post/:postId — threaded comments of a post
commentsApp.get('/post/:postId', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const postId = c.req.param('postId');

  try {
    const post = await prisma.post.findFirst({ where: { id: postId, status: 'ACTIVE' }, select: { id: true } });
    if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);

    let currentUser = null;
    if (currentUserId) {
      currentUser = await prisma.user.findUnique({ where: { id: currentUserId }, select: { id: true, role: true } });
    }

    const comments = await loadPostComments(prisma, postId, currentUser);
    return c.json({
      comments,
      total: comments.filter((comment) => !comment.isDeleted).length,
    });
  } catch (error) {
    console.error('[comments] list failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat komentar' }, 500);
  }
});

// POST /comments/post/:postId — create a comment or a reply.
// Also reused by POST /posts/:id/comments for backwards compatibility.
export async function createCommentForPost(c, postId) {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const body = await c.req.json().catch(() => ({}));
  const content = String(body.content || '').trim();
  const parentId = body.parentId ? String(body.parentId) : null;

  if (!content) return c.json({ error: 'Konten komentar tidak boleh kosong' }, 400);
  if (content.length > MAX_COMMENT_LENGTH) {
    return c.json({ error: `Komentar maksimal ${MAX_COMMENT_LENGTH} karakter` }, 400);
  }

  const untrusted = findUntrustedInlineMedia(content, trustedMediaOrigin(c.env));
  if (untrusted.length) {
    return c.json({ error: 'Gambar komentar harus diunggah melalui Telegraph Cloud.' }, 400);
  }

  try {
    const post = await prisma.post.findFirst({
      where: { id: postId, status: 'ACTIVE' },
      select: { id: true, authorId: true, isAnonymous: true },
    });
    if (!post) return c.json({ error: 'Post tidak ditemukan atau sudah dihapus' }, 404);

    if (await isBlockedBetween(prisma, userId, post.authorId)) {
      return c.json({ error: 'Tidak dapat berkomentar pada postingan ini' }, 403);
    }

    let parent = null;
    if (parentId) {
      parent = await prisma.comment.findUnique({
        where: { id: parentId },
        select: { id: true, postId: true, authorId: true, parentId: true, deletedAt: true },
      });
      if (!parent || parent.postId !== postId) {
        return c.json({ error: 'Komentar induk tidak valid' }, 400);
      }
      if (parent.deletedAt) {
        return c.json({ error: 'Komentar induk sudah dihapus' }, 400);
      }
      // Keep threads two levels deep: replying to a reply attaches to its root.
      if (parent.parentId) {
        const root = await prisma.comment.findUnique({ where: { id: parent.parentId }, select: { id: true, postId: true } });
        if (!root || root.postId !== postId) return c.json({ error: 'Komentar induk tidak valid' }, 400);
        parent = { ...parent, id: root.id, authorId: parent.authorId };
      }
    }

    const comment = await prisma.comment.create({
      data: { content, postId, authorId: userId, parentId: parent?.id || null },
      include: commentInclude(),
    });

    await syncInlineMedia(prisma, { userId, postId, content, kind: 'COMMENT', env: c.env });

    // Notifications: the parent author for replies, otherwise the post author.
    const receiverId = parent ? parent.authorId : post.authorId;
    const anonymousPost = !parent && post.isAnonymous;
    if (receiverId && !anonymousPost) {
      await notify(prisma, {
        type: 'COMMENT',
        senderId: userId,
        receiverId,
        postId,
        commentId: comment.id,
      });
    }
    await notifyMentions(prisma, { content, senderId: userId, postId, commentId: comment.id });

    return c.json({ comment: serializeComment({ ...comment, __canModerate: false }, userId) }, 201);
  } catch (error) {
    console.error('[comments] create failed:', error?.message || error);
    return c.json({ error: 'Gagal mengirim komentar' }, 500);
  }
}

commentsApp.post('/post/:postId', authRequired, (c) => createCommentForPost(c, c.req.param('postId')));

// PATCH /comments/:id — edit your own comment
commentsApp.patch('/:id', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const content = String(body.content || '').trim();

  if (!content) return c.json({ error: 'Konten komentar tidak boleh kosong' }, 400);
  if (content.length > MAX_COMMENT_LENGTH) {
    return c.json({ error: `Komentar maksimal ${MAX_COMMENT_LENGTH} karakter` }, 400);
  }

  const existing = await prisma.comment.findUnique({ where: { id }, select: { id: true, authorId: true, content: true, postId: true, deletedAt: true } });
  if (!existing || existing.deletedAt) return c.json({ error: 'Komentar tidak ditemukan' }, 404);
  if (existing.authorId !== userId) return c.json({ error: 'Bukan komentar milik Anda' }, 403);

  const untrusted = findUntrustedInlineMedia(content, trustedMediaOrigin(c.env), existing.content);
  if (untrusted.length) {
    return c.json({ error: 'Gambar komentar harus diunggah melalui Telegraph Cloud.' }, 400);
  }

  const updated = await prisma.comment.update({
    where: { id },
    data: { content, updatedAt: new Date() },
    include: commentInclude(),
  });

  await syncInlineMedia(prisma, { userId, postId: existing.postId, content, kind: 'COMMENT', env: c.env });

  return c.json({ comment: serializeComment(updated, userId) });
});

// DELETE /comments/:id — soft delete (author or moderator)
commentsApp.delete('/:id', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const id = c.req.param('id');

  const [comment, currentUser] = await Promise.all([
    prisma.comment.findUnique({ where: { id }, select: { id: true, authorId: true, deletedAt: true, postId: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } }),
  ]);

  if (!comment) return c.json({ error: 'Komentar tidak ditemukan' }, 404);
  if (comment.authorId !== userId && !isModerator(currentUser)) {
    return c.json({ error: 'Bukan komentar milik Anda' }, 403);
  }

  await prisma.comment.update({ where: { id }, data: { deletedAt: new Date() } });

  // Remove the notifications that pointed at this comment so the inbox does
  // not send people to a tombstone.
  await prisma.notification.deleteMany({ where: { commentId: id } }).catch(() => null);

  return c.json({ ok: true, message: 'Komentar berhasil dihapus' });
});

// POST /comments/:id/react — add or change a reaction (one per member)
commentsApp.post('/:id/react', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const emoji = normalizeReaction(body.emoji);

  if (!emoji) return c.json({ error: 'Reaksi tidak valid' }, 400);

  const comment = await prisma.comment.findUnique({
    where: { id },
    select: { id: true, authorId: true, postId: true, deletedAt: true },
  });
  if (!comment || comment.deletedAt) return c.json({ error: 'Komentar tidak ditemukan' }, 404);
  if (await isBlockedBetween(prisma, userId, comment.authorId)) {
    return c.json({ error: 'Tidak dapat bereaksi pada komentar ini' }, 403);
  }

  const existing = await prisma.commentReaction.findUnique({
    where: { userId_commentId: { userId, commentId: id } },
  });

  if (existing && existing.emoji === emoji) {
    await prisma.commentReaction.delete({ where: { id: existing.id } });
  } else if (existing) {
    await prisma.commentReaction.update({ where: { id: existing.id }, data: { emoji } });
    await notify(prisma, {
      type: 'REACTION',
      senderId: userId,
      receiverId: comment.authorId,
      postId: comment.postId,
      commentId: comment.id,
      meta: `reaction:comment:${reactionMeta(emoji)?.label || emoji}`,
    });
  } else {
    await prisma.commentReaction.create({ data: { commentId: id, userId, emoji } });
    await notify(prisma, {
      type: 'REACTION',
      senderId: userId,
      receiverId: comment.authorId,
      postId: comment.postId,
      commentId: comment.id,
      meta: `reaction:comment:${reactionMeta(emoji)?.label || emoji}`,
    });
  }

  const reactions = await prisma.commentReaction.findMany({
    where: { commentId: id },
    include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
  });

  const summary = serializeCommentReactions(reactions, userId);
  return c.json({ commentId: id, ...summary });
});

// DELETE /comments/:id/react — remove your reaction
commentsApp.delete('/:id/react', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const id = c.req.param('id');

  const deleted = await prisma.commentReaction.deleteMany({ where: { commentId: id, userId } });
  if (!deleted.count) return c.json({ error: 'Reaksi tidak ditemukan' }, 404);

  return c.json({ ok: true });
});

// GET /comments/:id/reactions — who reacted, grouped by emoji
commentsApp.get('/:id/reactions', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const id = c.req.param('id');
  const emoji = c.req.query('emoji');

  const rows = await prisma.commentReaction.findMany({
    where: { commentId: id, ...(emoji ? { emoji } : {}) },
    include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  return c.json({
    reactions: rows.map((row) => ({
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

// GET /comments/user/:username — a member's recent comments
commentsApp.get('/user/:username', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const username = c.req.param('username');

  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) return c.json({ error: 'User tidak ditemukan' }, 404);

  const comments = await prisma.comment.findMany({
    where: { authorId: user.id, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    take: 50,
    include: {
      author: true,
      post: { include: { author: true } },
      reactions: { include: { user: { select: { id: true, username: true, displayName: true, avatarUrl: true } } } },
    },
  });

  return c.json({
    comments: comments.map((comment) => ({
      ...serializeComment(comment, currentUserId),
      post: comment.post
        ? {
            id: comment.post.id,
            author: {
              username: comment.post.author?.username || 'unknown',
              displayName: comment.post.author?.displayName || comment.post.author?.username || 'Unknown',
            },
          }
        : null,
    })),
  });
});

export default commentsApp;

// DELETE /comments/:id/moderate — moderator removal with a reason
commentsApp.delete('/:id/moderate', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const id = c.req.param('id');
  const body = await c.req.json().catch(() => ({}));
  const reason = String(body.reason || '').trim();

  const currentUser = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, role: true } });
  if (!currentUser || (currentUser.role !== 'mod' && currentUser.role !== 'dev')) {
    return c.json({ error: 'Akses ditolak. Hanya moderator yang dapat menghapus komentar.' }, 403);
  }
  if (!reason) return c.json({ error: 'Alasan penghapusan wajib diisi' }, 400);

  const comment = await prisma.comment.findUnique({ where: { id }, select: { id: true } });
  if (!comment) return c.json({ error: 'Komentar tidak ditemukan' }, 404);

  await prisma.comment.update({ where: { id }, data: { deletedAt: new Date() } });
  await prisma.notification.deleteMany({ where: { commentId: id } }).catch(() => null);

  return c.json({ ok: true, message: 'Komentar dihapus oleh moderator', reason });
});
