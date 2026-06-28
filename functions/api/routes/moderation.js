import { Hono } from 'hono';
import { authRequired } from '../middleware/auth.js';

const moderationApp = new Hono();

// Middleware: cek moderator/dev
async function checkModerator(c, next) {
    const prisma = c.get('prisma');
    const userId = c.get('userId');

    const currentUser = await prisma.user.findUnique({
        where: { id: userId }
    });

    if (!currentUser || (currentUser.role !== 'mod' && currentUser.role !== 'dev')) {
        return c.json({ error: 'Akses ditolak' }, 403);
    }

    c.set('currentUser', currentUser);
    await next();
}

// GET /moderation/stats
moderationApp.get('/stats', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');

    try {
        const [totalUsers, bannedUsers, totalPosts, deletedPosts] = await Promise.all([
            prisma.user.count(),
            prisma.user.count({ where: { isBanned: true } }),
            prisma.post.count({ where: { deletedAt: null } }),
            prisma.post.count({ where: { deletedAt: { not: null } } })
        ]);

        return c.json({
            stats: { totalUsers, bannedUsers, totalPosts, deletedPosts }
        });
    } catch (e) {
        console.error('Error fetching stats:', e);
        return c.json({ error: 'Gagal fetch stats' }, 500);
    }
});

// GET /moderation/all-users
moderationApp.get('/all-users', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');

    try {
        const users = await prisma.user.findMany({
            orderBy: { createdAt: 'desc' },
            include: { _count: { select: { posts: true } } }
        });

        return c.json({ users });
    } catch (e) {
        console.error('Error fetching users:', e);
        return c.json({ error: 'Gagal fetch users' }, 500);
    }
});

// GET /moderation/banned-users
moderationApp.get('/banned-users', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');

    try {
        const bannedUsers = await prisma.user.findMany({
            where: { isBanned: true },
            include: { _count: { select: { posts: true } } },
            orderBy: { bannedAt: 'desc' }
        });

        return c.json({ bannedUsers });
    } catch (e) {
        console.error('Error fetching banned users:', e);
        return c.json({ error: 'Gagal fetch banned users' }, 500);
    }
});

// DELETE /moderation/user/:userId/hard-delete - HARD DELETE USER
moderationApp.delete('/user/:userId/hard-delete', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');
    const moderator = c.get('currentUser');
    const targetUserId = c.req.param('userId');

    // Hanya dev yang bisa hard delete
    if (moderator.role !== 'dev') {
        return c.json({ error: 'Hanya developer yang dapat hard delete' }, 403);
    }

    try {
        // Transaction: hapus semua data user
        await prisma.$transaction([
            // Hapus reactions
            prisma.reaction.deleteMany({ where: { userId: targetUserId } }),

            // Hapus poll votes
            prisma.pollVote.deleteMany({ where: { userId: targetUserId } }),

            // Hapus bookmarks
            prisma.bookmark.deleteMany({ where: { userId: targetUserId } }),

            // Hapus reposts
            prisma.repost.deleteMany({ where: { userId: targetUserId } }),

            // Hapus notifications (sent & received)
            prisma.notification.deleteMany({
                where: { OR: [{ senderId: targetUserId }, { receiverId: targetUserId }] }
            }),

            // Soft delete comments
            prisma.comment.updateMany({
                where: { authorId: targetUserId },
                data: { deletedAt: new Date(), content: '[Deleted]' }
            }),

            // Hapus posts (cascade ke likes, quotes, dll)
            prisma.post.deleteMany({ where: { authorId: targetUserId } }),

            // Hapus follows
            prisma.follow.deleteMany({
                where: { OR: [{ followerId: targetUserId }, { followingId: targetUserId }] }
            }),

            // Hapus blocks
            prisma.block.deleteMany({
                where: { OR: [{ blockerId: targetUserId }, { blockedId: targetUserId }] }
            }),

            // Finally delete user
            prisma.user.delete({ where: { id: targetUserId } })
        ]);

        return c.json({
            success: true,
            message: 'User dan semua data terkait telah dihapus permanen'
        });
    } catch (e) {
        console.error('Error hard deleting user:', e);
        return c.json({ error: 'Gagal hapus user: ' + e.message }, 500);
    }
});

export default moderationApp;