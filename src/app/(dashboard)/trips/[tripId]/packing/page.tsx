import { db } from "@/lib/db";
import { tripPageAccess } from "@/lib/trip-page";
import { PackingTab } from "@/components/trips/packing/PackingTab";

export default async function TripPackingPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const { userId, readOnly } = await tripPageAccess(tripId);

  const [trip, bags] = await Promise.all([
    db.trip.findUniqueOrThrow({
      where: { id: tripId },
      select: { status: true, items: { orderBy: [{ category: "asc" }, { sortOrder: "asc" }] } },
    }),
    // The viewer's own saved bags (bags are plain strings on items)
    db.bag.findMany({
      where: { userId },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { name: true },
    }),
  ]);

  return (
    <PackingTab
      tripId={tripId}
      items={trip.items}
      status={trip.status}
      savedBags={bags.map((b) => b.name)}
      readOnly={readOnly}
    />
  );
}
