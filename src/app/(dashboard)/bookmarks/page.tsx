import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { BookmarksClient } from "@/components/bookmarks/BookmarksClient";
import type { BookmarkInfo, FolderInfo } from "@/components/bookmarks/types";

export default async function BookmarksPage({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const session = await auth();
  const userId = session!.user.id;
  const { folder } = await searchParams;

  // Own folders plus folders other users shared with me
  const folders = await db.bookmarkFolder.findMany({
    where: { OR: [{ userId }, { shares: { some: { userId } } }] },
    include: {
      user: { select: { name: true, email: true } },
      shares: { include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } },
      bookmarks: { orderBy: { createdAt: "desc" } },
    },
    orderBy: [{ name: "asc" }],
  });

  const folderInfos: FolderInfo[] = folders.map((f) => {
    const owner = f.userId === userId;
    return {
      id: f.id,
      name: f.name,
      role: owner ? "OWNER" : f.shares.find((s) => s.userId === userId)!.permission,
      owner: f.user,
      // Only the owner sees who else has access
      shares: owner ? f.shares.map((s) => ({ id: s.id, permission: s.permission, user: s.user })) : [],
    };
  });

  const bookmarks: BookmarkInfo[] = folders.flatMap((f) =>
    f.bookmarks.map((b) => ({
      id: b.id,
      folderId: b.folderId,
      url: b.url,
      title: b.title,
      notes: b.notes,
      tags: b.tags,
      createdAt: b.createdAt.toISOString(),
    }))
  );

  return <BookmarksClient folders={folderInfos} bookmarks={bookmarks} initialFolder={folder ?? null} />;
}
