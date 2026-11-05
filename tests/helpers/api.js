// tests/helpers/api.js
//
// Boots the real Hono application with an injected in-memory Prisma double and
// mints JWTs the same way the auth route does, so route tests exercise the real
// middleware (auth, validation, serialization, notifications).
import { sign } from 'hono/jwt';
import { createApiApp } from '../../functions/api/app.js';
import { createPrismaMock } from './prismaMock.js';

export const JWT_SECRET = 'test-secret-for-anonimbuz-suite';

export function makeEnv(overrides = {}) {
  return {
    JWT_SECRET,
    ENVIRONMENT: 'test',
    TELEGRAPH_CLOUD_BASE_URL: 'https://telestorage.pages.dev',
    TELEGRAPH_CLOUD_PROJECT_ID: 'abcdefgh1234',
    TELEGRAPH_CLOUD_BUCKET: 'media',
    TELEGRAPH_CLOUD_API_KEY: 'test-key',
    ...overrides,
  };
}

export async function tokenFor(userId) {
  return sign({ sub: userId, exp: Math.floor(Date.now() / 1000) + 3600 }, JWT_SECRET);
}

export function seedStore() {
  const now = new Date();
  const users = [
    { id: 'u_ana', username: 'ana', displayName: 'Ana', passwordHash: TEST_PASSWORD_HASH, role: 'user', avatarUrl: '', bio: 'Penulis', createdAt: new Date(now - 5000) },
    { id: 'u_budi', username: 'budi', displayName: 'Budi', passwordHash: TEST_PASSWORD_HASH, role: 'user', avatarUrl: '', bio: '', createdAt: new Date(now - 4000) },
    { id: 'u_mod', username: 'moderator', displayName: 'Mod', passwordHash: TEST_PASSWORD_HASH, role: 'mod', avatarUrl: '', bio: '', createdAt: new Date(now - 3000) },
    { id: 'u_dev', username: 'developer', displayName: 'Dev', passwordHash: TEST_PASSWORD_HASH, role: 'dev', avatarUrl: '', bio: '', createdAt: new Date(now - 2000) },
  ];

  return {
    user: users,
    post: [
      {
        id: 'p_hello',
        authorId: 'u_ana',
        content: 'Halo dunia! Ini postingan pertama.',
        status: 'ACTIVE',
        isAnonymous: false,
        anonymousName: '',
        viewCount: 3,
        createdAt: new Date(now - 1000),
      },
      {
        id: 'p_anon',
        authorId: 'u_budi',
        content: 'Rahasia...',
        status: 'ACTIVE',
        isAnonymous: true,
        anonymousName: 'Siluet Malam',
        viewCount: 0,
        createdAt: new Date(now - 900),
      },
      {
        id: 'p_media',
        authorId: 'u_budi',
        content: 'Lihat gambar ini ![pantai](https://telestorage.pages.dev/p/abcdefgh1234/media/abc.png)',
        status: 'ACTIVE',
        isAnonymous: false,
        viewCount: 0,
        createdAt: new Date(now - 800),
      },
    ],
    tag: [{ id: 't_fun', name: 'Fun', slug: 'fun', category: 'general', usageCount: 2 }],
    comment: [
      {
        id: 'c_one',
        postId: 'p_hello',
        authorId: 'u_budi',
        content: 'Komentar pertama',
        createdAt: new Date(now - 700),
      },
    ],
  };
}

// pbkdf2 hash of "password123" so specs can exercise the login flow end-to-end.
export const TEST_PASSWORD = 'password123';
export const TEST_PASSWORD_HASH = 'pbkdf2_sha256$100000$2f6d797521bd3f06739ec56e635ef39dc28fd4e395bf28fab1a4afc40d53ec8e$26989daeacecda52128c42335c3f5d7c55d7154dba2518146e71f0fc94c730ea';

export async function createTestApp(seed = seedStore()) {
  const prisma = createPrismaMock(seed);
  const app = createApiApp({ prisma });
  const env = makeEnv();

  const request = async (method, path, { token, body, headers = {}, rawBody, env: envOverrides } = {}) => {
    // Cloudflare Pages always forwards these headers; supplying them keeps the
    // requireCloudflare guard satisfied in tests.
    const finalHeaders = { 'cf-ray': 'test-ray', 'cf-visitor': '{"scheme":"https"}', ...headers };
    if (token) finalHeaders.Authorization = `Bearer ${token}`;
    let payload;
    if (rawBody !== undefined) {
      payload = rawBody;
    } else if (body !== undefined) {
      payload = JSON.stringify(body);
      finalHeaders['Content-Type'] = 'application/json';
    }

    const response = await app.request(
      `https://anonimbuz.test/api${path}`,
      { method, headers: finalHeaders, body: payload },
      { ...env, ...(envOverrides || {}) },
    );

    const text = await response.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: response.status, body: json, text, headers: response.headers };
  };

  return {
    app,
    prisma,
    env,
    store: prisma._store,
    get: (path, options) => request('GET', path, options),
    post: (path, options) => request('POST', path, options),
    patch: (path, options) => request('PATCH', path, options),
    del: (path, options) => request('DELETE', path, options),
  };
}

export default { createTestApp, seedStore, tokenFor, makeEnv, JWT_SECRET };
