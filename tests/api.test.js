import { describe, it, expect, beforeEach } from 'vitest';
import { createTestApp, tokenFor, makeEnv, seedStore, TEST_PASSWORD } from './helpers/api.js';
import { notificationToJSON } from '../functions/api/lib/notificationSerializer.js';

let ctx;

beforeEach(async () => {
  const seed = seedStore();
  seed.post[0].tagIds = ['t_fun'];
  seed.post[1].tagIds = ['t_fun'];
  ctx = await createTestApp(seed);
});

const as = async (userId) => tokenFor(userId);

describe('health', () => {
  it('reports worker health without touching the database', async () => {
    const response = await ctx.get('/health');
    expect(response.status).toBe(200);
    expect(response.body.ok).toBe(true);
    expect(response.body.service).toBe('anonimbuz-api');
  });

  it('reports the schema as current', async () => {
    const response = await ctx.get('/health/db');
    expect(response.status).toBe(200);
    expect(response.body.schema).toBe('current');
  });

  it('returns a JSON 404 for unknown endpoints', async () => {
    const response = await ctx.get('/does-not-exist');
    expect(response.status).toBe(404);
    expect(response.body.error).toMatch(/tidak ditemukan/i);
  });
});

describe('post payloads', () => {
  it('serializes reactions, media and counts in one payload', async () => {
    const response = await ctx.get('/posts/p_media');
    expect(response.status).toBe(200);

    const { post } = response.body;
    expect(post.id).toBe('p_media');
    expect(post.hasMedia).toBe(true);
    expect(post.media[0].url).toContain('/p/abcdefgh1234/media/');
    expect(post.media[0].kind).toBe('IMAGE');
    expect(Array.isArray(post.reactions)).toBe(true);
    expect(post.reactionCount).toBe(0);
    expect(post.author.username).toBe('budi');
  });

  it('hides anonymous identity in public payloads', async () => {
    const response = await ctx.get('/posts/p_anon');
    expect(response.status).toBe(200);
    expect(response.body.post.author.username).toBe('anonim');
    expect(response.body.post.author.displayName).toBe('Siluet Malam');
    expect(response.body.post.author.avatarUrl).toBe('');
    expect(response.body.post.role).toBeNull();
  });

  it('returns 404 for missing posts', async () => {
    const response = await ctx.get('/posts/nope');
    expect(response.status).toBe(404);
  });

  it('returns the original post when a publication request is retried', async () => {
    const token = await as('u_ana');
    const headers = { 'Idempotency-Key': 'imphgram-request-00001' };
    const initialCount = ctx.prisma._store.post.length;

    const first = await ctx.post('/posts', {
      token,
      headers,
      body: { content: 'Posting once', turnstileToken: 'test-token' },
    });
    const retry = await ctx.post('/posts', {
      token,
      headers,
      body: { content: 'Posting once', turnstileToken: 'test-token' },
    });

    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.body.duplicate).toBe(true);
    expect(retry.body.post.id).toBe(first.body.post.id);
    expect(ctx.prisma._store.post).toHaveLength(initialCount + 1);
  });
});

describe('reposts', () => {
  it('toggles repost state and exposes shared posts on the member profile', async () => {
    const token = await as('u_budi');

    const created = await ctx.post('/posts/p_hello/repost', { token });
    expect(created.status).toBe(200);
    expect(created.body.reposted).toBe(true);
    expect(created.body.repostCount).toBe(1);

    const post = await ctx.get('/posts/p_hello', { token });
    expect(post.body.post.isReposted).toBe(true);
    expect(post.body.post.repostCount).toBe(1);

    const profile = await ctx.get('/posts/user/budi/reposts', { token });
    expect(profile.status).toBe(200);
    expect(profile.body.posts).toHaveLength(1);
    expect(profile.body.posts[0].id).toBe('p_hello');
    expect(profile.body.posts[0].repostedBy.username).toBe('budi');

    const removed = await ctx.post('/posts/p_hello/repost', { token });
    expect(removed.status).toBe(200);
    expect(removed.body.reposted).toBe(false);
    expect(removed.body.repostCount).toBe(0);
  });
});

describe('anonymous privacy', () => {
  it('does not expose anonymous authors in the stories rail', async () => {
    for (const post of ctx.prisma._store.post.filter((item) => item.authorId === 'u_budi')) {
      post.isAnonymous = true;
    }

    const response = await ctx.get('/feed/stories');
    expect(response.status).toBe(200);
    expect(response.body.stories.some((story) => story.username === 'budi')).toBe(false);
  });

  it('does not send mention notifications from anonymous posts', async () => {
    const response = await ctx.post('/posts', {
      token: await as('u_budi'),
      body: {
        content: 'Jangan ungkap identitasku @ana',
        isAnonymous: true,
        turnstileToken: 'test-token',
      },
    });

    expect(response.status).toBe(201);
    expect(ctx.prisma._store.notification.filter((item) => item.type === 'MENTION')).toHaveLength(0);
  });

  it('redacts senders from older notifications that point to anonymous posts', () => {
    const payload = notificationToJSON({
      id: 'n_anon',
      type: 'MENTION',
      isRead: false,
      createdAt: new Date(),
      sender: { id: 'u_budi', username: 'budi', displayName: 'Budi', avatarUrl: 'https://example.test/avatar.png' },
      post: { id: 'p_anon', isAnonymous: true, content: 'Rahasia...' },
      comment: null,
      meta: null,
    });

    expect(payload.sender).toBeNull();
    expect(payload.senderUsername).toBeNull();
    expect(payload.senderAvatar).toBeNull();
    expect(payload.isBroadcast).toBe(true);
  });
});

describe('post reactions', () => {
  it('requires authentication', async () => {
    const response = await ctx.post('/posts/p_hello/react', { body: { emoji: 'love' } });
    expect(response.status).toBe(401);
  });

  it('rejects reactions outside the catalog', async () => {
    const response = await ctx.post('/posts/p_hello/react', {
      token: await as('u_budi'),
      body: { emoji: 'not-a-reaction' },
    });
    expect(response.status).toBe(400);
  });

  it('creates, switches and removes a reaction', async () => {
    const token = await as('u_budi');

    const created = await ctx.post('/posts/p_hello/react', { token, body: { emoji: 'love' } });
    expect(created.status).toBe(200);
    expect(created.body.post.userReaction).toBe('love');
    expect(created.body.post.reactions.find((reaction) => reaction.emoji === 'love').count).toBe(1);
    expect(created.body.post.reactions[0].reactors[0].username).toBe('budi');

    // Switching reactions keeps a single row per member.
    const switched = await ctx.post('/posts/p_hello/react', { token, body: { emoji: '🔥' } });
    expect(switched.body.userReaction).toBe('fire');
    expect(switched.body.post.reactionCount).toBe(1);

    // Reacting with the same emoji toggles it off.
    const removed = await ctx.post('/posts/p_hello/react', { token, body: { emoji: 'fire' } });
    expect(removed.body.post.userReaction).toBeNull();
    expect(removed.body.post.reactionCount).toBe(0);
  });

  it('notifies the post author without notifying the reactor', async () => {
    await ctx.post('/posts/p_hello/react', { token: await as('u_budi'), body: { emoji: 'haha' } });

    const inbox = ctx.prisma._store.notification.filter((notification) => notification.type === 'REACTION');
    expect(inbox).toHaveLength(1);
    expect(inbox[0].receiverId).toBe('u_ana');
    expect(inbox[0].senderId).toBe('u_budi');
    expect(inbox[0].meta).toBe('reaction:post:Haha');

    await ctx.post('/posts/p_hello/react', { token: await as('u_ana'), body: { emoji: 'like' } });
    expect(ctx.prisma._store.notification.filter((n) => n.senderId === 'u_ana')).toHaveLength(0);
  });

  it('lists who reacted, optionally filtered by emoji', async () => {
    await ctx.post('/posts/p_hello/react', { token: await as('u_budi'), body: { emoji: 'love' } });
    await ctx.post('/posts/p_hello/react', { token: await as('u_mod'), body: { emoji: 'fire' } });

    const all = await ctx.get('/posts/p_hello/reactions');
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(2);

    const filtered = await ctx.get('/posts/p_hello/reactions?emoji=fire');
    expect(filtered.body.reactors).toHaveLength(1);
    expect(filtered.body.reactors[0].user.username).toBe('moderator');
  });
});

describe('comments and replies', () => {
  it('lists threaded comments with reaction summaries', async () => {
    const response = await ctx.get('/comments/post/p_hello');
    expect(response.status).toBe(200);
    expect(response.body.comments).toHaveLength(1);
    expect(response.body.comments[0].author.username).toBe('budi');
    expect(response.body.comments[0].reactions).toEqual([]);
  });

  it('creates a reply that notifies the parent author', async () => {
    const response = await ctx.post('/comments/post/p_hello', {
      token: await as('u_mod'),
      body: { content: 'Balasan saya', parentId: 'c_one' },
    });
    expect(response.status).toBe(201);
    expect(response.body.comment.parentId).toBe('c_one');

    const notifications = ctx.prisma._store.notification;
    expect(notifications.some((n) => n.type === 'COMMENT' && n.receiverId === 'u_budi')).toBe(true);
  });

  it('rejects comments containing images hosted outside the storage origin', async () => {
    const response = await ctx.post('/comments/post/p_hello', {
      token: await as('u_budi'),
      body: { content: 'Lihat ![x](https://evil.example.com/a.png)' },
    });
    expect(response.status).toBe(400);
  });

  it('reacts to a comment and notifies its author', async () => {
    const created = await ctx.post('/comments/post/p_hello', {
      token: await as('u_ana'),
      body: { content: 'Komentar baru' },
    });
    const commentId = created.body.comment.id;

    const reacted = await ctx.post(`/comments/${commentId}/react`, {
      token: await as('u_mod'),
      body: { emoji: 'care' },
    });
    expect(reacted.status).toBe(200);
    expect(reacted.body.userReaction).toBe('care');
    expect(reacted.body.reactions[0].count).toBe(1);

    const notification = ctx.prisma._store.notification.find((n) => n.type === 'REACTION' && n.commentId === commentId);
    expect(notification.receiverId).toBe('u_ana');
  });

  it('enforces ownership on edit and delete while allowing moderators', async () => {
    const forbidden = await ctx.patch('/comments/c_one', {
      token: await as('u_ana'),
      body: { content: 'Hijack' },
    });
    expect(forbidden.status).toBe(403);

    const edited = await ctx.patch('/comments/c_one', {
      token: await as('u_budi'),
      body: { content: 'Diedit' },
    });
    expect(edited.status).toBe(200);
    expect(edited.body.comment.content).toBe('Diedit');

    const moderated = await ctx.del('/comments/c_one', { token: await as('u_mod') });
    expect(moderated.status).toBe(200);
    expect(ctx.prisma._store.comment[0].deletedAt).toBeTruthy();
  });
});

describe('notifications', () => {
  it('keeps unread state until explicitly marked read', async () => {
    await ctx.post('/posts/p_hello/react', { token: await as('u_budi'), body: { emoji: 'love' } });

    const token = await as('u_ana');
    const list = await ctx.get('/notifications', { token });
    expect(list.status).toBe(200);
    expect(list.body.notifications).toHaveLength(1);
    expect(list.body.notifications[0].message).toContain('menyukai');
    expect(list.body.notifications[0].emoji).toBe('love');
    expect(list.body.notifications[0].deepLink).toBe('/p/p_hello');
    expect(list.body.unreadCount).toBe(1);
    expect(list.body.notifications[0].isRead).toBe(false);

    const count = await ctx.get('/notifications/unread-count', { token });
    expect(count.body.unreadCount).toBe(1);

    await ctx.patch('/notifications/read-all', { token });
    const after = await ctx.get('/notifications/unread-count', { token });
    expect(after.body.unreadCount).toBe(0);
  });

  it('registers follower notifications for new posts', async () => {
    await ctx.post('/users/ana/follow', { token: await as('u_budi') });
    const follow = ctx.prisma._store.notification.find((n) => n.type === 'FOLLOW');
    expect(follow.receiverId).toBe('u_ana');
    // Following twice unfollows; the notification stays but no duplicate is made.
    await ctx.post('/users/ana/follow', { token: await as('u_budi') });
    expect(ctx.prisma._store.follow).toHaveLength(0);
  });

  it('scopes notifications to the owner', async () => {
    await ctx.post('/posts/p_hello/react', { token: await as('u_budi'), body: { emoji: 'love' } });
    const id = ctx.prisma._store.notification[0].id;

    const other = await ctx.patch(`/notifications/${id}/read`, { token: await as('u_mod') });
    expect(other.status).toBe(403);

    const removed = await ctx.del(`/notifications/${id}`, { token: await as('u_ana') });
    expect(removed.status).toBe(200);
  });

  it('renders comment anchors for comment notifications', async () => {
    const created = await ctx.post('/comments/post/p_hello', {
      token: await as('u_budi'),
      body: { content: 'Halo Ana' },
    });
    const token = await as('u_ana');
    const list = await ctx.get('/notifications', { token });
    expect(list.body.notifications[0].deepLink).toBe(`/p/p_hello#comment-${created.body.comment.id}`);
  });
});

describe('bookmarks', () => {
  it('adds, lists and removes bookmarks idempotently', async () => {
    const token = await as('u_mod');

    const first = await ctx.post('/posts/p_hello/bookmark', { token });
    expect(first.status).toBe(200);
    const second = await ctx.post('/posts/p_hello/bookmark', { token });
    expect(second.body.alreadyBookmarked).toBe(true);
    expect(ctx.prisma._store.bookmark).toHaveLength(1);

    const list = await ctx.get('/bookmarks', { token });
    expect(list.body.posts).toHaveLength(1);
    expect(list.body.posts[0].isBookmarked).toBe(true);

    const removed = await ctx.del('/posts/p_hello/bookmark', { token });
    expect(removed.body.bookmarked).toBe(false);
    expect((await ctx.get('/bookmarks', { token })).body.posts).toHaveLength(0);
  });
});

describe('polls', () => {
  it('accepts one vote per member and allows changing it', async () => {
    const created = await ctx.post('/posts', {
      token: await as('u_ana'),
      body: {
        content: 'Polling: kopi atau teh?',
        turnstileToken: 'test-token',
        poll: { question: 'Minuman?', options: ['Kopi', 'Teh'], durationDays: 3 },
      },
    });
    expect(created.status).toBe(201);
    const postId = created.body.post.id;
    const options = created.body.post.poll.options;
    expect(options).toHaveLength(2);

    const vote = await ctx.post(`/posts/${postId}/poll/vote`, {
      token: await as('u_budi'),
      body: { optionId: options[0].id },
    });
    expect(vote.status).toBe(200);
    expect(vote.body.poll.hasVoted).toBe(true);
    expect(vote.body.poll.totalVotes).toBe(1);

    const switched = await ctx.post(`/posts/${postId}/poll/vote`, {
      token: await as('u_budi'),
      body: { optionId: options[1].id },
    });
    expect(switched.body.poll.totalVotes).toBe(1);
    expect(switched.body.poll.userVoteOptionId).toBe(options[1].id);
  });

  it('rejects votes on unknown options', async () => {
    const created = await ctx.post('/posts', {
      token: await as('u_ana'),
      body: {
        content: 'Polling',
        turnstileToken: 'test-token',
        poll: { options: ['A', 'B'], durationDays: 1 },
      },
    });
    const response = await ctx.post(`/posts/${created.body.post.id}/poll/vote`, {
      token: await as('u_budi'),
      body: { optionId: 'missing' },
    });
    expect(response.status).toBe(400);
  });
});

describe('media validation', () => {
  it('rejects inline media outside the configured storage origin', async () => {
    const response = await ctx.post('/posts', {
      token: await as('u_ana'),
      body: {
        content: 'Foto ![x](https://res.cloudinary.com/demo/image/upload/a.png)',
        turnstileToken: 'test-token',
      },
    });
    expect(response.status).toBe(400);
    expect(response.body.error).toMatch(/Telegraph Cloud/i);
  });

  it('allows Telegraph Cloud images and records media metadata', async () => {
    const response = await ctx.post('/posts', {
      token: await as('u_ana'),
      body: {
        content: 'Foto ![pantai](https://telestorage.pages.dev/p/abcdefgh1234/media/new.png)',
        turnstileToken: 'test-token',
      },
    });
    expect(response.status).toBe(201);
    expect(response.body.post.hasMedia).toBe(true);
    expect(ctx.prisma._store.mediaAsset.length).toBeGreaterThanOrEqual(1);
  });

  it('publishes image-only discussions from owned media attachments without Markdown content', async () => {
    ctx.prisma._store.mediaAsset.push({
      id: 'asset_chat_image',
      userId: 'u_ana',
      postId: null,
      provider: 'TELEGRAPH',
      kind: 'POST',
      url: 'https://telestorage.pages.dev/p/abcdefgh1234/media/chat-image.png',
      contentType: 'image/png',
      width: 1200,
      height: 800,
      byteSize: 24576,
      meta: { alt: 'Foto pantai' },
    });

    const response = await ctx.post('/posts', {
      token: await as('u_ana'),
      body: {
        content: '',
        mediaAssetIds: ['asset_chat_image'],
        turnstileToken: 'test-token',
      },
    });

    expect(response.status).toBe(201);
    expect(response.body.post.content).toBe('');
    expect(response.body.post.media).toHaveLength(1);
    expect(response.body.post.media[0].url).toContain('chat-image.png');
    expect(response.body.post.media[0].alt).toBe('Foto pantai');
    expect(ctx.prisma._store.mediaAsset.find((asset) => asset.id === 'asset_chat_image').postId)
      .toBe(response.body.post.id);
  });

  it('does not let a member attach another member media asset', async () => {
    ctx.prisma._store.mediaAsset.push({
      id: 'asset_private_image',
      userId: 'u_budi',
      postId: null,
      provider: 'TELEGRAPH',
      kind: 'POST',
      url: 'https://telestorage.pages.dev/p/abcdefgh1234/media/private.png',
      meta: { alt: 'Private attachment' },
    });

    const response = await ctx.post('/posts', {
      token: await as('u_ana'),
      body: {
        content: 'Image attachment',
        mediaAssetIds: ['asset_private_image'],
        turnstileToken: 'test-token',
      },
    });

    expect(response.status).toBe(400);
    expect(ctx.prisma._store.post).toHaveLength(3);
    expect(ctx.prisma._store.mediaAsset.find((asset) => asset.id === 'asset_private_image').postId).toBeNull();
  });

  it('accepts generic file attachments such as BIN in a discussion', async () => {
    ctx.prisma._store.mediaAsset.push({
      id: 'asset_chat_bin',
      userId: 'u_ana',
      postId: null,
      provider: 'TELEGRAPH',
      kind: 'FILE',
      url: 'https://telestorage.pages.dev/p/abcdefgh1234/media/tool.bin',
      contentType: 'application/octet-stream',
      byteSize: 4096,
      meta: { name: 'tool.bin', extension: 'bin' },
    });

    const response = await ctx.post('/posts', {
      token: await as('u_ana'),
      body: { content: '', mediaAssetIds: ['asset_chat_bin'], turnstileToken: 'test-token' },
    });

    expect(response.status).toBe(201);
    expect(response.body.post.media).toHaveLength(1);
    expect(response.body.post.media[0]).toMatchObject({
      kind: 'FILE',
      name: 'tool.bin',
      contentType: 'application/octet-stream',
      size: 4096,
    });
    expect(ctx.prisma._store.mediaAsset.find((asset) => asset.id === 'asset_chat_bin').postId)
      .toBe(response.body.post.id);
  });

  it('indexes a provider-owned generic file Markdown link when publishing a draft', async () => {
    const response = await ctx.post('/posts', {
      token: await as('u_ana'),
      body: {
        content: 'File saya [tool.bin](https://telestorage.pages.dev/p/abcdefgh1234/posts/u_ana/media/tool.bin)',
        turnstileToken: 'test-token',
      },
    });

    expect(response.status).toBe(201);
    expect(response.body.post.media.some((asset) => asset.kind === 'FILE' && asset.name === 'tool.bin')).toBe(true);
  });

  it('returns aggregate-only province statistics until an account explicitly opts in', async () => {
    ctx.prisma._store.user.find((user) => user.id === 'u_ana').province = 'Kalimantan Selatan';
    ctx.prisma._store.user.find((user) => user.id === 'u_budi').province = 'Kalimantan Selatan';
    ctx.prisma._store.user.find((user) => user.id === 'u_mod').province = 'Jawa Barat';
    const response = await ctx.get('/users/community-stats');

    expect(response.status).toBe(200);
    expect(response.body.memberCount).toBe(4);
    expect(response.body.provinceCounts).toEqual({
      'Kalimantan Selatan': 2,
      'Jawa Barat': 1,
    });
    expect(response.body).not.toHaveProperty('visibleMembers');
    expect(response.body).not.toHaveProperty('members');
    expect(response.body).not.toHaveProperty('usernames');
  });

  it('only returns member identities for a province after explicit opt-in', async () => {
    const ana = ctx.prisma._store.user.find((user) => user.id === 'u_ana');
    const budi = ctx.prisma._store.user.find((user) => user.id === 'u_budi');
    ana.province = 'Kalimantan Selatan';
    ana.showProvinceOnMap = true;
    budi.province = 'Kalimantan Selatan';
    budi.showProvinceOnMap = false;

    const response = await ctx.get('/users/community-stats?province=Kalimantan%20Selatan');
    expect(response.status).toBe(200);
    expect(response.body.visibleMemberCount).toBe(1);
    expect(response.body.visibleMembers).toEqual([
      { username: 'ana', displayName: 'Ana', avatarUrl: '' },
    ]);
    expect(response.body.visibleMembersHasMore).toBe(false);
  });

  it('saves the map visibility choice on the authenticated profile', async () => {
    const response = await ctx.patch('/users/me', {
      token: await as('u_ana'),
      body: { province: 'Kalimantan Selatan', showProvinceOnMap: true },
    });
    expect(response.status).toBe(200);
    expect(response.body.user.showProvinceOnMap).toBe(true);
  });

  it('paginates opted-in province accounts in stable groups of 30', async () => {
    for (let index = 0; index < 31; index += 1) {
      ctx.prisma._store.user.push({
        id: `u_map_${index}`,
        username: `mapuser${String(index).padStart(2, '0')}`,
        displayName: `Map User ${index}`,
        province: 'Kalimantan Selatan',
        showProvinceOnMap: true,
        isBanned: false,
        avatarUrl: '',
      });
    }

    const firstPage = await ctx.get('/users/community-stats?province=Kalimantan%20Selatan&page=1');
    const secondPage = await ctx.get('/users/community-stats?province=Kalimantan%20Selatan&page=2');

    expect(firstPage.body.visibleMemberCount).toBe(31);
    expect(firstPage.body.visibleMembers).toHaveLength(30);
    expect(firstPage.body.visibleMembersPage).toBe(1);
    expect(firstPage.body.visibleMembersHasMore).toBe(true);
    expect(secondPage.body.visibleMembers).toHaveLength(1);
    expect(secondPage.body.visibleMembersPage).toBe(2);
    expect(secondPage.body.visibleMembersHasMore).toBe(false);
  });

  it('exposes upload capabilities to the client', async () => {
    const response = await ctx.get('/media/capabilities');
    expect(response.status).toBe(200);
    expect(response.body.configured).toBe(true);
    expect(response.body.acceptedTypes).toContain('image/gif');
    expect(response.body.animatedGif).toBe(true);
    expect(response.body.maxBytesByKind.avatar).toBeLessThan(response.body.maxBytesByKind.media);
  });
});

describe('privacy and blocks', () => {
  it('includes legacy Cloudinary media from posts and comments in migration preview', async () => {
    ctx.prisma._store.post.find((item) => item.id === 'p_hello').content =
      'Post image ![old](https://res.cloudinary.com/demo/image/upload/post-old.jpg)';
    const comment = ctx.prisma._store.comment.find((item) => item.id === 'c_one');
    comment.authorId = 'u_ana';
    comment.content = 'Comment image ![old](https://res.cloudinary.com/demo/image/upload/comment-old.jpg)';

    const response = await ctx.post('/media/migrate', {
      token: await as('u_ana'),
      body: { dryRun: true },
    });

    expect(response.status).toBe(200);
    expect(response.body.inlinePostAssets).toBe(1);
    expect(response.body.inlineCommentAssets).toBe(1);
    expect(response.body.plan.some((item) => item.type === 'inline-post')).toBe(true);
    expect(response.body.plan.some((item) => item.type === 'inline-comment')).toBe(true);
  });

  it('stops follows and reactions across a block', async () => {
    await ctx.post('/blocks/users/budi/block', { token: await as('u_ana') });

    const follow = await ctx.post('/users/budi/follow', { token: await as('u_ana') });
    expect(follow.status).toBe(403);

    const react = await ctx.post('/posts/p_media/react', {
      token: await as('u_ana'),
      body: { emoji: 'like' },
    });
    expect(react.status).toBe(403);
  });

  it('filters blocked authors out of feeds', async () => {
    await ctx.post('/blocks/users/budi/block', { token: await as('u_ana') });
    const feed = await ctx.get('/feed/recent', { token: await as('u_ana') });
    expect(feed.status).toBe(200);
    expect(feed.body.posts.every((post) => post.author.username !== 'budi')).toBe(true);
  });

  it('reports block state on profiles', async () => {
    await ctx.post('/blocks/users/budi/block', { token: await as('u_ana') });
    const profile = await ctx.get('/users/budi', { token: await as('u_ana') });
    expect(profile.body.user.isBlocked).toBe(true);
    expect(profile.body.user.blockedByMe).toBe(true);
  });
});

describe('feeds', () => {
  it('returns recent posts with a stable shape', async () => {
    const response = await ctx.get('/feed/recent?limit=2');
    expect(response.status).toBe(200);
    expect(response.body.posts).toHaveLength(2);
    expect(response.body.hasMore).toBe(true);
  });

  it('ranks the for-you feed without dropping posts', async () => {
    const response = await ctx.get('/feed/for-you');
    expect(response.status).toBe(200);
    expect(response.body.posts).toHaveLength(3);
    expect(response.body.ranked).toBe(true);
  });

  it('searches posts by content', async () => {
    const response = await ctx.get('/feed/search?q=Halo');
    expect(response.status).toBe(200);
    expect(response.body.posts).toHaveLength(1);
    expect(response.body.posts[0].id).toBe('p_hello');
  });

  it('aggregates discover data in one request', async () => {
    const response = await ctx.get('/feed/discover');
    expect(response.status).toBe(200);
    expect(response.body.people.length).toBeGreaterThan(0);
    expect(response.body.tags.length).toBeGreaterThan(0);
    expect(Array.isArray(response.body.trending)).toBe(true);
  });

  it('returns both posts of a tag page with counts', async () => {
    const response = await ctx.get('/tags/fun');
    expect(response.status).toBe(200);
    expect(response.body.totalCount).toBe(2);
    expect(response.body.posts).toHaveLength(2);
  });
});

describe('moderation', () => {
  it('prevents members from moderating posts', async () => {
    const response = await ctx.del('/posts/p_hello/moderate', {
      token: await as('u_budi'),
      body: { reason: 'spam' },
    });
    expect(response.status).toBe(403);
  });

  it('lets moderators remove posts with a reason', async () => {
    const missingReason = await ctx.del('/posts/p_hello/moderate', {
      token: await as('u_mod'),
      body: {},
    });
    expect(missingReason.status).toBe(400);

    const response = await ctx.del('/posts/p_hello/moderate', {
      token: await as('u_mod'),
      body: { reason: 'Melanggar aturan' },
    });
    expect(response.status).toBe(200);
    expect(ctx.prisma._store.post[0].status).toBe('REMOVED_BY_MOD');
    expect(ctx.prisma._store.post[0].removedReason).toBe('Melanggar aturan');
  });

  it('only lets the author pin a post', async () => {
    const denied = await ctx.post('/posts/p_hello/pin', { token: await as('u_budi') });
    expect(denied.status).toBe(403);

    const allowed = await ctx.post('/posts/p_hello/pin', { token: await as('u_ana') });
    expect(allowed.status).toBe(200);
    expect(allowed.body.isPinned).toBe(true);
  });
});

describe('media capabilities without configuration', () => {
  it('degrades gracefully when Telegraph is not configured', async () => {
    const response = await ctx.get('/media/capabilities', { env: makeEnv({ TELEGRAPH_CLOUD_API_KEY: '' }) });
    expect(response.body.configured).toBe(false);
  });
});

describe('follow graph', () => {
  it('keeps follower/following counts and lists pointing at the right people', async () => {
    await ctx.post('/users/ana/follow', { token: await as('u_budi') });
    await ctx.post('/users/ana/follow', { token: await as('u_mod') });
    await ctx.post('/users/moderator/follow', { token: await as('u_budi') });

    const ana = await ctx.get('/users/ana', { token: await as('u_budi') });
    expect(ana.status).toBe(200);
    expect(ana.body.user.followersCount).toBe(2);
    expect(ana.body.user.followingCount).toBe(0);
    expect(ana.body.user.isFollowing).toBe(true);

    const budi = await ctx.get('/users/budi');
    expect(budi.body.user.followersCount).toBe(0);
    expect(budi.body.user.followingCount).toBe(2);

    const followers = await ctx.get('/users/ana/followers', { token: await as('u_budi') });
    expect(followers.body.totalCount).toBe(2);
    expect(followers.body.followers.map((u) => u.username).sort()).toEqual(['budi', 'moderator']);
    expect(followers.body.followers.find((u) => u.username === 'moderator').isFollowing).toBe(true);

    const following = await ctx.get('/users/ana/following');
    expect(following.body.totalCount).toBe(0);
    expect(following.body.following).toEqual([]);

    const budiFollowing = await ctx.get('/users/budi/following');
    expect(budiFollowing.body.totalCount).toBe(2);
    expect(budiFollowing.body.following.map((u) => u.username).sort()).toEqual(['ana', 'moderator']);
  });
});


describe('Neon Auth migration compatibility', () => {
  it('keeps legacy password login available', async () => {
    const response = await ctx.post('/auth/login', {
      body: { username: 'ana', password: TEST_PASSWORD },
    });
    expect(response.status).toBe(200);
    expect(response.body.token).toBeTruthy();
    expect(response.body.user.username).toBe('ana');
  });

  it('does not permit Neon profile operations without a verified Neon session', async () => {
    const session = await ctx.get('/auth/neon/session');
    const complete = await ctx.post('/auth/neon/complete', {
      body: { username: 'new_member' },
    });
    const link = await ctx.post('/auth/neon/link', { body: {} });

    expect(session.status).toBe(401);
    expect(complete.status).toBe(401);
    expect(link.status).toBe(401);
  });
});
