import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireCardYear } from "@/lib/cards";
import { z } from "zod";

const schema = z.object({ pointValueCents: z.number().min(0).max(100) });

type Params = { params: Promise<{ yearId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { yearId } = await params;
  const guard = await requireCardYear(yearId, "edit");
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const year = await db.cardYear.update({ where: { id: yearId }, data: parsed.data });
  return NextResponse.json(year);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { yearId } = await params;
  const guard = await requireCardYear(yearId, "owner");
  if (guard.error) return guard.error;

  await db.cardYear.delete({ where: { id: yearId } });
  return NextResponse.json({ ok: true });
}
