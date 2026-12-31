import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireTrip } from "@/lib/trips";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  category: z.string().min(1).max(100),
  quantity: z.number().int().min(0).default(1),
  bag: z.string().optional().nullable(),
  preTripNotes: z.string().optional().nullable(),
  sortOrder: z.number().int().default(0),
});

type Params = { params: Promise<{ tripId: string }> };

export async function POST(req: Request, { params }: Params) {
  const { tripId } = await params;
  const guard = await requireTrip(tripId, "edit");
  if (guard.error) return guard.error;

  const parsed = createSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const item = await db.packingListItem.create({ data: { tripId, ...parsed.data } });
  return NextResponse.json(item, { status: 201 });
}

const deleteSchema = z.object({
  itemIds: z.array(z.string().min(1)).min(1),
});

// Bulk delete, used to remove a whole category
export async function DELETE(req: Request, { params }: Params) {
  const { tripId } = await params;
  const guard = await requireTrip(tripId, "edit");
  if (guard.error) return guard.error;

  const parsed = deleteSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const { count } = await db.packingListItem.deleteMany({
    where: { tripId, id: { in: parsed.data.itemIds } },
  });
  return NextResponse.json({ deleted: count });
}
