import { db } from "@/lib/db";
import { tripPageAccess } from "@/lib/trip-page";
import { NotesTab } from "@/components/trips/NotesTab";
import { isCompleted, showsPostTripNotes } from "@/components/trips/types";

export default async function TripNotesPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const { readOnly } = await tripPageAccess(tripId);

  const trip = await db.trip.findUniqueOrThrow({
    where: { id: tripId },
    select: {
      status: true, preTripNotes: true, postTripNotes: true,
      links: { select: { id: true, url: true, title: true, notes: true, sortOrder: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] },
    },
  });

  return (
    <NotesTab
      // Remount when status changes so the post-trip field appears with fresh state
      key={trip.status}
      tripId={tripId}
      preTripNotes={trip.preTripNotes}
      postTripNotes={trip.postTripNotes}
      showPostTripNotes={showsPostTripNotes(trip.status)}
      locked={isCompleted(trip.status)}
      readOnly={readOnly}
      links={trip.links}
    />
  );
}
