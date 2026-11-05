import { Hono } from 'hono';
import { authRequired } from '../middleware/auth.js';

const blocksApp = new Hono();

// The block API is mounted at /api/blocks, so routes here are relative to that
// prefix:  POST /api/blocks/users/:username/block
//          DELETE /api/blocks/users/:username/block
//          GET /api/blocks
blocksApp.post('/users/:username/block', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const targetUsername = c.req.param('username');

  try {
    const target = await prisma.user.findUnique({ where: { username: targetUsername } });
    if (!target) return c.json({ error: 'User tidak ditemukan' }, 404);
    if (target.id === userId) return c.json({ error: 'Tidak bisa block diri sendiri' }, 400);

    const existing = await prisma.block.findUnique({
      where: { blockerId_blockedId: { blockerId: userId, blockedId: target.id } },
    });
    if (existing) return c.json({ ok: true, blocked: true, alreadyBlocked: true });

    await prisma.block.create({ data: { blockerId: userId, blockedId: target.id } });

    // Blocking severs the relationship in both directions, exactly like most
    // social platforms: no lingering follow edges either way.
    await prisma.follow.deleteMany({
      where: {
        OR: [
          { followerId: userId, followingId: target.id },
          { followerId: target.id, followingId: userId },
        ],
      },
    });

    return c.json({ ok: true, blocked: true, message: 'User berhasil di-block' });
  } catch (error) {
    console.error('[blocks] block failed:', error?.message || error);
    return c.json({ error: 'Gagal block user' }, 500);
  }
});

blocksApp.delete('/users/:username/block', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const targetUsername = c.req.param('username');

  try {
    const target = await prisma.user.findUnique({ where: { username: targetUsername } });
    if (!target) return c.json({ error: 'User tidak ditemukan' }, 404);

    await prisma.block.deleteMany({ where: { blockerId: userId, blockedId: target.id } });
    return c.json({ ok: true, blocked: false, message: 'User berhasil di-unblock' });
  } catch (error) {
    console.error('[blocks] unblock failed:', error?.message || error);
    return c.json({ error: 'Gagal unblock user' }, 500);
  }
});

blocksApp.get('/', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const page = Math.max(1, parseInt(c.req.query('page')) || 1);
  const limit = 20;

  try {
    const blocks = await prisma.block.findMany({
      where: { blockerId: userId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { blocked: true },
    });

    const blockedUsers = blocks.map((block) => ({
      id: block.blocked.id,
      username: block.blocked.username,
      displayName: block.blocked.displayName || block.blocked.username,
      avatarUrl: block.blocked.avatarUrl || '',
      bio: block.blocked.bio || '',
      blockedAt: block.createdAt,
    }));

    const totalCount = await prisma.block.count({ where: { blockerId: userId } });

    return c.json({
      blockedUsers,
      totalCount,
      page,
      hasMore: page * limit < totalCount,
    });
  } catch (error) {
    console.error('[blocks] list failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat blocked users' }, 500);
  }
});

export default blocksApp;
