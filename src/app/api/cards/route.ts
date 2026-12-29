import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(100),
  issuer: z.string().trim().max(100).optional().nullable(),
  last4: z.string().regex(/^\d{4}$/).optional().nullable().or(z.literal("")),
  rewardCurrency: z.enum(["CASH", "POINTS", "MILES"]).default("POINTS"),
  pointValueCents: z.number().min(0).max(100).default(1),
  year: z.number().int().min(2000).max(2100),
});

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const { year, pointValueCents, ...card } = parsed.data;

  const created = await db.creditCard.create({
    data: {
      userId: session.user.id,
      name: card.name,
      issuer: card.issuer || null,
      last4: card.last4 || null,
      rewardCurrency: card.rewardCurrency,
      years: { create: { year, pointValueCents } },
    },
  });

  return NextResponse.json(created, { status: 201 });
}
