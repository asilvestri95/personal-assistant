import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireTrip } from "@/lib/trips";
import { z } from "zod";

const schema = z.object({ permission: z.enum(["VIEW", "EDIT"]) });

type Params = { params: Promise<{ tripId: string; shareId: string }> };

async function findShare(tripId: string, shareId: string) {
  return db.tripShare.findFirst({ where: { id: shareId, tripId } });
}

export async function PATCH(req: Request, { params }: Params) {
  const { tripId, shareId } = await params;
  const guard = await requireTrip(tripId, "owner");
  if (guard.error) return guard.error;
  if (!(await findShare(tripId, shareId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const share = await db.tripShare.update({
    where: { id: shareId },
    data: { permission: parsed.data.permission },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return NextResponse.json(share);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { tripId, shareId } = await params;
  const guard = await requireTrip(tripId, "owner");
  if (guard.error) return guard.error;
  if (!(await findShare(tripId, shareId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.tripShare.delete({ where: { id: shareId } });
  return NextResponse.json({ ok: true });
}
