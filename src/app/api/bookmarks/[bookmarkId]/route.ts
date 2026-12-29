import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { bookmarkPatchSchema, firstIssue, requireBookmark, requireFolder, titleFor } from "@/lib/bookmarks";

type Params = { params: Promise<{ bookmarkId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { bookmarkId } = await params;
  const guard = await requireBookmark(bookmarkId, "edit");
  if (guard.error) return guard.error;

  const parsed = bookmarkPatchSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });
  const { folderId, url, title, notes, tags } = parsed.data;

  // Moving requires edit access on the destination too
  if (folderId && folderId !== guard.folderId) {
    const dest = await requireFolder(folderId, "edit");
    if (dest.error) return dest.error;
  }

  const current = await db.bookmark.findUniqueOrThrow({ where: { id: bookmarkId }, select: { url: true } });
  const bookmark = await db.bookmark.update({
    where: { id: bookmarkId },
    data: {
      ...(folderId !== undefined && { folderId }),
      ...(url !== undefined && { url }),
      ...(title !== undefined && { title: titleFor(title, url ?? current.url) }),
      ...(notes !== undefined && { notes: notes || null }),
      ...(tags !== undefined && { tags }),
    },
  });
  return NextResponse.json(bookmark);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { bookmarkId } = await params;
  const guard = await requireBookmark(bookmarkId, "edit");
  if (guard.error) return guard.error;

  await db.bookmark.delete({ where: { id: bookmarkId } });
  return NextResponse.json({ ok: true });
}
