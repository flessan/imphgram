// functions/api/middleware/timeOnPageCheck.js

const MIN_TIME_MS = 3000;  // Minimum 3 detik — manusia normal butuh lebih dari ini
const MAX_TIME_MS = 30 * 60 * 1000; // Maksimal 30 menit — lebih dari ini sesi sudah stale

export const timeOnPageCheck = async (c, next) => {
  try {
    // Clone request standard stream so it can be parsed again downstream by c.req.json()
    const clonedReq = c.req.raw.clone();
    const body = await clonedReq.json().catch(() => ({}));
    const elapsed = parseInt(body._ft, 10);
    const clientIp = c.req.header('CF-Connecting-IP') || c.req.header('X-Forwarded-For') || 'unknown';

    // Validasi nilai yang dikirim
    if (!elapsed || isNaN(elapsed)) {
      // Tidak ada timestamp = bot yang tidak tahu fitur ini
      console.warn('[TimeCheck] Missing _ft from IP:', clientIp);
      return c.json({ error: 'Akses ditolak.' }, 403);
    }

    if (elapsed < MIN_TIME_MS) {
      // Submit terlalu cepat
      console.warn('[TimeCheck] Too fast:', { ip: clientIp, elapsedMs: elapsed });
      // Jangan beri error nyata — pura-pura sukses agar bot tidak tahu terdeteksi
      return c.json({ message: 'Berhasil.' });
    }

    if (elapsed > MAX_TIME_MS) {
      // Form terlalu lama terbuka — minta user refresh
      return c.json({ error: 'Sesi form kedaluwarsa. Muat ulang halaman.' }, 400);
    }
  } catch (err) {
    console.error('[TimeCheck] Error validating time on page:', err);
  }

  await next();
};
