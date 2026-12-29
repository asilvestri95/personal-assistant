import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { firstIssue, folderNameSchema } from "@/lib/bookmarks";
import { z } from "zod";

const schema = z.object({ name: folderNameSchema });

export async function POST(req: Request) {
  const session = await auth();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 });

  const userId = session.user.id;
  const exists = await db.bookmarkFolder.findUnique({ where: { userId_name: { userId, name: parsed.data.name } } });
  if (exists) return NextResponse.json({ error: "You already have a folder with that name" }, { status: 409 });

  const folder = await db.bookmarkFolder.create({ data: { userId, name: parsed.data.name } });
  return NextResponse.json(folder, { status: 201 });
}
