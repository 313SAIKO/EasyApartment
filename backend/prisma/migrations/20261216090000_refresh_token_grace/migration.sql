-- Nullable, so sessions issued before this migration keep working.
ALTER TABLE "User"
  ADD COLUMN "previousRefreshTokenHash" TEXT,
  ADD COLUMN "refreshTokenId" TEXT,
  ADD COLUMN "refreshFamilyId" TEXT,
  ADD COLUMN "refreshRotatedAt" TIMESTAMP(3);
