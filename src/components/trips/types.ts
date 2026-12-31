// Shared by the trips list, trip header and tabs (client-safe: no server imports)

export type TripStatus = "PLANNING" | "PACKING" | "TRAVELING" | "COMPLETED";
export type TripRole = "OWNER" | "EDIT" | "VIEW";

export const STATUS_OPTIONS: { value: TripStatus; label: string; badge: string; text: string }[] = [
  { value: "PLANNING", label: "Planning", badge: "badge-blue", text: "text-accent-blue" },
  { value: "PACKING", label: "Packing", badge: "badge-yellow", text: "text-accent-yellow" },
  { value: "TRAVELING", label: "Traveling", badge: "badge-green", text: "text-accent-green" },
  { value: "COMPLETED", label: "Completed", badge: "badge-gray", text: "text-text-muted" },
];

export function statusInfo(status: string) {
  return STATUS_OPTIONS.find((s) => s.value === status) ?? STATUS_OPTIONS[0];
}

// Post-trip notes (trip and item) show once the trip is under way
export const showsPostTripNotes = (status: string) => status === "TRAVELING" || status === "COMPLETED";
// Completed trips lock packing details and pre-trip notes in the UI
export const isCompleted = (status: string) => status === "COMPLETED";

export function ownerLabel(owner: { name: string | null; email: string }) {
  return owner.name || owner.email;
}

export function permissionLabel(role: TripRole) {
  return role === "EDIT" ? "can edit" : role === "VIEW" ? "view only" : "owner";
}

// Local "today" as YYYY-MM-DD (date-only values are compared as calendar days)
export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Whole days from `today` to a YYYY-MM-DD date (negative when past)
export function daysUntil(date: string, today: string) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export const ymd = (d: Date | string | null) => (d ? new Date(d).toISOString().slice(0, 10) : null);
