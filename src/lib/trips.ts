import { cache } from "react";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { normalizeUrl } from "@/lib/bookmarks";

// ─── Access ──────────────────────────────────────────────────────────────────
// Owners do everything; EDIT shares change anything on the trip's tabs (details,
// status, items, notes, links, to-dos); VIEW shares only read. Only owners delete
// a trip or manage its sharing.

export type TripRole = "OWNER" | "EDIT" | "VIEW";
type Need = "view" | "edit" | "owner";

export function tripAccessWhere(userId: string): Prisma.TripWhereInput {
  return { OR: [{ userId }, { shares: { some: { userId } } }] };
}

// Cached per request so a trip's layout and tab page share one lookup
export const getTripRole = cache(async (tripId: string, userId: string): Promise<TripRole | null> => {
  const trip = await db.trip.findUnique({
    where: { id: tripId },
    select: { userId: true, shares: { where: { userId }, select: { permission: true } } },
  });
  if (!trip) return null;
  if (trip.userId === userId) return "OWNER";
  return trip.shares[0]?.permission ?? null;
});

export function canEditTrip(role: TripRole) {
  return role !== "VIEW";
}

function allowed(role: TripRole, need: Need) {
  if (need === "view") return true;
  if (need === "edit") return canEditTrip(role);
  return role === "OWNER";
}

// API guard: 401 signed out, 404 no access, 403 not allowed
export async function requireTrip(tripId: string, need: Need) {
  const session = await auth();
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const role = await getTripRole(tripId, session.user.id);
  if (!role) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  if (!allowed(role, need)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: session.user.id, role };
}

// ─── Validation ──────────────────────────────────────────────────────────────

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

// Date inputs give YYYY-MM-DD; stored as midnight UTC like trip dates
export function toDate(value: string | null | undefined) {
  if (value === undefined) return undefined;
  return value ? new Date(`${value}T00:00:00.000Z`) : null;
}

const urlSchema = z.string().max(2000).transform((v, ctx) => {
  const url = normalizeUrl(v);
  if (!url) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid http(s) link" });
    return z.NEVER;
  }
  return url;
});

export const SECTIONS = ["links", "todos"] as const;
export type TripSection = (typeof SECTIONS)[number];
export const isSection = (s: string): s is TripSection => (SECTIONS as readonly string[]).includes(s);

export const sectionSchemas = {
  links: z.object({
    url: urlSchema,
    title: z.string().trim().max(300),
    notes: z.string().trim().max(2000).nullable(),
    sortOrder: z.number().int(),
  }),
  todos: z.object({
    title: z.string().trim().min(1, "Enter a to-do").max(300),
    done: z.boolean(),
    dueDate: isoDate.nullable(),
    sortOrder: z.number().int(),
  }),
};

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Invalid input";
}
