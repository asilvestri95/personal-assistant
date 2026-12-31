import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireTrip } from "@/lib/trips";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  category: z.string().min(1).max(100).optional(),
  quantity: z.number().int().min(0).optional(),
  bag: z.string().optional().nullable(),
  gathered: z.boolean().optional(),
  packed: z.boolean().optional(),
  preTripNotes: z.string().optional().nullable(),
  postTripNotes: z.string().optional().nullable(),
  sortOrder: z.number().int().optional(),
});

type Params = { params: Promise<{ tripId: string; itemId: string }> };

async function guardItem(tripId: string, itemId: string) {
  const guard = await requireTrip(tripId, "edit");
  if (guard.error) return guard.error;
  const item = await db.packingListItem.findFirst({ where: { id: itemId, tripId }, select: { id: true } });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return null;
}

export async function PATCH(req: Request, { params }: Params) {
  const { tripId, itemId } = await params;
  const error = await guardItem(tripId, itemId);
  if (error) return error;

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const updated = await db.packingListItem.update({ where: { id: itemId }, data: parsed.data });
  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { tripId, itemId } = await params;
  const error = await guardItem(tripId, itemId);
  if (error) return error;

  await db.packingListItem.delete({ where: { id: itemId } });
  return NextResponse.json({ success: true });
}
