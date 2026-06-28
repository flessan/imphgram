// functions/api/middleware/ipBanCheck.js

export async function ipBanCheck(c, next) {
    try {
        const prisma = c.get('prisma');

        // ✅ Skip kalau prisma belum ada
        if (!prisma) {
            return await next();
        }

        const clientIp = c.req.header('CF-Connecting-IP') ||
            c.req.header('X-Forwarded-For') ||
            'unknown';

        // ✅ Cek apakah table BannedIp ada
        try {
            const bannedIp = await prisma.bannedIp.findUnique({
                where: { ip: clientIp }
            });

            if (bannedIp) {
                return c.json({
                    error: 'IP address Anda telah di-ban',
                    reason: bannedIp.reason,
                    bannedAt: bannedIp.bannedAt
                }, 403);
            }
        } catch (dbError) {
            // ✅ Silent fail kalau table belum ada
            console.warn('BannedIp table not found, skipping IP check');
        }

        await next();
    } catch (error) {
        // ✅ Catch semua error biar tidak crash
        console.error('ipBanCheck error:', error);
        await next();
    }
}