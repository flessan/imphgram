// Local-only preview/E2E server: real Hono API + in-memory Prisma double + Vite.
// Never used in production; no database migrations or external storage writes.
import http from 'node:http';
import { createServer as createViteServer } from 'vite';
import { createTestApp, seedStore } from '../tests/helpers/api.js';

const port = Number(process.env.PORT || 4173);
const seed = seedStore();
const now = Date.now();
seed.reaction = [
  { id: 'r1', postId: 'p_hello', userId: 'u_budi', emoji: 'like', createdAt: new Date(now - 600) },
  { id: 'r2', postId: 'p_hello', userId: 'u_mod', emoji: 'love', createdAt: new Date(now - 500) },
];
seed.bookmark = [{ id: 'b1', postId: 'p_media', userId: 'u_ana', createdAt: new Date(now - 400) }];
seed.follow = [
  { id: 'f1', followerId: 'u_budi', followingId: 'u_ana', createdAt: new Date(now - 700) },
  { id: 'f2', followerId: 'u_mod', followingId: 'u_ana', createdAt: new Date(now - 650) },
];
seed.notification = [
  { id: 'n1', userId: 'u_ana', type: 'reaction', actorId: 'u_budi', postId: 'p_hello', read: false, createdAt: new Date(now - 300) },
  { id: 'n2', userId: 'u_ana', type: 'comment', actorId: 'u_budi', postId: 'p_hello', read: true, createdAt: new Date(now - 86400000) },
];
seed.draft = [{ id: 'd1', userId: 'u_ana', content: 'Draft yang menunggu ide berikutnya.', title: 'Ide berikutnya', tags: [], embedUrl: '', mood: 'default', wordCount: 5, createdAt: new Date(now - 200), updatedAt: new Date(now - 200) }];
seed.tag.push({ id: 't_write', name: 'Menulis', slug: 'menulis', category: 'general', usageCount: 4 });
const harness = await createTestApp(seed);

const vite = await createViteServer({
  root: 'web',
  configFile: 'web/vite.config.js',
  server: { middlewareMode: true, hmr: false, allowedHosts: true },
  appType: 'spa',
  logLevel: 'warn',
});

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    if (url.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
      const headers = {
        'cf-ray': 'e2e-ray',
        'cf-visitor': '{"scheme":"https"}',
        'content-type': req.headers['content-type'] || 'application/json',
      };
      if (req.headers.authorization) headers.authorization = req.headers.authorization;
      const response = await harness.app.request(`https://anonimbuz.test${url.pathname}${url.search}`, { method: req.method, headers, body }, harness.env);
      res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    vite.middlewares(req, res, () => { res.writeHead(404); res.end('Not found'); });
  } catch (error) {
    console.error(error);
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'E2E fixture failure' }));
  }
});
server.listen(port, '0.0.0.0', () => console.log(`Anonimbuz E2E preview on http://0.0.0.0:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, async () => { await vite.close(); server.close(() => process.exit(0)); });
