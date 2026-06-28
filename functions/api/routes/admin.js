// functions/api/routes/admin.js
import { Hono } from 'hono';
import { authRequired } from '../middleware/auth.js';
import { blockDevice } from '../services/deviceFingerprintService.js';

const adminApp = new Hono();

// Helper untuk memeriksa apakah user memiliki role 'dev' atau 'mod'
const devOrModRequired = async (c, next) => {
  const prisma = c.get('prisma');
  const userId = c.get('userId');

  const currentUser = await prisma.user.findUnique({ where: { id: userId } });
  if (!currentUser || (currentUser.role !== 'mod' && currentUser.role !== 'dev')) {
    return c.json({ error: 'Akses ditolak. Anda tidak memiliki wewenang.' }, 403);
  }

  c.set('currentUser', currentUser);
  await next();
};

// POST /admin/devices/:deviceId/block - Blokir device secara manual
adminApp.post('/devices/:deviceId/block', authRequired, devOrModRequired, async (c) => {
  const prisma = c.get('prisma');
  const deviceId = c.req.param('deviceId');
  const body = await c.req.json().catch(() => ({}));
  const { reason } = body;

  if (!deviceId) {
    return c.json({ error: 'Device ID tidak valid' }, 400);
  }

  try {
    await blockDevice(prisma, deviceId, reason || 'Manual block by moderator/developer');
    return c.json({ success: true, message: 'Device berhasil diblokir.' });
  } catch (error) {
    console.error('[AdminAPI] Failed to block device:', error);
    return c.json({ error: 'Gagal memblokir device.' }, 500);
  }
});

export default adminApp;
