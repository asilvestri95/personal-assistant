import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { PackingListsClient } from "@/components/packing/PackingListsClient";

export default async function PackingPage() {
  const session = await auth();
  const userId = session!.user.id;
  const lists = await db.packingList.findMany({
    where: {
      OR: [
        { userId },
        // Invite-only lists other users shared with me (opened read-only via /share/<token>)
        { shareType: "INVITE_ONLY", shareToken: { not: null }, shares: { some: { userId } } },
      ],
    },
    include: {
      items: { select: { id: true, gathered: true, packed: true } },
      user: { select: { name: true, email: true } },
    },
    // Latest trips first; undated lists (usually still being planned) on top, newest first
    orderBy: [{ startDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
  });

  return <PackingListsClient lists={lists} currentUserId={userId} />;
}
