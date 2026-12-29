import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCard } from "@/lib/cards";
import { z } from "zod";

const schema = z.object({
  email: z.string().trim().toLowerCase().email(),
  permission: z.enum(["VIEW", "EDIT"]).default("VIEW"),
});

export async function POST(req: Request, { params }: { params: Promise<{ cardId: string }> }) {
  const { cardId } = await params;
  const guard = await requireCard(cardId, "owner");
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Enter a valid email" }, { status: 400 });

  const user = await db.user.findFirst({
    where: { email: { equals: parsed.data.email, mode: "insensitive" } },
    select: { id: true },
  });
  if (!user) return NextResponse.json({ error: "No registered user with that email" }, { status: 404 });
  if (user.id === guard.userId) return NextResponse.json({ error: "You already own this card" }, { status: 400 });

  const share = await db.creditCardShare.upsert({
    where: { cardId_userId: { cardId, userId: user.id } },
    update: { permission: parsed.data.permission },
    create: { cardId, userId: user.id, permission: parsed.data.permission },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return NextResponse.json(share, { status: 201 });
}
