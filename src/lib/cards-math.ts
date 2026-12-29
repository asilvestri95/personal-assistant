// Credit Card Tracker calculations. Pure functions, safe for client and server.
// Money is integer cents. Earn-rate `earned` and offer `amount` are points for POINTS rows, cents for CASH rows.

export type Frequency = "MONTHLY" | "QUARTERLY" | "SEMIANNUAL" | "ANNUAL";
export type Reward = "CASH" | "POINTS";
export type Currency = "CASH" | "POINTS" | "MILES";

export const CURRENCY_LABELS: Record<Currency, string> = { CASH: "Cash", POINTS: "Points", MILES: "Miles" };

// Unit shown after point amounts: "pts" or "miles"
export function pointUnit(c: Currency): string {
  return c === "MILES" ? "miles" : "pts";
}

export interface FeeRow { id: string; description: string; type: "FEE" | "DISCOUNT"; amountCents: number }
export interface UsageRow { period: number; amountCents: number }
export interface BenefitRow { id: string; name: string; frequency: Frequency; amountCents: number; notExpected?: boolean; usages: UsageRow[] }
export interface EarnRow { id: string; category: string; rate: number; rewardType: Reward; spendCents: number; earned: number }
export interface OfferRow {
  id: string; description: string; rewardType: Reward; amount: number;
  status: "ACTIVE" | "EARNED" | "EXPIRED"; expiresAt: Date | string | null;
}
export interface YearData {
  id: string; year: number; pointValueCents: number;
  fees: FeeRow[]; benefits: BenefitRow[]; earnRates: EarnRow[]; offers: OfferRow[];
}

// Unit after a per-period amount: "$15.00 /month"
export const PERIOD_UNITS: Record<Frequency, string> = {
  MONTHLY: "month",
  QUARTERLY: "quarter",
  SEMIANNUAL: "half",
  ANNUAL: "year",
};

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  MONTHLY: "Monthly",
  QUARTERLY: "Quarterly",
  SEMIANNUAL: "Semi-annual",
  ANNUAL: "Annual",
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function periodCount(f: Frequency): number {
  return f === "MONTHLY" ? 12 : f === "QUARTERLY" ? 4 : f === "SEMIANNUAL" ? 2 : 1;
}

// Short label shown in the period cell
export function periodLabel(f: Frequency, period: number, year: number): string {
  if (f === "MONTHLY") return MONTHS[period - 1][0];
  if (f === "QUARTERLY") return `Q${period}`;
  if (f === "SEMIANNUAL") return `H${period}`;
  return String(year);
}

export function periodName(f: Frequency, period: number, year: number): string {
  if (f === "MONTHLY") return `${MONTH_NAMES[period - 1]} ${year}`;
  if (f === "QUARTERLY") return `Q${period} ${year}`;
  if (f === "SEMIANNUAL") return `${period === 1 ? "Jan–Jun" : "Jul–Dec"} ${year}`;
  return String(year);
}

export type PeriodState = "past" | "current" | "future";

// Calendar-year periods, judged against the viewer's local date
export function periodState(f: Frequency, period: number, year: number, today: Date): PeriodState {
  const ty = today.getFullYear();
  if (year < ty) return "past";
  if (year > ty) return "future";
  const months = 12 / periodCount(f);
  const current = Math.floor(today.getMonth() / months) + 1;
  return period < current ? "past" : period === current ? "current" : "future";
}

export function benefitStats(b: BenefitRow, year: number, today: Date) {
  const n = periodCount(b.frequency);
  let used = 0, missed = 0, left = 0;
  for (let p = 1; p <= n; p++) {
    const u = Math.min(b.usages.find((x) => x.period === p)?.amountCents ?? 0, b.amountCents);
    used += u;
    const remaining = b.amountCents - u;
    if (periodState(b.frequency, p, year, today) === "past") missed += remaining;
    else left += remaining;
  }
  return { available: b.amountCents * n, used, missed, left };
}

// Points → cents at the year's valuation
export function pointsToCents(points: number, pointValueCents: number): number {
  return Math.round(points * pointValueCents);
}

export function earnedFromSpend(spendCents: number, rate: number, type: Reward): number {
  // POINTS: rate points per $1. CASH: rate % back, in cents.
  return Math.round(type === "POINTS" ? (spendCents / 100) * rate : (spendCents * rate) / 100);
}

export function spendFromEarned(earned: number, rate: number, type: Reward): number {
  if (rate <= 0) return 0;
  return Math.round(type === "POINTS" ? (earned / rate) * 100 : (earned * 100) / rate);
}

export function earnValueCents(r: EarnRow, pointValueCents: number): number {
  return r.rewardType === "POINTS" ? pointsToCents(r.earned, pointValueCents) : r.earned;
}

export function offerValueCents(o: OfferRow, pointValueCents: number): number {
  if (o.status !== "EARNED") return 0;
  return o.rewardType === "POINTS" ? pointsToCents(o.amount, pointValueCents) : o.amount;
}

export function yearSummary(y: YearData, today: Date) {
  const netFee = y.fees.reduce((s, f) => s + (f.type === "DISCOUNT" ? -f.amountCents : f.amountCents), 0);
  let benefitsUsed = 0, benefitsLeft = 0, benefitsMissed = 0, benefitsAvailable = 0;
  for (const b of y.benefits) {
    const s = benefitStats(b, y.year, today);
    benefitsUsed += s.used; benefitsLeft += s.left; benefitsMissed += s.missed; benefitsAvailable += s.available;
  }
  const rewards = y.earnRates.reduce((s, r) => s + earnValueCents(r, y.pointValueCents), 0);
  const points = y.earnRates.reduce((s, r) => s + (r.rewardType === "POINTS" ? r.earned : 0), 0);
  const spend = y.earnRates.reduce((s, r) => s + r.spendCents, 0);
  const offers = y.offers.reduce((s, o) => s + offerValueCents(o, y.pointValueCents), 0);
  const totalValue = benefitsUsed + rewards + offers;
  return {
    netFee, benefitsUsed, benefitsLeft, benefitsMissed, benefitsAvailable,
    rewards, points, spend, offers, totalValue, netValue: totalValue - netFee,
  };
}

// ---------- Formatting / parsing ----------

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const int = new Intl.NumberFormat("en-US");

export function fmtMoney(cents: number): string {
  return money.format(cents / 100);
}

export function fmtSigned(cents: number): string {
  return (cents > 0 ? "+" : cents < 0 ? "−" : "") + money.format(Math.abs(cents) / 100);
}

export function fmtPoints(points: number, unit = "pts"): string {
  return `${int.format(points)} ${unit}`;
}

export function fmtInt(n: number): string {
  return int.format(n);
}

// "$1,234.5" → 123450; null when not a non-negative amount
export function parseMoney(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{0,2})?$|^\.\d{1,2}$/.test(cleaned)) return null;
  return Math.round(parseFloat(cleaned) * 100);
}

// "12,000" → 12000; null when not a whole number >= 0
export function parseWhole(value: string): number | null {
  const cleaned = value.replace(/[,\s]/g, "").replace(/(pts?|miles?)$/i, "");
  return /^\d+$/.test(cleaned) ? parseInt(cleaned, 10) : null;
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
