import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

export type FolderRole = "OWNER" | "EDIT" | "VIEW";
type Need = "view" | "edit" | "owner";

export async function getFolderRole(folderId: string, userId: string): Promise<FolderRole | null> {
  const folder = await db.bookmarkFolder.findUnique({
    where: { id: folderId },
    select: { userId: true, shares: { where: { userId }, select: { permission: true } } },
  });
  if (!folder) return null;
  if (folder.userId === userId) return "OWNER";
  return folder.shares[0]?.permission ?? null;
}

function allowed(role: FolderRole, need: Need) {
  if (need === "view") return true;
  if (need === "edit") return role !== "VIEW";
  return role === "OWNER";
}

// API guard for folder routes: 401 signed out, 404 no access, 403 read-only
export async function requireFolder(folderId: string, need: Need) {
  const session = await auth();
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const role = await getFolderRole(folderId, session.user.id);
  if (!role) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  if (!allowed(role, need)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: session.user.id, role };
}

// Same guard, starting from a bookmark id
export async function requireBookmark(bookmarkId: string, need: Need) {
  const bookmark = await db.bookmark.findUnique({ where: { id: bookmarkId }, select: { folderId: true } });
  if (!bookmark) {
    const session = await auth();
    if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
    return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  }
  return { ...(await requireFolder(bookmark.folderId, need)), folderId: bookmark.folderId };
}

// "example.com/x" → "https://example.com/x"; only http(s) links are accepted (no javascript: etc.)
export function normalizeUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    if (!u.hostname.includes(".") && u.hostname !== "localhost") return null;
    return u.toString();
  } catch {
    return null;
  }
}

export const folderNameSchema = z.string().trim().min(1, "Name is required").max(100);

const tagsSchema = z
  .array(z.string().trim().min(1).max(40))
  .max(20)
  .transform((tags) => {
    // De-duplicate case-insensitively, keeping the first spelling
    const seen = new Set<string>();
    return tags.filter((t) => (seen.has(t.toLowerCase()) ? false : (seen.add(t.toLowerCase()), true)));
  });

const urlSchema = z.string().max(2000).transform((v, ctx) => {
  const url = normalizeUrl(v);
  if (!url) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid http(s) link" });
    return z.NEVER;
  }
  return url;
});

export const bookmarkSchema = z.object({
  folderId: z.string().min(1),
  url: urlSchema,
  title: z.string().trim().max(300).optional().default(""),
  notes: z.string().trim().max(5000).nullable().optional(),
  tags: tagsSchema.optional().default([]),
});

export const bookmarkPatchSchema = z.object({
  folderId: z.string().min(1).optional(),
  url: urlSchema.optional(),
  title: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(5000).nullable().optional(),
  tags: tagsSchema.optional(),
});

// Blank titles fall back to the link's host
export function titleFor(title: string | undefined, url: string) {
  if (title) return title;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Invalid input";
}
