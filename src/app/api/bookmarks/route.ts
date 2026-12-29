import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { bookmarkSchema, firstIssue, requireFolder, titleFor } from "@/lib/bookmarks";

export async function POST(req: Request) {
  if (!(await auth())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bookmarkSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const { folderId, url, title, notes, tags } = parsed.data;
  const guard = await requireFolder(folderId, "edit");
  if (guard.error) return guard.error;

  const bookmark = await db.bookmark.create({
    data: { folderId, url, title: titleFor(title, url), notes: notes || null, tags },
  });
  return NextResponse.json(bookmark, { status: 201 });
}
