import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { getTripRole } from "@/lib/trips";

// Server pages under /trips/[tripId]: the signed-in user's role, or 404.
// getTripRole is cached per request, so the layout and tab page share one lookup.
export async function tripPageAccess(tripId: string) {
  const session = await auth();
  const userId = session!.user.id;
  const role = await getTripRole(tripId, userId);
  if (!role) notFound();
  return { userId, role, readOnly: role === "VIEW" };
}
