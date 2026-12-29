import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";

// ── Access ────────────────────────────────────────────────────────────────────
// Domains are owner-only today. Everything goes through these helpers so sharing
// can be added later (a DomainShare table with VIEW/EDIT, like BookmarkFolderShare)
// by changing only this section, not the routes or pages.

export type DomainRole = "OWNER" | "EDIT" | "VIEW";
type Need = "view" | "edit" | "owner";

// Prisma `where` for every domain `userId` can see
export function domainAccessWhere(userId: string) {
  return { userId };
}

export async function getDomainRole(domainId: string, userId: string): Promise<DomainRole | null> {
  const domain = await db.domain.findUnique({ where: { id: domainId }, select: { userId: true } });
  if (!domain) return null;
  return domain.userId === userId ? "OWNER" : null;
}

function allowed(role: DomainRole, need: Need) {
  if (need === "view") return true;
  if (need === "edit") return role !== "VIEW";
  return role === "OWNER";
}

// API guard: 401 signed out, 404 no access, 403 read-only
export async function requireDomain(domainId: string, need: Need) {
  const session = await auth();
  if (!session) return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  const role = await getDomainRole(domainId, session.user.id);
  if (!role) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  if (!allowed(role, need)) return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  return { userId: session.user.id, role };
}

// ── Validation ────────────────────────────────────────────────────────────────

// "https://www.Example.com/path" → "example.com"; unicode names become punycode
export function normalizeDomain(raw: string): string | null {
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  try {
    const host = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(s) ? s : `http://${s}`).hostname.replace(/^www\./, "").replace(/\.$/, "");
    return /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(host) ? host : null;
  } catch {
    return null;
  }
}

const nameSchema = z.string().max(300).transform((v, ctx) => {
  const name = normalizeDomain(v);
  if (!name) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid domain, like example.com" });
    return z.NEVER;
  }
  return name;
});

const cents = z.number().int().min(0).max(1_000_000_000).nullable();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date").nullable();

export const customFieldsSchema = z
  .array(z.object({ label: z.string().trim().max(60), value: z.string().trim().max(1000) }))
  .max(30)
  .transform((rows) => rows.filter((r) => r.label || r.value));

export const domainSchema = z.object({
  name: nameSchema,
  registrar: z.string().trim().max(100).nullable().optional(),
  yearlyPriceCents: cents.optional(),
  valueCents: cents.optional(),
  renewalDate: isoDate.optional(),
  status: z.enum(["NOT_USED", "IN_USE", "SOLD", "REMOVED"]).optional(),
  closedDate: isoDate.optional(),
  notes: z.string().trim().max(10000).nullable().optional(),
  customFields: customFieldsSchema.optional(),
});

export const domainPatchSchema = domainSchema.partial();

type DomainInput = z.infer<typeof domainPatchSchema>;
export type DomainStatus = NonNullable<DomainInput["status"]>;

// Sold / removed domains are no longer in the owner's control and may carry a closed date
export function isClosed(status: DomainStatus) {
  return status === "SOLD" || status === "REMOVED";
}

const toUtcDate = (v: string | null) => (v ? new Date(`${v}T00:00:00.000Z`) : null);

// Parsed input → Prisma data (blank strings stored as null, dates as midnight UTC).
// `status` is the row's status after this write; open statuses always clear the closed date.
export function toDomainData(d: DomainInput, status: DomainStatus) {
  return {
    ...(d.name !== undefined && { name: d.name }),
    ...(d.registrar !== undefined && { registrar: d.registrar || null }),
    ...(d.yearlyPriceCents !== undefined && { yearlyPriceCents: d.yearlyPriceCents }),
    ...(d.valueCents !== undefined && { valueCents: d.valueCents }),
    ...(d.renewalDate !== undefined && { renewalDate: toUtcDate(d.renewalDate) }),
    ...(d.status !== undefined && { status: d.status }),
    ...(!isClosed(status) ? { closedDate: null } : d.closedDate !== undefined && { closedDate: toUtcDate(d.closedDate) }),
    ...(d.notes !== undefined && { notes: d.notes || null }),
    ...(d.customFields !== undefined && { customFields: d.customFields }),
  };
}

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Invalid input";
}
