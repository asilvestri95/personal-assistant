import { randomInt } from "crypto";
import { z } from "zod";

// Codes are stored uppercase; registration upper-cases what the user types
export const codeSchema = z
  .string()
  .trim()
  .transform((s) => s.toUpperCase())
  .pipe(z.string().regex(/^[A-Z0-9-]{4,40}$/, "Use 4–40 letters, numbers or dashes."));

// "YYYY-MM-DD" → end of that day (UTC), so a code works through its expiry date
export const expirySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable();

export function toExpiry(value: string | null | undefined) {
  if (value === undefined) return undefined;
  return value ? new Date(`${value}T23:59:59.999Z`) : null;
}

// Unambiguous alphabet (no 0/O, 1/I/L)
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function generateCode() {
  const part = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${part()}-${part()}`;
}

export const inviteSelect = {
  id: true,
  code: true,
  createdAt: true,
  expiresAt: true,
  usedAt: true,
  usedBy: true,
  creator: { select: { name: true, email: true } },
} as const;
