-- CreateEnum
CREATE TYPE "RewardCurrency" AS ENUM ('CASH', 'POINTS', 'MILES');

-- Replace the free-text rewards currency with a fixed choice
ALTER TABLE "credit_cards" ADD COLUMN "rewardCurrency" "RewardCurrency" NOT NULL DEFAULT 'POINTS';
UPDATE "credit_cards" SET "rewardCurrency" = 'CASH' WHERE "pointsName" IS NULL OR "pointsName" = '';
ALTER TABLE "credit_cards" DROP COLUMN "pointsName";
