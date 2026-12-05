ALTER TABLE "User"
ADD COLUMN "neonAuthId" TEXT;

CREATE UNIQUE INDEX "User_neonAuthId_key"
ON "User"("neonAuthId");
