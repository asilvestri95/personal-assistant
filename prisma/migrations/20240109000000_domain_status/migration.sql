-- CreateEnum
CREATE TYPE "DomainStatus" AS ENUM ('NOT_USED', 'IN_USE', 'SOLD', 'REMOVED');

-- Replace the inUse flag with a status
ALTER TABLE "domains" ADD COLUMN "status" "DomainStatus" NOT NULL DEFAULT 'NOT_USED';
ALTER TABLE "domains" ADD COLUMN "closedDate" TIMESTAMP(3);
UPDATE "domains" SET "status" = 'IN_USE' WHERE "inUse" = true;
ALTER TABLE "domains" DROP COLUMN "inUse";
