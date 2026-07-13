// functions/api/routes/feed.js
import { Hono } from 'hono';
import { authOptional } from '../middleware/auth.js';

const feedApp = new Hono();

// Keep the public feed available while optional feature migrations (polls,
// reactions, bookmarks, etc.) are being rolled out. The core projection only
// references tables and columns from the initial production schema.
const corePostSelect = {
    id: true,
    content: true,
    embedUrl: true,
    isAnonymous: true,
    anonymousName: true,
    mood: true,
    status: true,
    createdAt: true,
    updatedAt: true,
    authorId: true,
    author: {
        select: {
            id: true,
            username: true,
            displayName: true,
            avatarUrl: true,
            bio: true,
            role: true
        }
    },
    tags: true,
    likedBy: { select: { id: true } },
    _count: { select: { comments: true } },
    quotedPost: {
        select: {
            id: true,
            content: true,
            embedUrl: true,
            isAnonymous: true,
            anonymousName: true,
            mood: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            authorId: true,
            author: {
                select: {
                    id: true,
                    username: true,
                    displayName: true,
                    avatarUrl: true,
                    bio: true,
                    role: true
                }
            },
            tags: true,
            likedBy: { select: { id: true } },
            _count: { select: { comments: true } }
        }
    }
};

async function fetchCoreFeed(prisma, { where, orderBy, page, limit }) {
    return prisma.post.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: corePostSelect
    });
}

// Helper untuk konversi post ke JSON publik (copy dari posts.js)
function anonymizePost(post, currentUserId) {
    if (!post) return null;
    const isMine = currentUserId ? String(post.authorId) === String(currentUserId) : false;

    // Check bookmark status
    const isBookmarked = currentUserId && post.bookmarks
        ? post.bookmarks.some(b => String(b.userId) === String(currentUserId))
        : false;

    const result = {
        _id: post.id,
        id: post.id,
        content: post.content,
        embedUrl: post.embedUrl || '',
        isAnonymous: post.isAnonymous,
        anonymousName: post.anonymousName || '',
        mood: post.mood || 'default',
        status: post.status,
        isEdited: post.isEdited || false,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt,
        tags: post.tags || [],
        likes: (post.likedBy || []).map((u) => u.id),
        commentsCount: post._count?.comments || 0,
        isMine,
        isPinned: post.isPinned || false,
        isBookmarked,
        viewCount: post.viewCount || 0,
        isSensitive: post.isSensitive || false,
        scheduleAt: post.scheduleAt || null,
        author: post.isAnonymous ? {
            _id: 'anonim',
            id: 'anonim',
            username: 'anonim',
            displayName: post.anonymousName || 'Bisikan Misterius',
            avatarUrl: '',
            bio: 'Akun anonim di Anonimbuz.'
        } : {
            _id: post.author?.id || 'unknown',
            id: post.author?.id || 'unknown',
            username: post.author?.username || 'unknown',
            displayName: post.author?.displayName || post.author?.username || 'Unknown',
            avatarUrl: post.author?.avatarUrl || '',
            bio: post.author?.bio || ''
        },
        role: post.author?.role || null
    };

    // Handle poll
    if (post.poll) {
        const totalVotes = post.poll.options.reduce((sum, opt) => sum + (opt.votes ? opt.votes.length : 0), 0);
        const hasVoted = currentUserId ? post.poll.options.some(opt => opt.votes && opt.votes.some(v => String(v.userId) === String(currentUserId))) : false;
        const userVoteOptionId = currentUserId ? post.poll.options.find(opt => opt.votes && opt.votes.some(v => String(v.userId) === String(currentUserId)))?.id : null;

        result.poll = {
            id: post.poll.id,
            question: post.poll.question,
            expiresAt: post.poll.expiresAt,
            isExpired: new Date(post.poll.expiresAt) < new Date(),
            hasVoted,
            userVoteOptionId,
            totalVotes,
            options: post.poll.options.map(opt => ({
                id: opt.id,
                text: opt.text,
                votesCount: opt.votes ? opt.votes.length : 0
            }))
        };
    } else {
        result.poll = null;
    }

    // Handle reactions
    if (post.reactions && post.reactions.length > 0) {
        const counts = {};
        post.reactions.forEach(r => {
            counts[r.emoji] = (counts[r.emoji] || 0) + 1;
        });
        const userReaction = currentUserId ? post.reactions.find(r => String(r.userId) === String(currentUserId))?.emoji : null;

        result.reactions = Object.entries(counts).map(([emoji, count]) => ({
            emoji,
            count
        }));
        result.userReaction = userReaction;
    } else {
        result.reactions = [];
        result.userReaction = null;
    }

    if (post.quotedPost) {
        result.repostOf = anonymizePost(post.quotedPost, currentUserId);
    }

    return result;
}

// GET /recent - Feed global terbaru
feedApp.get('/recent', authOptional, async (c) => {
    const prisma = c.get('prisma');
    const currentUserId = c.get('userId');
    const page = Math.max(1, parseInt(c.req.query('page')) || 1);
    const limit = Math.min(50, parseInt(c.req.query('limit')) || 20);

    try {
        const posts = await prisma.post.findMany({
            where: { status: 'ACTIVE', deletedAt: null },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
            include: {
                author: true,
                tags: true,
                likedBy: { select: { id: true } },
                _count: { select: { comments: true } },
                bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { userId: true } } : false,
                poll: {
                    include: {
                        options: { include: { votes: true } }
                    }
                },
                reactions: true,
                quotedPost: {
                    include: {
                        author: true,
                        tags: true,
                        likedBy: { select: { id: true } },
                        _count: { select: { comments: true } },
                        poll: { include: { options: { include: { votes: true } } } },
                        reactions: true
                    }
                }
            }
        });

        return c.json({
            posts: posts.map(p => anonymizePost(p, currentUserId)),
            page,
            hasMore: posts.length === limit
        });
    } catch (error) {
        console.error('Error fetching recent feed with optional features; using core feed:', error);
        try {
            const posts = await fetchCoreFeed(prisma, {
                where: { status: 'ACTIVE', deletedAt: null },
                orderBy: { createdAt: 'desc' },
                page,
                limit
            });
            return c.json({
                posts: posts.map(p => anonymizePost(p, currentUserId)),
                page,
                hasMore: posts.length === limit,
                degraded: true
            });
        } catch (fallbackError) {
            console.error('Error fetching recent core feed:', fallbackError);
            return c.json({ error: 'Gagal memuat feed recent' }, 500);
        }
    }
});

// GET /for-you - Feed "For You"
feedApp.get('/for-you', authOptional, async (c) => {
    const prisma = c.get('prisma');
    const currentUserId = c.get('userId');
    const page = Math.max(1, parseInt(c.req.query('page')) || 1);
    const limit = Math.min(50, parseInt(c.req.query('limit')) || 20);

    try {
        const posts = await prisma.post.findMany({
            where: { status: 'ACTIVE', deletedAt: null },
            orderBy: { createdAt: 'desc' },
            skip: (page - 1) * limit,
            take: limit,
            include: {
                author: true,
                tags: true,
                likedBy: { select: { id: true } },
                _count: { select: { comments: true } },
                bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { userId: true } } : false,
                poll: { include: { options: { include: { votes: true } } } },
                reactions: true,
                quotedPost: {
                    include: {
                        author: true,
                        tags: true,
                        likedBy: { select: { id: true } },
                        _count: { select: { comments: true } },
                        reactions: true
                    }
                }
            }
        });

        return c.json({
            posts: posts.map(p => anonymizePost(p, currentUserId)),
            page,
            hasMore: posts.length === limit
        });
    } catch (error) {
        console.error('Error fetching for-you feed with optional features; using core feed:', error);
        try {
            const posts = await fetchCoreFeed(prisma, {
                where: { status: 'ACTIVE', deletedAt: null },
                orderBy: { createdAt: 'desc' },
                page,
                limit
            });
            return c.json({
                posts: posts.map(p => anonymizePost(p, currentUserId)),
                page,
                hasMore: posts.length === limit,
                degraded: true
            });
        } catch (fallbackError) {
            console.error('Error fetching for-you core feed:', fallbackError);
            return c.json({ error: 'Gagal memuat feed for-you' }, 500);
        }
    }
});

// GET /search - Search posts by keyword
feedApp.get('/search', authOptional, async (c) => {
    const prisma = c.get('prisma');
    const currentUserId = c.get('userId');
    const q = (c.req.query('q') || '').trim();
    const sort = c.req.query('sort') || 'recent'; // 'recent' | 'popular'
    const page = Math.max(1, parseInt(c.req.query('page')) || 1);
    const limit = Math.min(50, parseInt(c.req.query('limit')) || 20);

    if (!q) {
        return c.json({ posts: [], total: 0, page, hasMore: false });
    }

    try {
        const where = {
            status: 'ACTIVE',
            deletedAt: null,
            OR: [
                { content: { contains: q, mode: 'insensitive' } },
                { author: { username: { contains: q, mode: 'insensitive' } } },
                { author: { displayName: { contains: q, mode: 'insensitive' } } },
                { tags: { some: { name: { contains: q, mode: 'insensitive' } } } }
            ]
        };

        const orderBy = sort === 'popular'
            ? [{ likedBy: { _count: 'desc' } }, { createdAt: 'desc' }]
            : { createdAt: 'desc' };

        const [posts, total] = await Promise.all([
            prisma.post.findMany({
                where,
                orderBy,
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    author: true,
                    tags: true,
                    likedBy: { select: { id: true } },
                    _count: { select: { comments: true } },
                    bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { userId: true } } : false,
                    poll: { include: { options: { include: { votes: true } } } },
                    reactions: true,
                    quotedPost: {
                        include: {
                            author: true,
                            tags: true,
                            likedBy: { select: { id: true } },
                            _count: { select: { comments: true } },
                            reactions: true
                        }
                    }
                }
            }),
            prisma.post.count({ where })
        ]);

        return c.json({
            posts: posts.map(p => anonymizePost(p, currentUserId)),
            total,
            page,
            hasMore: (page * limit) < total,
            query: q
        });
    } catch (error) {
        console.error('Error searching posts:', error);
        return c.json({ error: 'Gagal mencari postingan' }, 500);
    }
});

// GET /trending - Trending posts (by engagement)
feedApp.get('/trending', authOptional, async (c) => {
    const prisma = c.get('prisma');
    const currentUserId = c.get('userId');
    const page = Math.max(1, parseInt(c.req.query('page')) || 1);
    const limit = Math.min(50, parseInt(c.req.query('limit')) || 20);

    try {
        // Get posts from last 7 days with most engagement
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const posts = await prisma.post.findMany({
            where: {
                status: 'ACTIVE',
                deletedAt: null,
                createdAt: { gte: sevenDaysAgo }
            },
            orderBy: [
                { likedBy: { _count: 'desc' } },
                { createdAt: 'desc' }
            ],
            skip: (page - 1) * limit,
            take: limit,
            include: {
                author: true,
                tags: true,
                likedBy: { select: { id: true } },
                _count: { select: { comments: true } },
                bookmarks: currentUserId ? { where: { userId: currentUserId }, select: { userId: true } } : false,
                poll: { include: { options: { include: { votes: true } } } },
                reactions: true,
                quotedPost: {
                    include: {
                        author: true,
                        tags: true,
                        likedBy: { select: { id: true } },
                        _count: { select: { comments: true } },
                        reactions: true
                    }
                }
            }
        });

        return c.json({
            posts: posts.map(p => anonymizePost(p, currentUserId)),
            page,
            hasMore: posts.length === limit
        });
    } catch (error) {
        console.error('Error fetching trending feed:', error);
        return c.json({ error: 'Gagal memuat trending' }, 500);
    }
});

export default feedApp;