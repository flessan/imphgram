-- Account identities are hidden from the community map unless the owner opts in.
ALTER TABLE "User"
ADD COLUMN "showProvinceOnMap" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "User_province_showProvinceOnMap_idx"
ON "User"("province", "showProvinceOnMap");
