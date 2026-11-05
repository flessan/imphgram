// functions/api/[[route]].js
//
// Cloudflare Pages Functions entry point. The Hono app itself is created by
// `createApiApp()` in ./app.js so the same routes can be exercised by tests
// with an injected Prisma client.
import { handle } from 'hono/cloudflare-pages';
import { createApiApp } from './app.js';

export const app = createApiApp();

export const onRequest = handle(app);
