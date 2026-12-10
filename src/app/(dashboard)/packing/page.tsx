import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { PackingListsClient } from "@/components/packing/PackingListsClient";

export default async function PackingPage() {
  const session = await auth();
  const lists = await db.packingList.findMany({
    where: { userId: session!.user.id },
    include: { items: { select: { id: true, gathered: true, packed: true } } },
    // Latest trips first; undated lists (usually still being planned) on top, newest first
    orderBy: [{ startDate: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }],
  });

  return <PackingListsClient lists={lists} />;
}
