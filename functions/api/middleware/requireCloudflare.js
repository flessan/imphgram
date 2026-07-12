// functions/api/middleware/requireCloudflare.js

export const requireCloudflare = async (c, next) => {
  const host = c.req.header('Host') || '';

  // Lewati pengecekan di localhost atau Cloudflare Pages preview (*.pages.dev)
  if (
    host.includes('localhost') ||
    host.includes('127.0.0.1') ||
    host.includes('::1') ||
    host.includes('3000') ||
    host.includes('pages.dev')
  ) {
    return await next();
  }

  const cfRay = c.req.header('cf-ray');
  const cfVisitor = c.req.header('cf-visitor');

  if (!cfRay || !cfVisitor) {
    console.warn('[RequireCloudflare] Blocked direct access without Cloudflare headers from host:', host);
    return c.json({ error: 'Akses ditolak.' }, 403);
  }

  await next();
};
