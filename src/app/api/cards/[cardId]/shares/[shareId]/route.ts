import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCard } from "@/lib/cards";
import { z } from "zod";

const schema = z.object({ permission: z.enum(["VIEW", "EDIT"]) });

type Params = { params: Promise<{ cardId: string; shareId: string }> };

async function findShare(cardId: string, shareId: string) {
  return db.creditCardShare.findFirst({ where: { id: shareId, cardId } });
}

export async function PATCH(req: Request, { params }: Params) {
  const { cardId, shareId } = await params;
  const guard = await requireCard(cardId, "owner");
  if (guard.error) return guard.error;
  if (!(await findShare(cardId, shareId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const share = await db.creditCardShare.update({
    where: { id: shareId },
    data: { permission: parsed.data.permission },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return NextResponse.json(share);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { cardId, shareId } = await params;
  const guard = await requireCard(cardId, "owner");
  if (guard.error) return guard.error;
  if (!(await findShare(cardId, shareId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.creditCardShare.delete({ where: { id: shareId } });
  return NextResponse.json({ ok: true });
}
