import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCardYear } from "@/lib/cards";
import { earnedFromSpend, spendFromEarned } from "@/lib/cards-math";
import { isSection, sectionSchemas, toDate } from "../../sections";

type Params = { params: Promise<{ yearId: string; section: string; rowId: string }> };

const notFound = () => NextResponse.json({ error: "Not found" }, { status: 404 });
const invalid = () => NextResponse.json({ error: "Invalid input" }, { status: 400 });

export async function PATCH(req: Request, { params }: Params) {
  const { yearId, section, rowId } = await params;
  if (!isSection(section)) return notFound();
  const guard = await requireCardYear(yearId, "edit");
  if (guard.error) return guard.error;

  const body = await req.json();
  const where = { id: rowId, cardYearId: yearId };

  switch (section) {
    case "fees": {
      if (!(await db.cardFee.findFirst({ where }))) return notFound();
      const p = sectionSchemas.fees.partial().safeParse(body);
      if (!p.success) return invalid();
      return NextResponse.json(await db.cardFee.update({ where: { id: rowId }, data: p.data }));
    }
    case "benefits": {
      const current = await db.cardBenefit.findFirst({ where });
      if (!current) return notFound();
      const p = sectionSchemas.benefits.partial().safeParse(body);
      if (!p.success) return invalid();
      // Period numbers mean different things per frequency, so a frequency change clears usage
      if (p.data.frequency && p.data.frequency !== current.frequency) {
        await db.benefitUsage.deleteMany({ where: { benefitId: rowId } });
      }
      const row = await db.cardBenefit.update({
        where: { id: rowId },
        data: p.data,
        include: { usages: { select: { period: true, amountCents: true } } },
      });
      return NextResponse.json(row);
    }
    case "earn": {
      const current = await db.cardEarnRate.findFirst({ where });
      if (!current) return notFound();
      const p = sectionSchemas.earn.partial().safeParse(body);
      if (!p.success) return invalid();
      const next = { ...current, ...p.data };
      // Spend and earned stay in sync: editing earned back-solves spend; any other change recomputes earned
      if (p.data.earned !== undefined) {
        if (next.rate > 0) next.spendCents = spendFromEarned(p.data.earned, next.rate, next.rewardType);
      } else if (p.data.spendCents !== undefined || p.data.rate !== undefined || p.data.rewardType !== undefined) {
        next.earned = earnedFromSpend(next.spendCents, next.rate, next.rewardType);
      }
      const row = await db.cardEarnRate.update({
        where: { id: rowId },
        data: {
          category: next.category, rate: next.rate, rewardType: next.rewardType,
          spendCents: next.spendCents, earned: next.earned, sortOrder: next.sortOrder,
        },
      });
      return NextResponse.json(row);
    }
    case "offers": {
      if (!(await db.cardOffer.findFirst({ where }))) return notFound();
      const p = sectionSchemas.offers.partial().safeParse(body);
      if (!p.success) return invalid();
      const { expiresAt, ...rest } = p.data;
      const row = await db.cardOffer.update({
        where: { id: rowId },
        data: { ...rest, ...(expiresAt !== undefined && { expiresAt: toDate(expiresAt) }) },
      });
      return NextResponse.json(row);
    }
  }
}

export async function DELETE(_req: Request, { params }: Params) {
  const { yearId, section, rowId } = await params;
  if (!isSection(section)) return notFound();
  const guard = await requireCardYear(yearId, "edit");
  if (guard.error) return guard.error;

  const where = { id: rowId, cardYearId: yearId };
  const { count } =
    section === "fees" ? await db.cardFee.deleteMany({ where })
    : section === "benefits" ? await db.cardBenefit.deleteMany({ where })
    : section === "earn" ? await db.cardEarnRate.deleteMany({ where })
    : await db.cardOffer.deleteMany({ where });

  if (count === 0) return notFound();
  return NextResponse.json({ ok: true });
}
