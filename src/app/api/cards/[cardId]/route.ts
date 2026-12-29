import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCard } from "@/lib/cards";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  issuer: z.string().trim().max(100).optional().nullable(),
  last4: z.string().regex(/^\d{4}$/).optional().nullable().or(z.literal("")),
  rewardCurrency: z.enum(["CASH", "POINTS", "MILES"]).optional(),
  notes: z.string().max(5000).optional().nullable(),
});

type Params = { params: Promise<{ cardId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { cardId } = await params;
  const guard = await requireCard(cardId, "owner");
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const d = parsed.data;

  const card = await db.creditCard.update({
    where: { id: cardId },
    data: {
      ...(d.name !== undefined && { name: d.name }),
      ...(d.issuer !== undefined && { issuer: d.issuer || null }),
      ...(d.last4 !== undefined && { last4: d.last4 || null }),
      ...(d.rewardCurrency !== undefined && { rewardCurrency: d.rewardCurrency }),
      ...(d.notes !== undefined && { notes: d.notes || null }),
    },
  });
  return NextResponse.json(card);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { cardId } = await params;
  const guard = await requireCard(cardId, "owner");
  if (guard.error) return guard.error;

  await db.creditCard.delete({ where: { id: cardId } });
  return NextResponse.json({ ok: true });
}
