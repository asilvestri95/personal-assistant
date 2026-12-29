import type { Currency, YearData } from "@/lib/cards-math";

export type Role = "OWNER" | "EDIT" | "VIEW";

export interface CardInfo {
  id: string;
  name: string;
  issuer: string | null;
  last4: string | null;
  rewardCurrency: Currency;
  role: Role;
  owner: { name: string | null; email: string };
  years: YearData[];
}

export interface ShareInfo {
  id: string;
  permission: "VIEW" | "EDIT";
  user: { id: string; name: string | null; email: string };
}

const CHIP_COLORS = ["#3a4a6b", "#2f5d50", "#5b3a5a", "#6b5a3a", "#3a5b6b", "#5d3a3a"];

// Stable per-card color for the little card chip
export function chipColor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return CHIP_COLORS[h % CHIP_COLORS.length];
}

export function ownerLabel(owner: { name: string | null; email: string }) {
  return owner.name || owner.email;
}
