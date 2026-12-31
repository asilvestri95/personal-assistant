-- Packing lists become trips. Renames keep every row and id.
ALTER TABLE "packing_lists" RENAME TO "trips";
ALTER TABLE "trips" RENAME CONSTRAINT "packing_lists_pkey" TO "trips_pkey";
ALTER TABLE "trips" RENAME CONSTRAINT "packing_lists_userId_fkey" TO "trips_userId_fkey";
ALTER TYPE "PackingListStatus" RENAME TO "TripStatus";

ALTER TABLE "packing_list_items" RENAME COLUMN "listId" TO "tripId";
ALTER TABLE "packing_list_items" RENAME CONSTRAINT "packing_list_items_listId_fkey" TO "packing_list_items_tripId_fkey";

ALTER TABLE "packing_list_shares" RENAME TO "trip_shares";
ALTER TABLE "trip_shares" RENAME COLUMN "listId" TO "tripId";
ALTER TABLE "trip_shares" RENAME CONSTRAINT "packing_list_shares_pkey" TO "trip_shares_pkey";
ALTER TABLE "trip_shares" RENAME CONSTRAINT "packing_list_shares_listId_fkey" TO "trip_shares_tripId_fkey";
ALTER TABLE "trip_shares" RENAME CONSTRAINT "packing_list_shares_userId_fkey" TO "trip_shares_userId_fkey";
ALTER INDEX "packing_list_shares_listId_userId_key" RENAME TO "trip_shares_tripId_userId_key";

-- Sharing is per user only. Invite rows become view-only shares; rows on lists that
-- weren't invite-only granted no access and are dropped. Public links go away.
CREATE TYPE "TripSharePermission" AS ENUM ('VIEW', 'EDIT');
ALTER TABLE "trip_shares" ADD COLUMN "permission" "TripSharePermission" NOT NULL DEFAULT 'VIEW';
DELETE FROM "trip_shares" s USING "trips" t
  WHERE s."tripId" = t."id"
    AND (t."shareType" IS DISTINCT FROM 'INVITE_ONLY' OR t."shareToken" IS NULL);
DROP INDEX "packing_lists_shareToken_key";
ALTER TABLE "trips" DROP COLUMN "shareType", DROP COLUMN "shareToken";
DROP TYPE "ShareType";

-- Notes tab: links
CREATE TABLE "trip_links" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "trip_links_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "trip_links_tripId_idx" ON "trip_links"("tripId");
ALTER TABLE "trip_links" ADD CONSTRAINT "trip_links_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- To-dos tab
CREATE TABLE "trip_todos" (
    "id" TEXT NOT NULL,
    "tripId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "dueDate" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "trip_todos_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "trip_todos_tripId_idx" ON "trip_todos"("tripId");
ALTER TABLE "trip_todos" ADD CONSTRAINT "trip_todos_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "trips"("id") ON DELETE CASCADE ON UPDATE CASCADE;
