import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCardYear } from "@/lib/cards";
import { earnedFromSpend } from "@/lib/cards-math";
import { isSection, sectionSchemas, toDate } from "../sections";

type Params = { params: Promise<{ yearId: string; section: string }> };

// Add a row to fees / benefits / earn / offers
export async function POST(req: Request, { params }: Params) {
  const { yearId, section } = await params;
  if (!isSection(section)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const guard = await requireCardYear(yearId, "edit");
  if (guard.error) return guard.error;

  const body = await req.json();
  const cardYearId = yearId;

  switch (section) {
    case "fees": {
      const p = sectionSchemas.fees.partial().safeParse(body);
      if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
      const row = await db.cardFee.create({ data: { cardYearId, description: "New fee", ...p.data } });
      return NextResponse.json(row, { status: 201 });
    }
    case "benefits": {
      const p = sectionSchemas.benefits.partial().safeParse(body);
      if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
      const row = await db.cardBenefit.create({
        data: { cardYearId, name: "New benefit", ...p.data },
        include: { usages: { select: { period: true, amountCents: true } } },
      });
      return NextResponse.json(row, { status: 201 });
    }
    case "earn": {
      const p = sectionSchemas.earn.partial().safeParse(body);
      if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
      const d = { category: "New category", rate: 1, rewardType: "POINTS" as const, spendCents: 0, ...p.data };
      const row = await db.cardEarnRate.create({
        data: { cardYearId, ...d, earned: earnedFromSpend(d.spendCents, d.rate, d.rewardType) },
      });
      return NextResponse.json(row, { status: 201 });
    }
    case "offers": {
      const p = sectionSchemas.offers.partial().safeParse(body);
      if (!p.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
      const { expiresAt, ...rest } = p.data;
      const row = await db.cardOffer.create({
        data: { cardYearId, description: "New offer", ...rest, expiresAt: toDate(expiresAt) },
      });
      return NextResponse.json(row, { status: 201 });
    }
  }
}
