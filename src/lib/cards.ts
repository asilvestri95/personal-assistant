import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export type CardRole = "OWNER" | "EDIT" | "VIEW";

// Full year payload used by the cards pages
export const yearInclude = {
  fees: { orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }] },
  benefits: {
    orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }],
    include: { usages: { select: { period: true, amountCents: true } } },
  },
  earnRates: { orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }] },
  offers: { orderBy: [{ sortOrder: "asc" as const }, { createdAt: "asc" as const }] },
};

export async function getCardRole(cardId: string, userId: string): Promise<CardRole | null> {
  const card = await db.creditCard.findUnique({
    where: { id: cardId },
    select: { userId: true, shares: { where: { userId }, select: { permission: true } } },
  });
  if (!card) return null;
  if (card.userId === userId) return "OWNER";
  return card.shares[0]?.permission ?? null;
}

type Need = "view" | "edit" | "owner";

function allowed(role: CardRole, need: Need) {
  if (need === "view") return true;
  if (need === "edit") return role !== "VIEW";
  return role === "OWNER";
}

// API guard for card routes: 401 when signed out, 404 when no access, 403 when read-only.
export async function requireCard(cardId: string, need: Need) {
  const session = await auth();
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const role = await getCardRole(cardId, session.user.id);
  if (!role) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  if (!allowed(role, need)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: session.user.id, role };
}

// Same guard, starting from a card-year id
export async function requireCardYear(yearId: string, need: Need) {
  const year = await db.cardYear.findUnique({ where: { id: yearId }, select: { cardId: true, pointValueCents: true } });
  if (!year) {
    const session = await auth();
    if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }
  const result = await requireCard(year.cardId, need);
  return { ...result, cardId: year.cardId };
}

// Prisma rows → the plain shape the cards client components use
type CardWithYears = {
  id: string; userId: string; name: string; issuer: string | null; last4: string | null; rewardCurrency: "CASH" | "POINTS" | "MILES";
  user: { name: string | null; email: string };
  shares: { permission: "VIEW" | "EDIT" }[];
  years: {
    id: string; year: number; pointValueCents: number;
    fees: { id: string; description: string; type: "FEE" | "DISCOUNT"; amountCents: number }[];
    benefits: { id: string; name: string; frequency: "MONTHLY" | "QUARTERLY" | "SEMIANNUAL" | "ANNUAL"; amountCents: number; notExpected: boolean; usages: { period: number; amountCents: number }[] }[];
    earnRates: { id: string; category: string; rate: number; rewardType: "CASH" | "POINTS"; spendCents: number; earned: number }[];
    offers: { id: string; description: string; rewardType: "CASH" | "POINTS"; amount: number; status: "ACTIVE" | "EARNED" | "EXPIRED"; expiresAt: Date | null }[];
  }[];
};

export function toCardInfo(card: CardWithYears, userId: string) {
  const role: CardRole = card.userId === userId ? "OWNER" : card.shares[0]?.permission ?? "VIEW";
  return {
    id: card.id,
    name: card.name,
    issuer: card.issuer,
    last4: card.last4,
    rewardCurrency: card.rewardCurrency,
    role,
    owner: card.user,
    years: card.years,
  };
}

// Prisma include for a card as seen by `userId`
export function cardInclude(userId: string) {
  return {
    user: { select: { name: true, email: true } },
    shares: { where: { userId }, select: { permission: true } },
    years: { orderBy: { year: "asc" as const }, include: yearInclude },
  };
}
