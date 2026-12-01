-- Community map and generic file attachments.
-- Both changes are additive; existing users and media remain valid.

ALTER TABLE "User" ADD COLUMN "province" VARCHAR(80);

ALTER TYPE "MediaKind" ADD VALUE IF NOT EXISTS 'FILE';

CREATE INDEX "User_province_idx" ON "User"("province");
