import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { titleFor } from "@/lib/bookmarks";
import { firstIssue, isSection, requireTrip, sectionSchemas, toDate } from "@/lib/trips";

type Params = { params: Promise<{ tripId: string; section: string }> };

// Add a link or to-do
export async function POST(req: Request, { params }: Params) {
  const { tripId, section } = await params;
  if (!isSection(section)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const guard = await requireTrip(tripId, "edit");
  if (guard.error) return guard.error;

  const body = await req.json();

  switch (section) {
    case "links": {
      const p = sectionSchemas.links.partial({ title: true, notes: true, sortOrder: true }).safeParse(body);
      if (!p.success) return NextResponse.json({ error: firstIssue(p.error) }, { status: 400 });
      const { url, title, ...rest } = p.data;
      const row = await db.tripLink.create({ data: { tripId, url, title: titleFor(title, url), ...rest } });
      return NextResponse.json(row, { status: 201 });
    }
    case "todos": {
      const p = sectionSchemas.todos.partial({ done: true, dueDate: true, sortOrder: true }).safeParse(body);
      if (!p.success) return NextResponse.json({ error: firstIssue(p.error) }, { status: 400 });
      const { dueDate, ...rest } = p.data;
      const row = await db.tripTodo.create({ data: { tripId, ...rest, dueDate: toDate(dueDate) } });
      return NextResponse.json(row, { status: 201 });
    }
  }
}
