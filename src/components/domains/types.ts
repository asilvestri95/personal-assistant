export type DomainRole = "OWNER" | "EDIT" | "VIEW";

export type DomainStatus = "NOT_USED" | "IN_USE" | "SOLD" | "REMOVED";

export const STATUS_OPTIONS: { value: DomainStatus; label: string; badge: string }[] = [
  { value: "NOT_USED", label: "Not Used", badge: "badge-gray" },
  { value: "IN_USE", label: "In Use", badge: "badge-green" },
  { value: "SOLD", label: "Sold", badge: "badge-blue" },
  { value: "REMOVED", label: "Removed", badge: "badge bg-status-error/15 text-status-error" },
];

export const statusInfo = (s: DomainStatus) => STATUS_OPTIONS.find((o) => o.value === s)!;

// Sold / removed: no longer in my control, has a closed date, excluded from totals
export function isClosed(s: DomainStatus) {
  return s === "SOLD" || s === "REMOVED";
}

export interface CustomField {
  label: string;
  value: string;
}

export interface DomainInfo {
  id: string;
  name: string;
  registrar: string | null;
  yearlyPriceCents: number | null;
  valueCents: number | null;
  renewalDate: string | null; // YYYY-MM-DD
  status: DomainStatus;
  closedDate: string | null; // YYYY-MM-DD
  notes: string | null;
  customFields: CustomField[];
  role: DomainRole;
  owner: { name: string | null; email: string };
}

// Days until a YYYY-MM-DD date, measured from the viewer's local today
export function daysUntil(date: string, today = new Date()) {
  const [y, m, d] = date.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / 86_400_000);
}

export const RENEWING_SOON_DAYS = 30;

function asCustomFields(value: unknown): CustomField[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((r): r is CustomField => !!r && typeof r === "object" && typeof r.label === "string" && typeof r.value === "string")
    .map((r) => ({ label: r.label, value: r.value }));
}

// Prisma row → client shape. Server-only callers pass Dates; API JSON passes strings.
export function toDomainInfo(
  d: {
    id: string; userId: string; name: string; registrar: string | null; yearlyPriceCents: number | null; valueCents: number | null;
    renewalDate: Date | string | null; status: DomainStatus; closedDate: Date | string | null; notes: string | null; customFields: unknown;
    user?: { name: string | null; email: string };
  },
  userId: string
): DomainInfo {
  return {
    id: d.id,
    name: d.name,
    registrar: d.registrar,
    yearlyPriceCents: d.yearlyPriceCents,
    valueCents: d.valueCents,
    renewalDate: toYmd(d.renewalDate),
    status: d.status,
    closedDate: toYmd(d.closedDate),
    notes: d.notes,
    customFields: asCustomFields(d.customFields),
    role: d.userId === userId ? "OWNER" : "VIEW",
    owner: d.user ?? { name: null, email: "" },
  };
}

function toYmd(d: Date | string | null) {
  return d ? new Date(d).toISOString().slice(0, 10) : null;
}
