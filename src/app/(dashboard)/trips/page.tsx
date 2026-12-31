import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tripAccessWhere } from "@/lib/trips";
import { TripsClient, type TripRow } from "@/components/trips/TripsClient";
import { ownerLabel, ymd } from "@/components/trips/types";

export default async function TripsPage() {
  const session = await auth();
  const userId = session!.user.id;
  const trips = await db.trip.findMany({
    // My trips plus trips other users shared with me
    where: tripAccessWhere(userId),
    include: {
      items: { select: { gathered: true, packed: true } },
      user: { select: { name: true, email: true } },
      shares: { where: { userId }, select: { permission: true } },
      _count: { select: { todos: { where: { done: false } } } },
    },
    // Latest trips first; undated trips (usually still being planned) on top, newest first
    orderBy: [{ startDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
  });

  const rows: TripRow[] = trips.map((t) => ({
    id: t.id,
    name: t.name,
    destination: t.destination,
    startDate: ymd(t.startDate),
    endDate: ymd(t.endDate),
    status: t.status,
    role: t.userId === userId ? "OWNER" : (t.shares[0]?.permission ?? "VIEW"),
    owner: ownerLabel(t.user),
    ownerEmail: t.user.email,
    gathered: t.items.filter((i) => i.gathered).length,
    packed: t.items.filter((i) => i.packed).length,
    total: t.items.length,
    openTodos: t._count.todos,
  }));

  return <TripsClient trips={rows} />;
}
