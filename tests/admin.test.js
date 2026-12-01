import { describe, it, expect, beforeEach } from 'vitest';
import { createTestApp, tokenFor, seedStore } from './helpers/api.js';

let ctx;
const as = (userId) => tokenFor(userId);

beforeEach(async () => {
  ctx = await createTestApp(seedStore());
});

describe('bookmark routes', () => {
  it('serves the same action under /posts and /bookmarks', async () => {
    const token = await as('u_budi');
    const added = await ctx.post('/posts/p_hello/bookmark', { token });
    expect(added.status).toBe(200);
    expect(added.body.bookmarked).toBe(true);

    const duplicate = await ctx.post('/bookmarks/posts/p_hello/bookmark', { token });
    expect(duplicate.body.alreadyBookmarked).toBe(true);

    const removed = await ctx.del('/bookmarks/posts/p_hello/bookmark', { token });
    expect(removed.body.bookmarked).toBe(false);
    expect(ctx.prisma._store.bookmark).toHaveLength(0);
  });

  it('rejects bookmarks for posts that do not exist', async () => {
    const response = await ctx.post('/posts/ghost/bookmark', { token: await as('u_budi') });
    expect(response.status).toBe(404);
  });
});

describe('comment moderation', () => {
  it('requires a moderator role', async () => {
    const response = await ctx.del('/comments/c_one/moderate', {
      token: await as('u_budi'),
      body: { reason: 'spam' },
    });
    expect(response.status).toBe(403);
  });

  it('requires a reason', async () => {
    const response = await ctx.del('/comments/c_one/moderate', {
      token: await as('u_mod'),
      body: {},
    });
    expect(response.status).toBe(400);
  });

  it('soft deletes the comment and returns a receipt', async () => {
    const response = await ctx.del('/comments/c_one/moderate', {
      token: await as('u_mod'),
      body: { reason: 'Ujaran kebencian' },
    });
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.reason).toBe('Ujaran kebencian');

    const stored = ctx.prisma._store.comment.find((comment) => comment.id === 'c_one');
    expect(stored.deletedAt).toBeInstanceOf(Date);
  });

  it('404s for unknown comments', async () => {
    const response = await ctx.del('/comments/ghost/moderate', {
      token: await as('u_mod'),
      body: { reason: 'x' },
    });
    expect(response.status).toBe(404);
  });
});

describe('developer panel endpoints', () => {
  it('lists moderators for developers only', async () => {
    const denied = await ctx.get('/users/moderators', { token: await as('u_ana') });
    expect(denied.status).toBe(403);

    const allowed = await ctx.get('/users/moderators', { token: await as('u_dev') });
    expect(allowed.status).toBe(200);
    expect(allowed.body.moderators.map((user) => user.username).sort()).toEqual(['developer', 'moderator']);
  });

  it('returns moderation logs shaped for the admin table', async () => {
    const response = await ctx.get('/users/moderation-logs', { token: await as('u_dev') });
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.logs)).toBe(true);
  });

  it('promotes and demotes members by username', async () => {
    const promote = await ctx.patch('/users/ana/role', {
      token: await as('u_dev'),
      body: { role: 'mod' },
    });
    expect(promote.status).toBe(200);
    expect(promote.body.user.role).toBe('mod');

    const demote = await ctx.patch(`/users/${promote.body.user.id}/role`, {
      token: await as('u_dev'),
      body: { role: 'user' },
    });
    expect(demote.body.user.role).toBe('user');
  });

  it('validates role changes', async () => {
    const invalid = await ctx.patch('/users/ana/role', {
      token: await as('u_dev'),
      body: { role: 'superuser' },
    });
    expect(invalid.status).toBe(400);

    const missing = await ctx.patch('/users/nobody/role', {
      token: await as('u_dev'),
      body: { role: 'mod' },
    });
    expect(missing.status).toBe(404);
  });
});

describe('blocks', () => {
  it('blocks, lists and unblocks by username', async () => {
    const token = await as('u_ana');

    const created = await ctx.post('/blocks/users/budi/block', { token });
    expect(created.status).toBe(200);
    expect(created.body.blocked).toBe(true);

    const repeat = await ctx.post('/blocks/users/budi/block', { token });
    expect(repeat.body.alreadyBlocked).toBe(true);
    expect(ctx.prisma._store.block).toHaveLength(1);

    const list = await ctx.get('/blocks', { token });
    expect(list.body.blockedUsers).toHaveLength(1);
    expect(list.body.blockedUsers[0].username).toBe('budi');

    const removed = await ctx.del('/blocks/users/budi/block', { token });
    expect(removed.body.blocked).toBe(false);
    expect((await ctx.get('/blocks', { token })).body.blockedUsers).toHaveLength(0);
  });

  it('rejects blocking yourself', async () => {
    const response = await ctx.post('/blocks/users/ana/block', { token: await as('u_ana') });
    expect(response.status).toBe(400);
  });

  it('404s for unknown members', async () => {
    const response = await ctx.post('/blocks/users/ghost/block', { token: await as('u_ana') });
    expect(response.status).toBe(404);
  });

  it('requires authentication', async () => {
    const response = await ctx.get('/blocks');
    expect(response.status).toBe(401);
  });
});

describe('media capabilities', () => {
  it('advertises the accepted formats and limits', async () => {
    const response = await ctx.get('/media/capabilities');
    expect(response.status).toBe(200);
    expect(response.body.maxBytes).toBeGreaterThan(0);
    expect(response.body.acceptedTypes).toContain('image/gif');
    expect(response.body.animatedGif).toBe(true);
    expect(response.body.acceptAnyFile).toBe(true);
    expect(response.body.maxBytesByKind.file).toBe(25 * 1024 * 1024);
    expect(response.body).not.toHaveProperty('maxFilesPerPost');
  });

  it('scopes the legacy Cloudinary migration to the signed-in member', async () => {
    const response = await ctx.post('/media/migrate', { token: await as('u_ana'), body: { dryRun: true } });
    expect(response.status).toBe(200);
    expect(response.body.dryRun).toBe(true);
    expect(Array.isArray(response.body.plan)).toBe(true);
    expect(response.body.registryAssets).toBe(0);
  });
});
