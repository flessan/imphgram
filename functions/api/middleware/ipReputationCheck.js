// functions/api/middleware/ipReputationCheck.js
import { checkIpReputation } from '../services/ipReputationService.js';

export const ipReputationCheck = async (c, next) => {
  const ip = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';
  const reputation = await checkIpReputation(ip);

  if (reputation.isSuspicious) {
    console.warn('[IPReputation] Blocked:', {
      ip,
      reason: reputation.reason,
      isp: reputation.isp,
      time: new Date().toISOString(),
    });

    return c.json({ error: 'Akses ditolak.' }, 403);
  }

  c.set('ipInfo', reputation);
  await next();
};
