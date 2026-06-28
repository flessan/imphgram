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

// POST /moderation/user/:userId/ban
moderationApp.post('/user/:userId/ban', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');
    const targetUserId = c.req.param('userId');
    const { reason } = await c.req.json();

    try {
        const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
        if (!targetUser) return c.json({ error: 'User tidak ditemukan' }, 404);

        // Cegah ban sesama mod/dev
        if (targetUser.role === 'mod' || targetUser.role === 'dev') {
            return c.json({ error: 'Tidak dapat ban moderator/developer' }, 403);
        }

        await prisma.user.update({
            where: { id: targetUserId },
            data: {
                isBanned: true,
                bannedAt: new Date(),
                banReason: reason
            }
        });

        return c.json({ success: true, message: 'User berhasil di-ban' });
    } catch (e) {
        console.error('Error banning user:', e);
        return c.json({ error: 'Gagal ban user: ' + e.message }, 500);
    }
});

// POST /moderation/user/:userId/unban
moderationApp.post('/user/:userId/unban', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');
    const targetUserId = c.req.param('userId');

    try {
        await prisma.user.update({
            where: { id: targetUserId },
            data: {
                isBanned: false,
                bannedAt: null,
                banReason: null
            }
        });

        return c.json({ success: true, message: 'User berhasil di-unban' });
    } catch (e) {
        console.error('Error unbanning user:', e);
        return c.json({ error: 'Gagal unban user: ' + e.message }, 500);
    }
});

// PATCH /moderation/user/:userId/role
moderationApp.patch('/user/:userId/role', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');
    const targetUserId = c.req.param('userId');
    const { role } = await c.req.json();

    if (!['user', 'mod'].includes(role)) {
        return c.json({ error: 'Role tidak valid' }, 400);
    }

    try {
        const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
        if (!targetUser) return c.json({ error: 'User tidak ditemukan' }, 404);

        // Cegah ubah role dev, atau cegah non-dev mengubah role menjadi dev
        if (targetUser.role === 'dev') {
            return c.json({ error: 'Role developer tidak bisa diubah' }, 403);
        }

        await prisma.user.update({
            where: { id: targetUserId },
            data: { role }
        });

        return c.json({ success: true, message: 'Role user berhasil diubah' });
    } catch (e) {
        console.error('Error updating role:', e);
        return c.json({ error: 'Gagal ubah role: ' + e.message }, 500);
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
        await prisma.$transaction([
            prisma.reaction.deleteMany({ where: { userId: targetUserId } }),
            prisma.pollVote.deleteMany({ where: { userId: targetUserId } }),
            prisma.bookmark.deleteMany({ where: { userId: targetUserId } }),
            prisma.repost.deleteMany({ where: { userId: targetUserId } }),
            prisma.notification.deleteMany({
                where: { OR: [{ senderId: targetUserId }, { receiverId: targetUserId }] }
            }),
            prisma.comment.updateMany({
                where: { authorId: targetUserId },
                data: { deletedAt: new Date(), content: '[Deleted]' }
            }),
            prisma.post.deleteMany({ where: { authorId: targetUserId } }),
            prisma.follow.deleteMany({
                where: { OR: [{ followerId: targetUserId }, { followingId: targetUserId }] }
            }),
            prisma.block.deleteMany({
                where: { OR: [{ blockerId: targetUserId }, { blockedId: targetUserId }] }
            }),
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

// ================= BULK ACTIONS =================

// POST /moderation/bulk-delete
moderationApp.post('/bulk-delete', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');
    const moderator = c.get('currentUser');
    const { userIds } = await c.req.json();

    if (moderator.role !== 'dev') {
        return c.json({ error: 'Hanya developer yang dapat hard delete' }, 403);
    }

    if (!Array.isArray(userIds) || userIds.length === 0) {
        return c.json({ error: 'User IDs tidak valid' }, 400);
    }

    try {
        await prisma.$transaction([
            prisma.reaction.deleteMany({ where: { userId: { in: userIds } } }),
            prisma.pollVote.deleteMany({ where: { userId: { in: userIds } } }),
            prisma.bookmark.deleteMany({ where: { userId: { in: userIds } } }),
            prisma.repost.deleteMany({ where: { userId: { in: userIds } } }),
            prisma.notification.deleteMany({
                where: { OR: [{ senderId: { in: userIds } }, { receiverId: { in: userIds } }] }
            }),
            prisma.comment.updateMany({
                where: { authorId: { in: userIds } },
                data: { deletedAt: new Date(), content: '[Deleted]' }
            }),
            prisma.post.deleteMany({ where: { authorId: { in: userIds } } }),
            prisma.follow.deleteMany({
                where: { OR: [{ followerId: { in: userIds } }, { followingId: { in: userIds } }] }
            }),
            prisma.block.deleteMany({
                where: { OR: [{ blockerId: { in: userIds } }, { blockedId: { in: userIds } }] }
            }),
            // Jangan hapus user dengan role dev secara massal sebagai pengaman
            prisma.user.deleteMany({
                where: { id: { in: userIds }, role: { not: 'dev' } }
            })
        ]);

        return c.json({
            success: true,
            message: `${userIds.length} user berhasil dihapus permanen`
        });
    } catch (e) {
        console.error('Error bulk deleting users:', e);
        return c.json({ error: 'Gagal bulk delete: ' + e.message }, 500);
    }
});

// POST /moderation/bulk-ban
moderationApp.post('/bulk-ban', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');
    const { userIds, reason } = await c.req.json();

    if (!Array.isArray(userIds) || userIds.length === 0) {
        return c.json({ error: 'User IDs tidak valid' }, 400);
    }

    try {
        // Hanya ban user dengan role 'user' (tidak bisa ban mod/dev)
        const result = await prisma.user.updateMany({
            where: {
                id: { in: userIds },
                role: 'user',
                isBanned: false
            },
            data: {
                isBanned: true,
                bannedAt: new Date(),
                banReason: reason
            }
        });

        return c.json({
            success: true,
            message: `${result.count} user berhasil di-ban`
        });
    } catch (e) {
        console.error('Error bulk banning users:', e);
        return c.json({ error: 'Gagal bulk ban: ' + e.message }, 500);
    }
});

// POST /moderation/bulk-role
moderationApp.post('/bulk-role', authRequired, checkModerator, async (c) => {
    const prisma = c.get('prisma');
    const { userIds, role } = await c.req.json();

    if (!Array.isArray(userIds) || userIds.length === 0) {
        return c.json({ error: 'User IDs tidak valid' }, 400);
    }

    if (!['user', 'mod'].includes(role)) {
        return c.json({ error: 'Role tidak valid' }, 400);
    }

    try {
        const result = await prisma.user.updateMany({
            where: {
                id: { in: userIds },
                role: { not: 'dev' } // Tidak bisa ubah role dev
            },
            data: { role }
        });

        return c.json({
            success: true,
            message: `${result.count} user berhasil diubah rolenya`
        });
    } catch (e) {
        console.error('Error bulk updating roles:', e);
        return c.json({ error: 'Gagal bulk update role: ' + e.message }, 500);
    }
});

export default moderationApp;