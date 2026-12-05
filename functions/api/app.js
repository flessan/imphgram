// functions/api/app.js
//
// Hono application factory.
//
// `createApiApp({ prisma })` lets tests (and future Node deployments) inject a
// Prisma client. Without an injected client the Cloudflare Pages handler builds
// a Neon-backed client per request, exactly as before.
import { Hono } from 'hono';
import { Pool } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from '@prisma/client';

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
import bookmarksRoutes, { bookmarkActionsApp } from './routes/bookmarks.js';
import blocksRoutes from './routes/blocks.js';
import embedsRoutes from './routes/embeds.js';
import adminRoutes from './routes/admin.js';
import moderationApp from './routes/moderation.js';
import draftsRoutes from './routes/drafts.js';
import promptsRoutes from './routes/prompts.js';
import mediaRoutes from './routes/media.js';

/**
 * Objects that must exist for the API to be considered "deployed". Keeping this
 * list small but representative lets /api/health/db catch pending migrations.
 */
const REQUIRED_SCHEMA_PROBES = [
  'SELECT "scheduleAt" FROM "Post" LIMIT 0',
  'SELECT "parentId" FROM "Comment" LIMIT 0',
  'SELECT 1 FROM "Draft" LIMIT 0',
  'SELECT 1 FROM "MediaAsset" LIMIT 0',
  'SELECT 1 FROM "CommentReaction" LIMIT 0',
  'SELECT "meta" FROM "Notification" LIMIT 0',
  'SELECT "neonAuthId" FROM "User" LIMIT 0',
];

export function createApiApp({ prisma: injectedPrisma = null } = {}) {
  const app = new Hono().basePath('/api');

  securityMiddleware(app);

  // Pages _headers only applies to static assets, not Functions responses.
  // API data may contain private user/feed state, so keep it out of browser/CDN caches.
  app.use('*', async (c, next) => {
    c.header('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
    c.header('CDN-Cache-Control', 'no-store');
    c.header('Cloudflare-CDN-Cache-Control', 'no-store');
    c.header('Pragma', 'no-cache');
    await next();
  });

  // Lightweight operational endpoint. It intentionally runs before auth, rate
  // limiting and database middleware so uptime checks can tell whether the Edge
  // worker itself is healthy even when the database is unavailable.
  app.get('/health', (c) => c.json({
    ok: true,
    service: 'anonimbuz-api',
    version: '3.0.0',
    timestamp: new Date().toISOString(),
    environment: c.env?.ENVIRONMENT || 'production',
  }));

  app.use('*', requireCloudflare);
  app.use('*', authOptional);
  app.use('*', rateLimiter({
    windowMs: 60 * 1000,
    maxRequests: 200,
    authMaxRequests: 800,
  }));

  // ---------------------------------------------------------------- database
  app.use('*', async (c, next) => {
    if (injectedPrisma) {
      c.set('prisma', injectedPrisma);
      return next();
    }

    const databaseUrl = c.env?.DATABASE_URL;
    if (!databaseUrl) {
      console.error('[DB] DATABASE_URL environment variable is not set');
      return c.json({
        error: 'DATABASE_URL belum dikonfigurasi.',
        fix: 'Tambahkan DATABASE_URL di Cloudflare Pages → Settings → Environment Variables',
      }, 500);
    }

    if (!databaseUrl.startsWith('postgres://') && !databaseUrl.startsWith('postgresql://')) {
      console.error('[DB] DATABASE_URL has invalid format (expected postgres://...)');
      return c.json({
        error: 'Format DATABASE_URL tidak valid.',
        fix: 'Pastikan URL dimulai dengan postgres:// atau postgresql://',
      }, 500);
    }

    let pool;
    try {
      pool = new Pool({ connectionString: databaseUrl });
      const adapter = new PrismaNeon(pool);
      const localPrisma = new PrismaClient({ adapter, log: ['error'] });
      c.set('prisma', localPrisma);

      await localPrisma.$queryRaw`SELECT 1`;
      await next();
    } catch (err) {
      const msg = err?.message || String(err);
      console.error('[DB] Connection failed:', msg);

      if (msg.includes('Authentication failed') || msg.includes('password')) {
        return c.json({
          error: 'Gagal autentikasi database.',
          detail: 'Password atau username di DATABASE_URL tidak valid.',
          hint: 'Reset password database di Neon Console → Project → Settings → Reset Password',
        }, 500);
      }

      if (msg.includes('ENOTFOUND') || msg.includes('connect ECONNREFUSED') || msg.includes('timeout')) {
        return c.json({
          error: 'Tidak dapat terhubung ke database.',
          detail: 'Host database tidak ditemukan atau tidak merespons.',
          hint: 'Pastikan project Neon masih aktif dan tidak dalam status Idle',
        }, 500);
      }

      return c.json({ error: 'Gagal terkoneksi ke database.', detail: msg.slice(0, 200) }, 500);
    } finally {
      if (pool) c.executionCtx?.waitUntil?.(pool.end());
    }
  });

  // Database-backed readiness endpoint for deployment checks. A TCP/WebSocket
  // connection alone is not enough: the app also needs the latest migration.
  app.get('/health/db', async (c) => {
    const prisma = c.get('prisma');
    try {
      for (const probe of REQUIRED_SCHEMA_PROBES) {
        await prisma.$queryRawUnsafe(probe);
      }
      return c.json({
        ok: true,
        database: 'connected',
        schema: 'current',
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('[DB] Schema is not ready:', error?.message || error);
      return c.json({
        ok: false,
        database: 'connected',
        schema: 'migration_required',
        error: 'Database migrations are pending',
      }, 503);
    }
  });

  // Resolve Managed Neon Auth identities to IMPHGRAM's existing User.id.
  // The public profile and all existing foreign keys continue to use User.id.
  app.use('*', async (c, next) => {
    const neonAuthId = c.get('neonAuthId');
    if (neonAuthId && !c.get('userId')) {
      try {
        const user = await c.get('prisma').user.findUnique({
          where: { neonAuthId },
          select: { id: true },
        });
        if (user?.id) c.set('userId', user.id);
      } catch (error) {
        console.error('[Auth] Failed to resolve Neon identity:', error?.message || error);
        return c.json({ error: 'Gagal memeriksa identitas akun.' }, 500);
      }
    }
    await next();
  });

  // ---------------------------------------------------------------- routes
  app.route('/auth', authRoutes);
  app.route('/posts', postRoutes);
  app.route('/users', userRoutes);
  app.route('/comments', commentRoutes);
  app.route('/tags', tagRoutes);
  app.route('/notifications', notificationRoutes);
  app.route('/feed', feedRoutes);
  // Bookmark endpoints historically live under `/api/posts/:id/bookmark` (the
  // path used by the v2 client and by deep links), so mount the router twice.
  app.route('/bookmarks', bookmarksRoutes);
  app.route('/posts', bookmarkActionsApp);
  app.route('/blocks', blocksRoutes);
  app.route('/embeds', embedsRoutes);
  app.route('/admin', adminRoutes);
  app.route('/moderation', moderationApp);
  app.route('/drafts', draftsRoutes);
  app.route('/prompts', promptsRoutes);
  app.route('/media', mediaRoutes);

  app.notFound((c) => c.json({ error: 'Endpoint tidak ditemukan' }, 404));

  app.onError((err, c) => {
    console.error('[GlobalError]', err?.message, err?.stack?.slice(0, 400));
    return c.json({
      error: 'Terjadi kesalahan internal server',
      detail: c.env?.ENVIRONMENT === 'development' ? err?.message : undefined,
    }, 500);
  });

  return app;
}

export default createApiApp;
