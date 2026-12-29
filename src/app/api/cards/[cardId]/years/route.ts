import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCard, yearInclude } from "@/lib/cards";
import { z } from "zod";

const schema = z.object({ year: z.number().int().min(2000).max(2100) });

// Start a year. Copies fees, benefits (usage reset) and earn rates (spend reset)
// from the closest earlier year; offers are never copied.
export async function POST(req: Request, { params }: { params: Promise<{ cardId: string }> }) {
  const { cardId } = await params;
  const guard = await requireCard(cardId, "edit");
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { year } = parsed.data;

  const exists = await db.cardYear.findUnique({ where: { cardId_year: { cardId, year } } });
  if (exists) return NextResponse.json({ error: `${year} already exists` }, { status: 409 });

  const source = await db.cardYear.findFirst({
    where: { cardId, year: { lt: year } },
    orderBy: { year: "desc" },
    include: { fees: true, benefits: true, earnRates: true },
  });

  const created = await db.cardYear.create({
    data: {
      cardId,
      year,
      pointValueCents: source?.pointValueCents ?? 1,
      fees: {
        create: (source?.fees ?? []).map((f) => ({
          description: f.description, type: f.type, amountCents: f.amountCents, sortOrder: f.sortOrder,
        })),
      },
      benefits: {
        create: (source?.benefits ?? []).map((b) => ({
          name: b.name, frequency: b.frequency, amountCents: b.amountCents, notExpected: b.notExpected, sortOrder: b.sortOrder,
        })),
      },
      earnRates: {
        create: (source?.earnRates ?? []).map((r) => ({
          category: r.category, rate: r.rate, rewardType: r.rewardType, sortOrder: r.sortOrder,
          spendCents: 0, earned: 0,
        })),
      },
    },
    include: yearInclude,
  });

  return NextResponse.json(created, { status: 201 });
}
