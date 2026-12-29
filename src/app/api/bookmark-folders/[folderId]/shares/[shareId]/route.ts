import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireFolder } from "@/lib/bookmarks";
import { z } from "zod";

const schema = z.object({ permission: z.enum(["VIEW", "EDIT"]) });

type Params = { params: Promise<{ folderId: string; shareId: string }> };

async function findShare(folderId: string, shareId: string) {
  return db.bookmarkFolderShare.findFirst({ where: { id: shareId, folderId } });
}

export async function PATCH(req: Request, { params }: Params) {
  const { folderId, shareId } = await params;
  const guard = await requireFolder(folderId, "owner");
  if (guard.error) return guard.error;
  if (!(await findShare(folderId, shareId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });

  const share = await db.bookmarkFolderShare.update({
    where: { id: shareId },
    data: { permission: parsed.data.permission },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return NextResponse.json(share);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { folderId, shareId } = await params;
  const guard = await requireFolder(folderId, "owner");
  if (guard.error) return guard.error;
  if (!(await findShare(folderId, shareId))) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await db.bookmarkFolderShare.delete({ where: { id: shareId } });
  return NextResponse.json({ ok: true });
}
