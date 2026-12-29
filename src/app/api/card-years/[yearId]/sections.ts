import { z } from "zod";

// Row schemas for the four card-year sections. Create schemas fill defaults; update schemas are partial.
const money = z.number().int().min(0).max(100_000_000);
const reward = z.enum(["CASH", "POINTS"]);

export const sectionSchemas = {
  fees: z.object({
    description: z.string().trim().min(1).max(200),
    type: z.enum(["FEE", "DISCOUNT"]),
    amountCents: money,
    sortOrder: z.number().int(),
  }),
  benefits: z.object({
    name: z.string().trim().min(1).max(200),
    frequency: z.enum(["MONTHLY", "QUARTERLY", "SEMIANNUAL", "ANNUAL"]),
    amountCents: money,
    notExpected: z.boolean(),
    sortOrder: z.number().int(),
  }),
  earn: z.object({
    category: z.string().trim().min(1).max(200),
    rate: z.number().min(0).max(1000),
    rewardType: reward,
    spendCents: money,
    earned: z.number().int().min(0).max(10_000_000_000),
    sortOrder: z.number().int(),
  }),
  offers: z.object({
    description: z.string().trim().min(1).max(300),
    rewardType: reward,
    amount: z.number().int().min(0).max(1_000_000_000),
    status: z.enum(["ACTIVE", "EARNED", "EXPIRED"]),
    expiresAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
    sortOrder: z.number().int(),
  }),
};

export type Section = keyof typeof sectionSchemas;

export function isSection(s: string): s is Section {
  return s in sectionSchemas;
}

// Date inputs give YYYY-MM-DD; store as midnight UTC like packing-list trip dates
export function toDate(value: string | null | undefined) {
  if (value === undefined) return undefined;
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}
