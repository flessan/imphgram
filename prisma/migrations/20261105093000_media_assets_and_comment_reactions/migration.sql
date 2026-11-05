-- Extend the social layer:
--   * reactions on comments and replies (CommentReaction)
--   * richer notification payloads (nullable sender, comment target, meta)
--   * Telegraph Cloud media metadata + legacy Cloudinary migration registry
-- Everything here is additive and safe to run on a populated production
-- database: no column is dropped, no existing row is rewritten.

-- CreateEnum
CREATE TYPE "MediaProvider" AS ENUM ('TELEGRAPH', 'CLOUDINARY', 'EXTERNAL');

-- CreateEnum
CREATE TYPE "MediaKind" AS ENUM ('AVATAR', 'BANNER', 'POST', 'COMMENT', 'GIF');

-- AlterEnum
-- New notification kinds: reaction on a post/comment and poll results.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'REACTION';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'POLL_ENDED';

-- CommentReaction
CREATE TABLE "CommentReaction" (
    "id" TEXT NOT NULL,
    "commentId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" VARCHAR(32) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommentReaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CommentReaction_userId_commentId_key" ON "CommentReaction"("userId", "commentId");
CREATE INDEX "CommentReaction_commentId_idx" ON "CommentReaction"("commentId");
CREATE INDEX "CommentReaction_userId_idx" ON "CommentReaction"("userId");

ALTER TABLE "CommentReaction" ADD CONSTRAINT "CommentReaction_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CommentReaction" ADD CONSTRAINT "CommentReaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- MediaAsset
CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "postId" TEXT,
    "provider" "MediaProvider" NOT NULL DEFAULT 'TELEGRAPH',
    "kind" "MediaKind" NOT NULL DEFAULT 'POST',
    "storageKey" VARCHAR(512),
    "url" TEXT NOT NULL,
    "contentType" VARCHAR(80),
    "byteSize" INTEGER,
    "width" INTEGER,
    "height" INTEGER,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MediaAsset_userId_createdAt_idx" ON "MediaAsset"("userId", "createdAt" DESC);
CREATE INDEX "MediaAsset_postId_idx" ON "MediaAsset"("postId");
CREATE INDEX "MediaAsset_provider_idx" ON "MediaAsset"("provider");
CREATE INDEX "MediaAsset_url_idx" ON "MediaAsset"("url");

ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Notification: nullable sender (system notifications), optional comment
-- target and a small metadata snapshot (e.g. the reaction emoji).
ALTER TABLE "Notification" ALTER COLUMN "senderId" DROP NOT NULL;
ALTER TABLE "Notification" ADD COLUMN "commentId" TEXT;
ALTER TABLE "Notification" ADD COLUMN "meta" VARCHAR(120);

CREATE INDEX "Notification_commentId_idx" ON "Notification"("commentId");
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_commentId_fkey" FOREIGN KEY ("commentId") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill the media registry from data that already exists. Existing
-- Cloudinary URLs are registered as CLOUDINARY so they can be migrated later;
-- Telegraph URLs are registered as TELEGRAPH. Nothing is downloaded or moved,
-- so old content keeps rendering exactly as before.
INSERT INTO "MediaAsset" ("id", "userId", "provider", "kind", "storageKey", "url", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, u."id",
       CASE WHEN u."avatarUrl" LIKE '%/p/%' AND u."avatarUrl" NOT LIKE '%res.cloudinary.com%'
            THEN 'TELEGRAPH'::"MediaProvider" ELSE 'CLOUDINARY'::"MediaProvider" END,
       'AVATAR'::"MediaKind",
       NULLIF(u."avatarPublicId", ''),
       u."avatarUrl", u."createdAt", CURRENT_TIMESTAMP
FROM "User" u
WHERE u."avatarUrl" IS NOT NULL AND u."avatarUrl" <> ''
  AND NOT EXISTS (SELECT 1 FROM "MediaAsset" m WHERE m."url" = u."avatarUrl");

INSERT INTO "MediaAsset" ("id", "userId", "provider", "kind", "storageKey", "url", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, u."id",
       CASE WHEN u."bannerUrl" LIKE '%/p/%' AND u."bannerUrl" NOT LIKE '%res.cloudinary.com%'
            THEN 'TELEGRAPH'::"MediaProvider" ELSE 'CLOUDINARY'::"MediaProvider" END,
       'BANNER'::"MediaKind",
       NULLIF(u."bannerPublicId", ''),
       u."bannerUrl", u."createdAt", CURRENT_TIMESTAMP
FROM "User" u
WHERE u."bannerUrl" IS NOT NULL AND u."bannerUrl" <> ''
  AND NOT EXISTS (SELECT 1 FROM "MediaAsset" m WHERE m."url" = u."bannerUrl");
