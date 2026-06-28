// functions/api/middleware/deviceFingerprintCheck.js
import { isDeviceBlocked, recordDevice } from '../services/deviceFingerprintService.js';

export const deviceFingerprintCheck = async (c, next) => {
  const prisma = c.get('prisma');
  const clientIp = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';

  let deviceId;
  try {
    const clonedReq = c.req.raw.clone();
    const body = await clonedReq.json().catch(() => ({}));
    deviceId = body._did;
  } catch (err) {
    console.error('[Fingerprint] Error parsing body:', err);
  }

  if (!deviceId) {
    // Tidak ada fingerprint — lewati tapi catat (bisa jadi bot yang block JS)
    console.warn('[Fingerprint] Missing _did from IP:', clientIp);
    return await next();
  }

  // Cek apakah device ini sudah diblacklist
  const blocked = await isDeviceBlocked(prisma, deviceId);

  if (blocked) {
    console.warn('[Fingerprint] Blocked device:', { deviceId, ip: clientIp });
    return c.json({ error: 'Akses ditolak.' }, 403);
  }

  // Catat aktivitas device untuk audit trail
  const userId = c.get('userId') || null;
  await recordDevice(prisma, deviceId, userId, clientIp);

  c.set('deviceId', deviceId);
  await next();
};
