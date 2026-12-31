import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireTrip } from "@/lib/trips";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  notes: z.boolean().default(true),
  links: z.boolean().default(true),
  todos: z.boolean().default(true),
});

// Old pre-trip + post-trip notes become the copy's pre-trip notes, so lessons from the last trip carry forward
function mergeNotes(pre: string | null, post: string | null, separator: string) {
  const parts = [pre?.trim(), post?.trim()].filter(Boolean);
  return parts.length ? parts.join(separator) : null;
}

// Anyone who can see a trip may copy it; the copy belongs to them and isn't shared
export async function POST(req: Request, { params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const guard = await requireTrip(tripId, "view");
  if (guard.error) return guard.error;

  const parsed = schema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  const opts = parsed.data;

  const source = await db.trip.findUniqueOrThrow({
    where: { id: tripId },
    include: {
      items: true,
      links: opts.links ? { orderBy: { sortOrder: "asc" } } : false,
      todos: opts.todos ? { orderBy: { sortOrder: "asc" } } : false,
    },
  });

  const copy = await db.trip.create({
    data: {
      userId: guard.userId,
      name: opts.name,
      destination: source.destination,
      status: "PLANNING",
      // Multi-line trip notes: separate with a blank line
      preTripNotes: opts.notes ? mergeNotes(source.preTripNotes, source.postTripNotes, "\n\n") : null,
      items: {
        create: source.items.map((item) => ({
          name: item.name,
          category: item.category,
          quantity: item.quantity,
          bag: item.bag,
          sortOrder: item.sortOrder,
          // Item notes are single-line inputs
          preTripNotes: mergeNotes(item.preTripNotes, item.postTripNotes, " | "),
          // Reset trip-specific fields
          gathered: false,
          packed: false,
          postTripNotes: null,
        })),
      },
      links: source.links?.length
        ? { create: source.links.map((l) => ({ url: l.url, title: l.title, notes: l.notes, sortOrder: l.sortOrder })) }
        : undefined,
      // To-dos start unchecked with no due dates
      todos: source.todos?.length
        ? { create: source.todos.map((t) => ({ title: t.title, sortOrder: t.sortOrder })) }
        : undefined,
    },
  });

  return NextResponse.json(copy, { status: 201 });
}
