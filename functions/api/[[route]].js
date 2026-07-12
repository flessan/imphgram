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

// ✅ 1. BUAT APP INSTANCE DULU
const app = new Hono().basePath('/api');

// ✅ 2. TERAPKAN MIDDLEWARE (URUTAN PENTING!)
securityMiddleware(app);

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

// ✅ 3. DATABASE CONNECTION MIDDLEWARE
app.use('*', async (c, next) => {
  const databaseUrl = c.env.DATABASE_URL;
  if (!databaseUrl) {
    return c.json({ error: "DATABASE_URL belum terdaftar di Cloudflare!" }, 500);
  }

  const pool = new Pool({ connectionString: databaseUrl });
  const adapter = new PrismaNeon(pool);
  const localPrisma = new PrismaClient({ adapter });
  c.set('prisma', localPrisma);

  try {
    await next();
  } finally {
    c.executionCtx.waitUntil(pool.end());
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