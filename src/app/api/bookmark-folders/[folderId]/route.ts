import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { firstIssue, folderNameSchema, requireFolder } from "@/lib/bookmarks";
import { z } from "zod";

const schema = z.object({ name: folderNameSchema });

type Params = { params: Promise<{ folderId: string }> };

export async function PATCH(req: Request, { params }: Params) {
  const { folderId } = await params;
  const guard = await requireFolder(folderId, "owner");
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const clash = await db.bookmarkFolder.findFirst({
    where: { userId: guard.userId, name: parsed.data.name, id: { not: folderId } },
  });
  if (clash) return NextResponse.json({ error: "You already have a folder with that name" }, { status: 409 });

  const folder = await db.bookmarkFolder.update({ where: { id: folderId }, data: { name: parsed.data.name } });
  return NextResponse.json(folder);
}

// Deletes the folder and every bookmark in it
export async function DELETE(_req: Request, { params }: Params) {
  const { folderId } = await params;
  const guard = await requireFolder(folderId, "owner");
  if (guard.error) return guard.error;

  await db.bookmarkFolder.delete({ where: { id: folderId } });
  return NextResponse.json({ ok: true });
}
