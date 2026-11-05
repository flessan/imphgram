// functions/api/routes/feed.js
import { Hono } from 'hono';
import { authOptional } from '../middleware/auth.js';
import { serializePost, postInclude } from '../lib/serialize.js';
import { hiddenAuthorIds } from '../lib/privacy.js';

const feedApp = new Hono();

const MAX_PAGE_SIZE = 50;

function pagination(c) {
  const page = Math.max(1, parseInt(c.req.query('page')) || 1);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, parseInt(c.req.query('limit')) || 20));
  return { page, limit };
}

function scheduledFilter() {
  return { OR: [{ scheduleAt: null }, { scheduleAt: { lte: new Date() } }] };
}

function visibleWhere(hidden = []) {
  return {
    status: 'ACTIVE',
    deletedAt: null,
    ...scheduledFilter(),
    ...(hidden.length ? { authorId: { notIn: hidden } } : {}),
  };
}

async function feedResponse(prisma, c, where, orderBy) {
  const { page, limit } = pagination(c);
  const currentUserId = c.get('userId');

  const posts = await prisma.post.findMany({
    where,
    orderBy,
    skip: (page - 1) * limit,
    take: limit,
    include: postInclude(currentUserId),
  });

  return c.json({
    posts: posts.map((post) => serializePost(post, currentUserId)),
    page,
    hasMore: posts.length === limit,
  });
}

// GET /feed/recent — global latest posts
feedApp.get('/recent', authOptional, async (c) => {
  const prisma = c.get('prisma');
  try {
    const hidden = await hiddenAuthorIds(prisma, c.get('userId'));
    return await feedResponse(prisma, c, visibleWhere(hidden), [{ createdAt: 'desc' }]);
  } catch (error) {
    console.error('[feed] recent failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat feed' }, 500);
  }
});

// GET /feed/for-you — ranked feed.
// Score = engagement (reactions, comments, recency) with a small boost for
// accounts the viewer follows. Implemented as a bounded candidate scan so it
// stays cheap on serverless Postgres.
feedApp.get('/for-you', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const { page, limit } = pagination(c);

  try {
    const hidden = await hiddenAuthorIds(prisma, currentUserId);
    const following = currentUserId
      ? await prisma.follow.findMany({ where: { followerId: currentUserId }, select: { followingId: true } })
      : [];
    const followingIds = new Set(following.map((follow) => follow.followingId));

    const since = new Date();
    since.setDate(since.getDate() - 21);

    const candidates = await prisma.post.findMany({
      where: { ...visibleWhere(hidden), createdAt: { gte: since } },
      orderBy: [{ createdAt: 'desc' }],
      take: 240,
      include: postInclude(currentUserId),
    });

    const now = Date.now();
    const scored = candidates
      .map((post) => {
        const reactions = post.reactions?.length || 0;
        const comments = post._count?.comments || 0;
        const ageHours = Math.max(1, (now - new Date(post.createdAt).getTime()) / 3600000);
        const engagement = reactions * 3 + comments * 4;
        const followBoost = followingIds.has(post.authorId) ? 12 : 0;
        const pinBoost = post.isPinned ? 6 : 0;
        const score = (engagement + followBoost + pinBoost + 1) / Math.pow(ageHours + 2, 0.55);
        return { post, score };
      })
      .sort((a, b) => b.score - a.score);

    const start = (page - 1) * limit;
    const slice = scored.slice(start, start + limit);

    return c.json({
      posts: slice.map((entry) => serializePost(entry.post, currentUserId)),
      page,
      hasMore: start + limit < scored.length,
      ranked: true,
    });
  } catch (error) {
    console.error('[feed] for-you failed, falling back to recent:', error?.message || error);
    try {
      const hidden = await hiddenAuthorIds(prisma, currentUserId);
      return await feedResponse(prisma, c, visibleWhere(hidden), [{ createdAt: 'desc' }]);
    } catch (fallbackError) {
      console.error('[feed] for-you fallback failed:', fallbackError?.message || fallbackError);
      return c.json({ error: 'Gagal memuat feed' }, 500);
    }
  }
});

// GET /feed/following — thin alias for clients that expect it under /feed.
feedApp.get('/following', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  if (!currentUserId) return c.json({ posts: [], page: 1, hasMore: false, requiresAuth: true });

  const following = await prisma.follow.findMany({ where: { followerId: currentUserId }, select: { followingId: true } });
  if (!following.length) return c.json({ posts: [], page: 1, hasMore: false });

  const hidden = await hiddenAuthorIds(prisma, currentUserId);
  return feedResponse(
    prisma,
    c,
    { ...visibleWhere(hidden), isAnonymous: false, authorId: { in: following.map((follow) => follow.followingId).filter((id) => !hidden.includes(id)) } },
    [{ createdAt: 'desc' }],
  );
});

// GET /feed/search — full-text-ish search across posts, tags and authors
feedApp.get('/search', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const q = (c.req.query('q') || '').trim();
  const sort = c.req.query('sort') || 'recent';
  const { page, limit } = pagination(c);

  // An empty query is a valid request: return an empty result set so the UI can
  // render its "type to search" state without treating it as an error.
  if (!q) return c.json({ posts: [], total: 0, page, hasMore: false, query: '' });

  try {
    const hidden = await hiddenAuthorIds(prisma, currentUserId);
    const where = {
      ...visibleWhere(hidden),
      OR: [
        { content: { contains: q, mode: 'insensitive' } },
        { author: { username: { contains: q, mode: 'insensitive' } } },
        { author: { displayName: { contains: q, mode: 'insensitive' } } },
        { tags: { some: { name: { contains: q, mode: 'insensitive' } } } },
      ],
    };

    const orderBy = sort === 'popular'
      ? [{ likedBy: { _count: 'desc' } }, { createdAt: 'desc' }]
      : sort === 'discussed'
        ? [{ comments: { _count: 'desc' } }, { createdAt: 'desc' }]
        : { createdAt: 'desc' };

    const [posts, total] = await Promise.all([
      prisma.post.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        include: postInclude(currentUserId),
      }),
      prisma.post.count({ where }),
    ]);

    return c.json({
      posts: posts.map((post) => serializePost(post, currentUserId)),
      total,
      page,
      hasMore: page * limit < total,
      query: q,
    });
  } catch (error) {
    console.error('[feed] search failed:', error?.message || error);
    return c.json({ error: 'Gagal mencari postingan' }, 500);
  }
});

// GET /feed/stories — the story rail above the feed.
//
// There is no separate "story" table: a story is simply a member who posted
// recently. We return the newest post per active author in the last 24 hours,
// which is cheap (one bounded query) and needs no schema change.
feedApp.get('/stories', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');

  try {
    const hidden = await hiddenAuthorIds(prisma, currentUserId);
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const posts = await prisma.post.findMany({
      where: { ...visibleWhere(hidden), isAnonymous: false, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: postInclude(currentUserId),
    });

    const seen = new Set();
    const stories = [];
    for (const post of posts) {
      if (post.isAnonymous) continue;
      const authorId = post.authorId || post.author?.id;
      if (!authorId || seen.has(authorId)) continue;
      seen.add(authorId);
      stories.push({
        id: post.id,
        postId: post.id,
        username: post.author?.username || 'anonim',
        displayName: post.author?.displayName || post.author?.username || 'Anonim',
        avatarUrl: post.author?.avatarUrl || '',
        preview: (post.content || '').slice(0, 90),
        mediaUrl: post.mediaAssets?.[0]?.url || null,
        createdAt: post.createdAt,
        isMine: currentUserId ? String(authorId) === String(currentUserId) : false,
      });
      if (stories.length >= 12) break;
    }

    return c.json({ stories, generatedAt: new Date().toISOString() });
  } catch (error) {
    console.error('[feed] stories failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat stories' }, 500);
  }
});

// GET /feed/trending — most engaged posts of the last 7 days
feedApp.get('/trending', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');
  const { page, limit } = pagination(c);

  try {
    const hidden = await hiddenAuthorIds(prisma, currentUserId);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const posts = await prisma.post.findMany({
      where: { ...visibleWhere(hidden), createdAt: { gte: sevenDaysAgo } },
      orderBy: [{ likedBy: { _count: 'desc' } }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: postInclude(currentUserId),
    });

    return c.json({
      posts: posts.map((post) => serializePost(post, currentUserId)),
      page,
      hasMore: posts.length === limit,
    });
  } catch (error) {
    console.error('[feed] trending failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat trending' }, 500);
  }
});

// GET /feed/discover — aggregated payload for the right rail / explore page:
// trending tags, suggested members and top posts in a single round trip.
feedApp.get('/discover', authOptional, async (c) => {
  const prisma = c.get('prisma');
  const currentUserId = c.get('userId');

  try {
    const [tags, suggested, trending] = await Promise.all([
      prisma.tag.findMany({ orderBy: { usageCount: 'desc' }, take: 8 }),
      prisma.user.findMany({
        where: currentUserId ? { id: { not: currentUserId } } : {},
        orderBy: [{ followers: { _count: 'desc' } }, { createdAt: 'asc' }],
        take: 5,
        select: {
          id: true, username: true, displayName: true, avatarUrl: true, bio: true, role: true,
          _count: { select: { followers: true, posts: true } },
        },
      }),
      prisma.post.findMany({
        where: { ...visibleWhere([]), createdAt: { gte: new Date(Date.now() - 7 * 86400000) } },
        orderBy: [{ likedBy: { _count: 'desc' } }],
        take: 3,
        include: postInclude(currentUserId),
      }),
    ]);

    let followingIds = new Set();
    if (currentUserId && suggested.length) {
      const follows = await prisma.follow.findMany({
        where: { followerId: currentUserId, followingId: { in: suggested.map((user) => user.id) } },
        select: { followingId: true },
      });
      followingIds = new Set(follows.map((follow) => follow.followingId));
    }

    return c.json({
      tags: tags.map((tag) => ({
        id: tag.id, name: tag.name, slug: tag.slug, category: tag.category, usageCount: tag.usageCount,
      })),
      people: suggested.map((user) => ({
        id: user.id,
        username: user.username,
        displayName: user.displayName || user.username,
        avatarUrl: user.avatarUrl || '',
        bio: user.bio || '',
        role: user.role,
        followersCount: user._count.followers,
        postsCount: user._count.posts,
        isFollowing: followingIds.has(user.id),
      })),
      trending: trending.map((post) => serializePost(post, currentUserId)),
    });
  } catch (error) {
    console.error('[feed] discover failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat jelajah' }, 500);
  }
});

export default feedApp;
