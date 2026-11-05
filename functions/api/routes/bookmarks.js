import { Hono } from 'hono';
import { authRequired } from '../middleware/auth.js';
import { serializePost, postInclude } from '../lib/serialize.js';

const bookmarksApp = new Hono();

// Actions are also exported separately so they can be mounted at `/posts`,
// which is where the client calls them (`POST /api/posts/:id/bookmark`).
export const bookmarkActionsApp = new Hono();

// POST /posts/:id/bookmark — idempotent add
const addBookmark = async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');

  try {
    const post = await prisma.post.findFirst({
      where: { id: postId, status: 'ACTIVE', deletedAt: null },
      select: { id: true },
    });
    if (!post) return c.json({ error: 'Post tidak ditemukan' }, 404);

    const existing = await prisma.bookmark.findUnique({ where: { userId_postId: { userId, postId } } });
    if (existing) return c.json({ ok: true, bookmarked: true, alreadyBookmarked: true });

    await prisma.bookmark.create({ data: { userId, postId } });
    return c.json({ ok: true, bookmarked: true, message: 'Post berhasil di-bookmark' });
  } catch (error) {
    console.error('[bookmarks] create failed:', error?.message || error);
    return c.json({ error: 'Gagal bookmark post' }, 500);
  }
};

// DELETE /posts/:id/bookmark — idempotent remove
const removeBookmark = async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const postId = c.req.param('id');

  try {
    await prisma.bookmark.deleteMany({ where: { userId, postId } });
    return c.json({ ok: true, bookmarked: false, message: 'Bookmark berhasil dihapus' });
  } catch (error) {
    console.error('[bookmarks] delete failed:', error?.message || error);
    return c.json({ error: 'Gagal menghapus bookmark' }, 500);
  }
};

bookmarksApp.post('/posts/:id/bookmark', authRequired, addBookmark);
bookmarksApp.delete('/posts/:id/bookmark', authRequired, removeBookmark);
bookmarkActionsApp.post('/:id/bookmark', authRequired, addBookmark);
bookmarkActionsApp.delete('/:id/bookmark', authRequired, removeBookmark);

// GET /bookmarks — saved posts, newest first
bookmarksApp.get('/', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const page = Math.max(1, parseInt(c.req.query('page')) || 1);
  const limit = 20;

  try {
    const bookmarks = await prisma.bookmark.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { post: { include: postInclude(userId) } },
    });

    // Keep the bookmark timestamp available for sorting/feedback but never
    // leak removed or deleted posts.
    const posts = bookmarks
      .filter((bookmark) => bookmark.post && bookmark.post.status === 'ACTIVE' && !bookmark.post.deletedAt)
      .map((bookmark) => ({
        ...serializePost(bookmark.post, userId),
        bookmarkedAt: bookmark.createdAt,
      }));

    const totalCount = await prisma.bookmark.count({ where: { userId } });

    return c.json({ posts, totalCount, page, hasMore: page * limit < totalCount });
  } catch (error) {
    console.error('[bookmarks] list failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat bookmarks' }, 500);
  }
});

export default bookmarksApp;
