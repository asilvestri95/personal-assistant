-- CreateEnum
CREATE TYPE "CardFeeType" AS ENUM ('FEE', 'DISCOUNT');
CREATE TYPE "BenefitFrequency" AS ENUM ('MONTHLY', 'QUARTERLY', 'SEMIANNUAL', 'ANNUAL');
CREATE TYPE "RewardType" AS ENUM ('CASH', 'POINTS');
CREATE TYPE "OfferStatus" AS ENUM ('ACTIVE', 'EARNED', 'EXPIRED');
CREATE TYPE "CardSharePermission" AS ENUM ('VIEW', 'EDIT');

-- CreateTable
CREATE TABLE "credit_cards" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "issuer" TEXT,
    "last4" TEXT,
    "pointsName" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "credit_cards_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "credit_card_shares" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "permission" "CardSharePermission" NOT NULL DEFAULT 'VIEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_card_shares_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "card_years" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "pointValueCents" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "card_years_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "card_fees" (
    "id" TEXT NOT NULL,
    "cardYearId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "type" "CardFeeType" NOT NULL DEFAULT 'FEE',
    "amountCents" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "card_fees_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "card_benefits" (
    "id" TEXT NOT NULL,
    "cardYearId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "frequency" "BenefitFrequency" NOT NULL DEFAULT 'MONTHLY',
    "amountCents" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "card_benefits_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "benefit_usages" (
    "id" TEXT NOT NULL,
    "benefitId" TEXT NOT NULL,
    "period" INTEGER NOT NULL,
    "amountCents" INTEGER NOT NULL,

    CONSTRAINT "benefit_usages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "card_earn_rates" (
    "id" TEXT NOT NULL,
    "cardYearId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "rewardType" "RewardType" NOT NULL DEFAULT 'POINTS',
    "spendCents" INTEGER NOT NULL DEFAULT 0,
    "earned" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "card_earn_rates_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "card_offers" (
    "id" TEXT NOT NULL,
    "cardYearId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "rewardType" "RewardType" NOT NULL DEFAULT 'CASH',
    "amount" INTEGER NOT NULL DEFAULT 0,
    "status" "OfferStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "card_offers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "credit_card_shares_cardId_userId_key" ON "credit_card_shares"("cardId", "userId");
CREATE UNIQUE INDEX "card_years_cardId_year_key" ON "card_years"("cardId", "year");
CREATE UNIQUE INDEX "benefit_usages_benefitId_period_key" ON "benefit_usages"("benefitId", "period");

-- AddForeignKey
ALTER TABLE "credit_cards" ADD CONSTRAINT "credit_cards_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "credit_card_shares" ADD CONSTRAINT "credit_card_shares_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "credit_cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "credit_card_shares" ADD CONSTRAINT "credit_card_shares_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_years" ADD CONSTRAINT "card_years_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "credit_cards"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_fees" ADD CONSTRAINT "card_fees_cardYearId_fkey" FOREIGN KEY ("cardYearId") REFERENCES "card_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_benefits" ADD CONSTRAINT "card_benefits_cardYearId_fkey" FOREIGN KEY ("cardYearId") REFERENCES "card_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "benefit_usages" ADD CONSTRAINT "benefit_usages_benefitId_fkey" FOREIGN KEY ("benefitId") REFERENCES "card_benefits"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_earn_rates" ADD CONSTRAINT "card_earn_rates_cardYearId_fkey" FOREIGN KEY ("cardYearId") REFERENCES "card_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "card_offers" ADD CONSTRAINT "card_offers_cardYearId_fkey" FOREIGN KEY ("cardYearId") REFERENCES "card_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;
