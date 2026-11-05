// functions/api/[[route]].js
import { Hono } from 'hono';
import { handle } from 'hono/cloudflare-pages';
import { Pool } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '@prisma/client';

// Import middleware dan routes
import { authOptional } from './middleware/auth.js';
import { securityMiddleware } from './middleware/security.js';
import { rateLimiter } from './middleware/rateLimiter.js';
import { requireCloudflare } from './middleware/requireCloudflare.js';
import authRoutes from './routes/auth.js';
import postRoutes from './routes/posts.js';
import userRoutes from './routes/users.js';
import commentRoutes from './routes/comments.js';
import tagRoutes from './routes/tags.js';
import feedRoutes from './routes/feed.js';
import notificationRoutes from './routes/notifications.js';
import bookmarksRoutes from './routes/bookmarks.js';
import blocksRoutes from './routes/blocks.js';
import embedsRoutes from './routes/embeds.js';
import adminRoutes from './routes/admin.js';
import moderationApp from './routes/moderation.js';
import draftsRoutes from './routes/drafts.js';
import promptsRoutes from './routes/prompts.js';
import mediaRoutes from './routes/media.js';

// ✅ 1. BUAT APP INSTANCE DULU
const app = new Hono().basePath('/api');

// ✅ 2. TERAPKAN MIDDLEWARE (URUTAN PENTING!)
securityMiddleware(app);

// Lightweight operational endpoint. It intentionally runs before auth, rate
// limiting, and database middleware so uptime checks can tell whether the Edge
// worker itself is healthy even when the database is unavailable.
app.get('/health', (c) => c.json({
  ok: true,
  service: 'anonimbuz-api',
  timestamp: new Date().toISOString(),
  environment: c.env?.ENVIRONMENT || 'production'
}));

// ✅ Comment out ipBanCheck DULU untuk test
// import { ipBanCheck } from './middleware/ipBanCheck.js';
// app.use('*', ipBanCheck);

app.use('*', requireCloudflare);

app.use('*', authOptional);

app.use('*', rateLimiter({ 
  windowMs: 60 * 1000, 
  maxRequests: 150,       // generous untuk anonymous user
  authMaxRequests: 600    // 4x untuk authenticated user
}));

// ❌ HAPUS: rate limiter terpisah untuk /auth/* terlalu agresif
//    global rate limiter (150/min) sudah cukup + Turnstile sudah menangkal bot
// app.use('/auth/*', rateLimiter({ windowMs: 15 * 60 * 1000, maxRequests: 15 }));

// ✅ 3. DATABASE CONNECTION MIDDLEWARE (Neon serverless)
app.use('*', async (c, next) => {
  const databaseUrl = c.env.DATABASE_URL;

  // Cek DATABASE_URL
  if (!databaseUrl) {
    console.error('[DB] DATABASE_URL environment variable is not set');
    return c.json({
      error: 'DATABASE_URL belum dikonfigurasi.',
      fix: 'Tambahkan DATABASE_URL di Cloudflare Pages → Settings → Environment Variables'
    }, 500);
  }

  // Validasi format URL
  if (!databaseUrl.startsWith('postgres://') && !databaseUrl.startsWith('postgresql://')) {
    console.error('[DB] DATABASE_URL has invalid format (expected postgres://...)');
    return c.json({
      error: 'Format DATABASE_URL tidak valid.',
      fix: 'Pastikan URL dimulai dengan postgres:// atau postgresql://'
    }, 500);
  }

  let pool;
  try {
    // Gunakan Neon serverless driver (WebSocket-based, lebih stabil untuk serverless)
    pool = new Pool({ connectionString: databaseUrl });
    const adapter = new PrismaNeon(pool);
    const localPrisma = new PrismaClient({ adapter, log: ['error'] });
    c.set('prisma', localPrisma);

    // Quick connection test agar error ketahuan lebih awal
    await localPrisma.$queryRaw`SELECT 1`;

    await next();
  } catch (err) {
    const msg = err?.message || String(err);
    console.error('[DB] Connection failed:', msg);

    if (msg.includes('Authentication failed') || msg.includes('password')) {
      return c.json({
        error: 'Gagal autentikasi database.',
        detail: 'Password atau username di DATABASE_URL tidak valid. Cek kembali connection string dari Neon dashboard.',
        hint: 'Reset password database di Neon Console → Project → Settings → Reset Password'
      }, 500);
    }

    if (msg.includes('ENOTFOUND') || msg.includes('connect ECONNREFUSED') || msg.includes('timeout')) {
      return c.json({
        error: 'Tidak dapat terhubung ke database.',
        detail: 'Host database tidak ditemukan atau tidak merespons. Cek DATABASE_URL.',
        hint: 'Pastikan project Neon masih aktif dan tidak dalam status Idle'
      }, 500);
    }

    return c.json({
      error: 'Gagal terkoneksi ke database.',
      detail: msg.slice(0, 200)
    }, 500);
  } finally {
    if (pool) c.executionCtx.waitUntil(pool.end());
  }
});

// Database-backed readiness endpoint for deployment checks. A TCP/WebSocket
// connection alone is not enough: the app also needs the latest migration.
app.get('/health/db', async (c) => {
  const prisma = c.get('prisma');

  try {
    // These are the first objects used by the current API that were absent from
    // the original production migration. Keep this check small and read-only.
    await prisma.$queryRaw`SELECT "scheduleAt" FROM "Post" LIMIT 0`;
    await prisma.$queryRaw`SELECT 1 FROM "Draft" LIMIT 0`;

    return c.json({
      ok: true,
      database: 'connected',
      schema: 'current',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('[DB] Schema is not ready:', error?.message || error);
    return c.json({
      ok: false,
      database: 'connected',
      schema: 'migration_required',
      error: 'Database migrations are pending'
    }, 503);
  }
});

// ✅ 4. MOUNT SEMUA ROUTES (path tanpa /api karena sudah ada basePath)
app.route('/auth', authRoutes);
app.route('/posts', postRoutes);
app.route('/users', userRoutes);
app.route('/comments', commentRoutes);
app.route('/tags', tagRoutes);
app.route('/notifications', notificationRoutes);
app.route('/feed', feedRoutes);
app.route('/bookmarks', bookmarksRoutes);
app.route('/blocks', blocksRoutes);
app.route('/embeds', embedsRoutes);
app.route('/admin', adminRoutes);
app.route('/moderation', moderationApp);
app.route('/drafts', draftsRoutes);
app.route('/prompts', promptsRoutes);
app.route('/media', mediaRoutes);

// ✅ 5. GLOBAL ERROR HANDLER — tangkap semua uncaught exception
app.onError((err, c) => {
  console.error('[GlobalError]', err.message, err.stack?.slice(0, 300));
  return c.json({
    error: 'Terjadi kesalahan internal server',
    detail: c.env?.ENVIRONMENT === 'development' ? err.message : undefined
  }, 500);
});

// ✅ 6. EXPORT HANDLER
export const onRequest = handle(app);