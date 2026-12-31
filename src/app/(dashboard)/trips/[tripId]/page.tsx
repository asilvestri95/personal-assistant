import { db } from "@/lib/db";
import { tripPageAccess } from "@/lib/trip-page";
import { OverviewTab } from "@/components/trips/OverviewTab";
import { ownerLabel, ymd } from "@/components/trips/types";

export default async function TripOverviewPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const { role } = await tripPageAccess(tripId);

  const trip = await db.trip.findUniqueOrThrow({
    where: { id: tripId },
    select: {
      status: true, startDate: true, endDate: true, preTripNotes: true,
      user: { select: { name: true, email: true } },
      items: { select: { gathered: true, packed: true } },
      todos: { select: { id: true, title: true, done: true, dueDate: true, sortOrder: true } },
      shares: { select: { permission: true } },
      _count: { select: { links: true } },
    },
  });

  return (
    <OverviewTab
      tripId={tripId}
      status={trip.status}
      startDate={ymd(trip.startDate)}
      endDate={ymd(trip.endDate)}
      packing={{
        gathered: trip.items.filter((i) => i.gathered).length,
        packed: trip.items.filter((i) => i.packed).length,
        total: trip.items.length,
      }}
      todos={trip.todos.map((t) => ({ ...t, dueDate: ymd(t.dueDate) }))}
      preTripNotes={trip.preTripNotes}
      linkCount={trip._count.links}
      role={role}
      sharing={{
        edit: trip.shares.filter((s) => s.permission === "EDIT").length,
        view: trip.shares.filter((s) => s.permission === "VIEW").length,
      }}
      owner={ownerLabel(trip.user)}
    />
  );
}
