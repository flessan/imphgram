-- Make post retries idempotent and keep the main feed index selective.
ALTER TABLE "Post" ADD COLUMN "idempotencyKey" VARCHAR(64);

CREATE UNIQUE INDEX "Post_authorId_idempotencyKey_key"
  ON "Post"("authorId", "idempotencyKey");

CREATE INDEX "Post_status_createdAt_idx"
  ON "Post"("status", "createdAt" DESC);
