import { db } from "@/lib/db";
import { tripPageAccess } from "@/lib/trip-page";
import { TripHeader } from "@/components/trips/TripHeader";
import { ownerLabel, ymd } from "@/components/trips/types";

// Header + tab bar shared by Overview, Notes, Packing and To-dos
export default async function TripLayout({ children, params }: { children: React.ReactNode; params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const { role } = await tripPageAccess(tripId);

  const trip = await db.trip.findUniqueOrThrow({
    where: { id: tripId },
    select: {
      id: true, name: true, destination: true, startDate: true, endDate: true, status: true,
      user: { select: { name: true, email: true } },
      shares: { select: { id: true, permission: true, user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } },
    },
  });

  return (
    <div className="h-full flex flex-col">
      <TripHeader
        trip={{
          id: trip.id,
          name: trip.name,
          destination: trip.destination,
          startDate: ymd(trip.startDate),
          endDate: ymd(trip.endDate),
          status: trip.status,
          owner: ownerLabel(trip.user),
        }}
        role={role}
        // Only the owner manages sharing; others never receive the share list
        shares={role === "OWNER" ? trip.shares : []}
      />
      <div className="flex-1 overflow-auto p-3 md:p-6">
        <div className="max-w-4xl mx-auto">{children}</div>
      </div>
    </div>
  );
}
