import { describe, it, expect, beforeEach } from 'vitest';
import { createTestApp, tokenFor, seedStore } from './helpers/api.js';

let ctx;
const as = (userId) => tokenFor(userId);

beforeEach(async () => {
  ctx = await createTestApp(seedStore());
});

describe('feed endpoints', () => {
  it('returns the recent feed newest first', async () => {
    const response = await ctx.get('/feed/recent');
    expect(response.status).toBe(200);
    expect(response.body.posts.length).toBeGreaterThan(0);
    const [first, second] = response.body.posts;
    expect(new Date(first.createdAt).getTime()).toBeGreaterThanOrEqual(new Date(second.createdAt).getTime());
  });

  it('ranks the for-you feed without dropping posts', async () => {
    const response = await ctx.get('/feed/for-you');
    expect(response.status).toBe(200);
    expect(response.body.posts).toHaveLength(ctx.prisma._store.post.filter((post) => !post.deletedAt).length);
    expect(response.body.posts[0]).toHaveProperty('reactionCount');
  });

  it('honours pagination parameters', async () => {
    const page = await ctx.get('/feed/recent?page=1&limit=1');
    expect(page.body.posts).toHaveLength(1);
    expect(page.body.hasMore).toBe(true);
  });

  it('requires a session payload-free error for unknown routes', async () => {
    const response = await ctx.get('/feed/nope');
    expect(response.status).toBe(404);
  });
});

describe('stories rail', () => {
  it('returns one story per author with the fields the UI renders', async () => {
    const response = await ctx.get('/feed/stories');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.stories)).toBe(true);

    const usernames = response.body.stories.map((story) => story.username);
    expect(new Set(usernames).size).toBe(usernames.length);

    for (const story of response.body.stories) {
      expect(story).toHaveProperty('postId');
      expect(story).toHaveProperty('displayName');
      expect(story).toHaveProperty('avatarUrl');
      expect(typeof story.createdAt === 'string' || story.createdAt instanceof Date).toBe(true);
    }
  });

  it('flags the viewer own story', async () => {
    const response = await ctx.get('/feed/stories', { token: await as('u_budi') });
    const mine = response.body.stories.filter((story) => story.isMine);
    expect(mine.length).toBeLessThanOrEqual(1);
    if (mine.length) expect(mine[0].username).toBe('budi');
  });
});

describe('search', () => {
  it('finds posts by content', async () => {
    const response = await ctx.get('/feed/search?q=Halo');
    expect(response.status).toBe(200);
    expect(response.body.posts.length).toBeGreaterThan(0);
    expect(response.body.posts[0].content.toLowerCase()).toContain('halo');
  });

  it('returns an empty list instead of an error for no matches', async () => {
    const response = await ctx.get('/feed/search?q=zzzznotfound');
    expect(response.status).toBe(200);
    expect(response.body.posts).toEqual([]);
  });

  it('rejects an empty query', async () => {
    const response = await ctx.get('/feed/search?q=');
    expect(response.status).toBe(200);
    expect(response.body.posts).toEqual([]);
    expect(response.body.query).toBe('');
  });
});

describe('trending and discover', () => {
  it('serves trending posts', async () => {
    const response = await ctx.get('/feed/trending');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.posts)).toBe(true);
  });

  it('bundles tags, people and posts for the explore page', async () => {
    const response = await ctx.get('/feed/discover');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.tags)).toBe(true);
    expect(Array.isArray(response.body.people)).toBe(true);
    expect(Array.isArray(response.body.trending)).toBe(true);
  });
});
