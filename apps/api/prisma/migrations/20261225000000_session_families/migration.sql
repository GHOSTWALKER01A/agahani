-- AlterTable
-- Every new column has a default or allows NULL: the previous release keeps inserting rows during a
-- deploy and after a rollback.
ALTER TABLE "sessions" ADD COLUMN     "familyId" TEXT NOT NULL DEFAULT (gen_random_uuid())::text,
ADD COLUMN     "rotationSalt" TEXT,
ADD COLUMN     "signedInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Existing rows: follow each chain of refreshes from its first row, so nobody is signed out and a
-- replayed old token still ends the right session.
WITH RECURSIVE chain AS (
    SELECT s."id", s."replacedById", s."id" AS "familyId", s."createdAt" AS "signedInAt"
    FROM "sessions" s
    WHERE NOT EXISTS (SELECT 1 FROM "sessions" p WHERE p."replacedById" = s."id")
    UNION ALL
    SELECT n."id", n."replacedById", c."familyId", c."signedInAt"
    FROM chain c
    JOIN "sessions" n ON n."id" = c."replacedById"
)
UPDATE "sessions" s
SET "familyId" = chain."familyId", "signedInAt" = chain."signedInAt"
FROM chain
WHERE chain."id" = s."id";

-- CreateIndex
CREATE INDEX "sessions_familyId_idx" ON "sessions"("familyId");
