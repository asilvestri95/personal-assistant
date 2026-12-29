-- Benefits the owner does not expect to use (hidden from "about to expire")
ALTER TABLE "card_benefits" ADD COLUMN "notExpected" BOOLEAN NOT NULL DEFAULT false;
