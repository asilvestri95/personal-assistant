import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireTrip } from "@/lib/trips";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  destination: z.string().optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  status: z.enum(["PLANNING", "PACKING", "TRAVELING", "COMPLETED"]).optional(),
  preTripNotes: z.string().optional().nullable(),
  postTripNotes: z.string().optional().nullable(),
});

type Params = { params: Promise<{ tripId: string }> };

// Details, status and trip notes: owner or editor
export async function PATCH(req: Request, { params }: Params) {
  const { tripId } = await params;
  const guard = await requireTrip(tripId, "edit");
  if (guard.error) return guard.error;

  const parsed = updateSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const { startDate, endDate, ...rest } = parsed.data;
  const updated = await db.trip.update({
    where: { id: tripId },
    data: {
      ...rest,
      startDate: startDate !== undefined ? (startDate ? new Date(startDate) : null) : undefined,
      endDate: endDate !== undefined ? (endDate ? new Date(endDate) : null) : undefined,
    },
  });

  return NextResponse.json(updated);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { tripId } = await params;
  const guard = await requireTrip(tripId, "owner");
  if (guard.error) return guard.error;

  await db.trip.delete({ where: { id: tripId } });
  return NextResponse.json({ success: true });
}
