// functions/api/routes/notifications.js
import { Hono } from 'hono';
import { authRequired } from '../middleware/auth.js';
import { NOTIFICATION_INCLUDE, notificationToJSON } from '../lib/notificationSerializer.js';

const notificationsApp = new Hono();

// GET /notifications/unread-count — badge counter
notificationsApp.get('/unread-count', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');

  try {
    const count = await prisma.notification.count({ where: { receiverId: userId, isRead: false } });
    return c.json({ count, unreadCount: count });
  } catch (error) {
    console.error('[notifications] unread-count failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat jumlah notifikasi' }, 500);
  }
});

// GET /notifications — inbox with unread summary and optional filtering.
// Reading the list no longer flips every row to read; the member can mark all
// read explicitly, or individual rows as they tap them.
notificationsApp.get('/', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const page = Math.max(1, parseInt(c.req.query('page')) || 1);
  const limit = Math.min(50, parseInt(c.req.query('limit')) || 20);

  try {
    const notifications = await prisma.notification.findMany({
      where: { receiverId: userId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: NOTIFICATION_INCLUDE,
    });

    const [totalCount, unreadCount] = await Promise.all([
      prisma.notification.count({ where: { receiverId: userId } }),
      prisma.notification.count({ where: { receiverId: userId, isRead: false } }),
    ]);

    return c.json({
      notifications: notifications.map((notification) => notificationToJSON(notification)),
      page,
      limit,
      totalCount,
      unreadCount,
      hasMore: page * limit < totalCount,
    });
  } catch (error) {
    console.error('[notifications] list failed:', error?.message || error);
    return c.json({ error: 'Gagal memuat notifikasi' }, 500);
  }
});

const markAllAsReadHandler = async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');

  try {
    await prisma.notification.updateMany({ where: { receiverId: userId, isRead: false }, data: { isRead: true } });
    return c.json({ ok: true, message: 'Semua notifikasi ditandai sebagai sudah dibaca' });
  } catch (error) {
    console.error('[notifications] read-all failed:', error?.message || error);
    return c.json({ error: 'Gagal menandai notifikasi' }, 500);
  }
};

notificationsApp.post('/read-all', authRequired, markAllAsReadHandler);
notificationsApp.patch('/read-all', authRequired, markAllAsReadHandler);

notificationsApp.patch('/:id/read', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const notificationId = c.req.param('id');

  try {
    const notification = await prisma.notification.findUnique({ where: { id: notificationId } });
    if (!notification) return c.json({ error: 'Notifikasi tidak ditemukan' }, 404);
    if (notification.receiverId !== userId) return c.json({ error: 'Akses ditolak' }, 403);

    await prisma.notification.update({ where: { id: notificationId }, data: { isRead: true } });
    return c.json({ ok: true });
  } catch (error) {
    console.error('[notifications] mark-read failed:', error?.message || error);
    return c.json({ error: 'Gagal mengubah status notifikasi' }, 500);
  }
});

notificationsApp.delete('/:id', authRequired, async (c) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');
  const notificationId = c.req.param('id');

  try {
    const notification = await prisma.notification.findUnique({ where: { id: notificationId } });
    if (!notification) return c.json({ error: 'Notifikasi tidak ditemukan' }, 404);
    if (notification.receiverId !== userId) return c.json({ error: 'Akses ditolak' }, 403);

    await prisma.notification.delete({ where: { id: notificationId } });
    return c.json({ ok: true, message: 'Notifikasi berhasil dihapus' });
  } catch (error) {
    console.error('[notifications] delete failed:', error?.message || error);
    return c.json({ error: 'Gagal menghapus notifikasi' }, 500);
  }
});

export default notificationsApp;
