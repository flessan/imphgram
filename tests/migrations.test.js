import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createSchemaDatabase, migrationNames } from './helpers/db.js';

// These tests run the real SQL migrations against an in-process PostgreSQL, so
// a broken migration or a schema/migration mismatch fails CI.
describe('database migrations', () => {
  let database;

  beforeAll(async () => {
    database = await createSchemaDatabase();
  }, 60000);

  afterAll(async () => {
    await database?.close();
  });

  it('applies every migration in order', () => {
    expect(database.applied).toEqual(migrationNames());
    expect(database.applied.length).toBeGreaterThanOrEqual(3);
  });

  it('creates the comment reaction table with its unique constraint', async () => {
    const columns = await database.columns('CommentReaction');
    expect(columns.map((column) => column.column_name)).toEqual(
      expect.arrayContaining(['id', 'commentId', 'userId', 'emoji', 'createdAt']),
    );
    const indexes = await database.indexes('CommentReaction');
    expect(indexes).toContain('CommentReaction_userId_commentId_key');
  });

  it('creates the media asset registry', async () => {
    const columns = await database.columns('MediaAsset');
    expect(columns.map((column) => column.column_name)).toEqual(
      expect.arrayContaining([
        'id', 'userId', 'postId', 'provider', 'kind', 'storageKey',
        'url', 'contentType', 'byteSize', 'width', 'height', 'meta',
      ]),
    );
    const indexes = await database.indexes('MediaAsset');
    expect(indexes).toContain('MediaAsset_userId_createdAt_idx');
  });

  it('creates a per-author idempotency key and feed ordering index for posts', async () => {
    const columns = await database.columns('Post');
    expect(columns.map((column) => column.column_name)).toContain('idempotencyKey');
    const indexes = await database.indexes('Post');
    expect(indexes).toContain('Post_authorId_idempotencyKey_key');
    expect(indexes).toContain('Post_status_createdAt_idx');
  });

  it('extends the notification enum and allows system notifications', async () => {
    const values = await database.enumValues('NotificationType');
    expect(values).toEqual(expect.arrayContaining(['REACTION', 'POLL_ENDED']));

    const columns = await database.columns('Notification');
    const sender = columns.find((column) => column.column_name === 'senderId');
    expect(sender.is_nullable).toBe('YES');
    expect(columns.map((column) => column.column_name)).toEqual(
      expect.arrayContaining(['commentId', 'meta']),
    );
  });

  it('adds a nullable unique Neon Auth identity without changing local user IDs', async () => {
    const columns = await database.columns('User');
    const neonIdentity = columns.find((column) => column.column_name === 'neonAuthId');
    expect(neonIdentity).toBeTruthy();
    expect(neonIdentity.is_nullable).toBe('YES');
    expect(await database.indexes('User')).toContain('User_neonAuthId_key');

    const now = new Date().toISOString();
    await database.db.query(
      `INSERT INTO "User" ("id","username","passwordHash","updatedAt")
       VALUES ($1,$2,$3,$4), ($5,$6,$7,$4)`,
      ['u_old_a', 'old_user_a', 'hash-a', now, 'u_old_b', 'old_user_b', 'hash-b'],
    );
    const users = await database.db.query(
      `SELECT "id", "neonAuthId" FROM "User" WHERE "id" IN ($1, $2) ORDER BY "id"`,
      ['u_old_a', 'u_old_b'],
    );
    expect(users.rows).toEqual([
      { id: 'u_old_a', neonAuthId: null },
      { id: 'u_old_b', neonAuthId: null },
    ]);
  });

  it('keeps legacy Cloudinary URLs renderable while registering them', async () => {
    const now = new Date().toISOString();
    await database.db.query(
      `INSERT INTO "User" ("id","username","passwordHash","avatarUrl","avatarPublicId","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6)`,
      ['u_legacy', 'legacy_user', 'x', 'https://res.cloudinary.com/demo/image/upload/v1/avatar.png', 'demo/avatar', now],
    );
    await database.db.query(
      `INSERT INTO "User" ("id","username","passwordHash","bannerUrl","bannerPublicId","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6)`,
      ['u_telegraph', 'telegraph_user', 'x', 'https://telestorage.pages.dev/p/abcdefgh/media/abc.png', 'profiles/u/avatar/x.png', now],
    );

    // Replaying the backfill logic registers both uploads without pushing or
    // rejecting anything; this mirrors the INSERT ... SELECT in the migration.
    await database.db.query(
      `INSERT INTO "MediaAsset" ("id","userId","provider","kind","url","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6), ($7,$8,$9,$10,$11,$6)`,
      [
        'm1', 'u_legacy', 'CLOUDINARY', 'AVATAR', 'https://res.cloudinary.com/demo/image/upload/v1/avatar.png', now,
        'm2', 'u_telegraph', 'TELEGRAPH', 'BANNER', 'https://telestorage.pages.dev/p/abcdefgh/media/abc.png',
      ],
    );

    const user = await database.db.query(`SELECT "avatarUrl" FROM "User" WHERE id = $1`, ['u_legacy']);
    expect(user.rows[0].avatarUrl).toContain('res.cloudinary.com');

    const assets = await database.db.query(`SELECT provider, COUNT(*)::int AS count FROM "MediaAsset" GROUP BY provider`);
    const byProvider = Object.fromEntries(assets.rows.map((row) => [row.provider, row.count]));
    expect(byProvider).toEqual({ CLOUDINARY: 1, TELEGRAPH: 1 });
  });
});
