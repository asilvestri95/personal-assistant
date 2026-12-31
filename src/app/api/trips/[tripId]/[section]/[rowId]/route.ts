import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { titleFor } from "@/lib/bookmarks";
import { firstIssue, isSection, requireTrip, sectionSchemas, toDate } from "@/lib/trips";

type Params = { params: Promise<{ tripId: string; section: string; rowId: string }> };

async function guardRow(tripId: string, section: string, rowId: string) {
  if (!isSection(section)) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  const guard = await requireTrip(tripId, "edit");
  if (guard.error) return { error: guard.error };
  const where = { id: rowId, tripId };
  const row = section === "links"
    ? await db.tripLink.findFirst({ where, select: { id: true } })
    : await db.tripTodo.findFirst({ where, select: { id: true } });
  if (!row) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  return { section };
}

export async function PATCH(req: Request, { params }: Params) {
  const { tripId, section, rowId } = await params;
  const g = await guardRow(tripId, section, rowId);
  if (g.error) return g.error;

  const body = await req.json();

  if (g.section === "links") {
    const p = sectionSchemas.links.partial().safeParse(body);
    if (!p.success) return NextResponse.json({ error: firstIssue(p.error) }, { status: 400 });
    const data = { ...p.data };
    // A cleared title falls back to the link's host
    if (data.title !== undefined && !data.title) {
      const url = data.url ?? (await db.tripLink.findUniqueOrThrow({ where: { id: rowId } })).url;
      data.title = titleFor("", url);
    }
    const row = await db.tripLink.update({ where: { id: rowId }, data });
    return NextResponse.json(row);
  }

  const p = sectionSchemas.todos.partial().safeParse(body);
  if (!p.success) return NextResponse.json({ error: firstIssue(p.error) }, { status: 400 });
  const { dueDate, ...rest } = p.data;
  const row = await db.tripTodo.update({ where: { id: rowId }, data: { ...rest, dueDate: toDate(dueDate) } });
  return NextResponse.json(row);
}

export async function DELETE(_req: Request, { params }: Params) {
  const { tripId, section, rowId } = await params;
  const g = await guardRow(tripId, section, rowId);
  if (g.error) return g.error;

  if (g.section === "links") await db.tripLink.delete({ where: { id: rowId } });
  else await db.tripTodo.delete({ where: { id: rowId } });
  return NextResponse.json({ ok: true });
}
