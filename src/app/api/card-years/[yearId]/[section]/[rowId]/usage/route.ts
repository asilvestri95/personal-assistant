import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCardYear } from "@/lib/cards";
import { periodCount } from "@/lib/cards-math";
import { z } from "zod";

const schema = z.object({
  period: z.number().int().min(1).max(12),
  amountCents: z.number().int().min(0),
});

// Record how much of a benefit was used in one period. 0 clears the period.
export async function PUT(req: Request, { params }: { params: Promise<{ yearId: string; section: string; rowId: string }> }) {
  const { yearId, section, rowId } = await params;
  if (section !== "benefits") return NextResponse.json({ error: "Not found" }, { status: 404 });
  const guard = await requireCardYear(yearId, "edit");
  if (guard.error) return guard.error;

  const benefit = await db.cardBenefit.findFirst({ where: { id: rowId, cardYearId: yearId } });
  if (!benefit) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success || parsed.data.period > periodCount(benefit.frequency)) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }
  const { period } = parsed.data;
  const amountCents = Math.min(parsed.data.amountCents, benefit.amountCents);

  if (amountCents === 0) {
    await db.benefitUsage.deleteMany({ where: { benefitId: rowId, period } });
  } else {
    await db.benefitUsage.upsert({
      where: { benefitId_period: { benefitId: rowId, period } },
      update: { amountCents },
      create: { benefitId: rowId, period, amountCents },
    });
  }

  const row = await db.cardBenefit.findUnique({
    where: { id: rowId },
    include: { usages: { select: { period: true, amountCents: true } } },
  });
  return NextResponse.json(row);
}
