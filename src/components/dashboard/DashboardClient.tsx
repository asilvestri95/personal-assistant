"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, CreditCard, Globe, MapPin, Package, Plane, Users } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { fmtMoney, fmtPoints, periodCount, periodName, type BenefitRow } from "@/lib/cards-math";
import { daysUntil } from "@/components/domains/types";

// How far ahead the dashboard looks for things that need attention
const WINDOW_DAYS = 30;
const MAX_ROWS = 6;

export interface DashboardData {
  trips: {
    id: string; name: string; destination: string | null; startDate: string | null; endDate: string | null;
    status: "PLANNING" | "PACKING" | "TRAVELING" | "COMPLETED";
    gathered: number; packed: number; total: number; href: string; sharedBy: string | null;
  }[];
  cards: {
    id: string; name: string; shared: boolean;
    years: {
      year: number;
      benefits: BenefitRow[];
      offers: { id: string; description: string; rewardType: "CASH" | "POINTS"; amount: number; expiresAt: string }[];
    }[];
  }[];
  domains: { id: string; name: string; registrar: string | null; renewalDate: string; yearlyPriceCents: number | null }[];
  readLater: { id: string; title: string; url: string; folderId: string; folder: string }[];
}

const ymdLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function relDays(days: number) {
  if (days < 0) return `${-days}d ago`;
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  return `in ${days}d`;
}

export function DashboardClient({ data }: { data: DashboardData }) {
  // Dates are judged in the viewer's time zone, so wait for the browser before computing them
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => setToday(new Date()), []);

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <div className="mb-5">
        <h1 className="text-lg font-semibold text-text-bright">Dashboard</h1>
        <p className="text-sm text-text-muted mt-0.5">
          {today ? today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" }) : "\u00a0"}
        </p>
      </div>
      {today ? <Highlights data={data} today={today} /> : <Skeleton />}
    </div>
  );
}

function Highlights({ data, today }: { data: DashboardData; today: Date }) {
  const todayYmd = ymdLocal(today);

  // ── Trips: traveling now first, then by start date ───────────────────────────
  const trips = data.trips
    .filter((t) => t.status === "TRAVELING" || (t.endDate ?? t.startDate ?? "") >= todayYmd)
    .map((t) => ({ ...t, startsIn: t.startDate ? daysUntil(t.startDate, today) : null }))
    .sort((a, b) => Number(b.status === "TRAVELING") - Number(a.status === "TRAVELING") || (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999"));
  const nextTrip = trips[0];

  // ── Card credits: unused amount in the current period, ending within the window ──
  const credits = data.cards.flatMap((card) => {
    const yr = card.years.find((y) => y.year === today.getFullYear());
    if (!yr) return [];
    return yr.benefits.flatMap((b) => {
      if (b.notExpected) return []; // marked "not expected to use"
      const months = 12 / periodCount(b.frequency);
      const period = Math.floor(today.getMonth() / months) + 1;
      const used = Math.min(b.usages.find((u) => u.period === period)?.amountCents ?? 0, b.amountCents);
      const left = b.amountCents - used;
      const end = new Date(today.getFullYear(), period * months, 0); // last day of the period
      const daysLeft = daysUntil(ymdLocal(end), today);
      if (left <= 0 || daysLeft > WINDOW_DAYS) return [];
      return [{ key: `${card.id}-${b.id}`, cardId: card.id, card: card.name, shared: card.shared, name: b.name, left, used, daysLeft, period: periodName(b.frequency, period, yr.year), year: yr.year }];
    });
  }).sort((a, b) => a.daysLeft - b.daysLeft || b.left - a.left);
  const creditsTotal = credits.reduce((s, c) => s + c.left, 0);

  const offers = data.cards.flatMap((card) =>
    card.years.flatMap((yr) =>
      yr.offers
        .map((o) => ({ ...o, cardId: card.id, card: card.name, year: yr.year, days: daysUntil(o.expiresAt, today) }))
        .filter((o) => o.days >= 0 && o.days <= WINDOW_DAYS)
    )
  ).sort((a, b) => a.days - b.days);

  // ── Domains renewing soon (or overdue) ────────────────────────────────────────
  const domains = data.domains
    .map((d) => ({ ...d, days: daysUntil(d.renewalDate, today) }))
    .filter((d) => d.days <= WINDOW_DAYS);
  const overdue = domains.filter((d) => d.days < 0).length;

  return (
    <>
      {/* Summary tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-5">
        <Tile
          href="/packing"
          icon={<Plane className="w-4 h-4" />}
          label="Next trip"
          value={!nextTrip ? "None planned" : nextTrip.status === "TRAVELING" ? "Traveling" : nextTrip.startsIn === null ? "Undated" : nextTrip.startsIn <= 0 ? "Today" : `${nextTrip.startsIn} day${nextTrip.startsIn !== 1 ? "s" : ""}`}
          sub={nextTrip?.name}
          tone={nextTrip?.status === "TRAVELING" ? "text-accent-green" : undefined}
        />
        <Tile
          href="/cards"
          icon={<CreditCard className="w-4 h-4" />}
          label={`Credits expiring · ${WINDOW_DAYS}d`}
          value={fmtMoney(creditsTotal)}
          sub={`${credits.length} credit${credits.length !== 1 ? "s" : ""}${offers.length ? ` · ${offers.length} offer${offers.length !== 1 ? "s" : ""}` : ""}`}
          tone={creditsTotal > 0 ? "text-accent-yellow" : undefined}
        />
        <Tile
          href="/domains"
          icon={<Globe className="w-4 h-4" />}
          label={`Domains renewing · ${WINDOW_DAYS}d`}
          value={String(domains.length)}
          sub={overdue ? `${overdue} past due` : domains.length ? `Next: ${domains[0].name}` : "Nothing due"}
          tone={overdue ? "text-status-error" : domains.length ? "text-accent-yellow" : undefined}
        />
        <Tile
          href="/bookmarks"
          icon={<BookOpen className="w-4 h-4" />}
          label="Read later"
          value={String(data.readLater.length)}
          sub={data.readLater.length ? "saved links" : "All caught up"}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Upcoming trips */}
        <Panel title="Upcoming trips" href="/packing" icon={<Package className="w-4 h-4" />} empty={trips.length === 0 && "No upcoming trips"}>
          {trips.slice(0, MAX_ROWS).map((t) => (
            <Row key={t.id} href={t.href}>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm text-text-bright">
                  {t.sharedBy && <Users className="w-3.5 h-3.5 text-accent-purple shrink-0" aria-label="Shared with you" />}
                  <span className="truncate">{t.name}</span>
                </div>
                <div className="flex flex-wrap gap-x-3 text-xs text-text-muted mt-0.5">
                  {t.destination && <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" />{t.destination}</span>}
                  {t.startDate && <span>{formatDate(t.startDate)}{t.endDate && t.endDate !== t.startDate ? ` – ${formatDate(t.endDate)}` : ""}</span>}
                  {t.sharedBy && <span className="text-accent-purple">Shared by {t.sharedBy}</span>}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className={cn("text-xs font-medium", t.status === "TRAVELING" ? "text-accent-green" : t.startsIn !== null && t.startsIn <= 7 ? "text-accent-yellow" : "text-text-muted")}>
                  {t.status === "TRAVELING" ? "Traveling" : t.startsIn === null ? t.status.toLowerCase() : t.startsIn <= 0 ? "Started" : relDays(t.startsIn)}
                </div>
                {t.total > 0 && (
                  // Green = gathered, blue = packed (matches the packing list checkboxes)
                  <div className="text-[11px] tabular-nums mt-0.5">
                    <span className="text-accent-green">{t.gathered}</span>
                    <span className="text-text-muted"> / </span>
                    <span className="text-accent-blue">{t.packed}</span>
                    <span className="text-text-muted"> of {t.total}</span>
                  </div>
                )}
              </div>
            </Row>
          ))}
          <More count={trips.length - MAX_ROWS} href="/packing" />
        </Panel>

        {/* Card credits & offers */}
        <Panel
          title="Credits about to expire"
          href="/cards"
          icon={<CreditCard className="w-4 h-4" />}
          empty={credits.length === 0 && offers.length === 0 && `No unused credits or offers expiring in the next ${WINDOW_DAYS} days`}
        >
          {credits.slice(0, MAX_ROWS).map((c) => (
            <Row key={c.key} href={`/cards/${c.cardId}?year=${c.year}`}>
              <div className="min-w-0 flex-1">
                <div className="text-sm text-text-bright truncate">{c.name}</div>
                <div className="flex flex-wrap gap-x-3 text-xs text-text-muted mt-0.5">
                  <span className="inline-flex items-center gap-1">
                    {c.shared && <Users className="w-3 h-3 text-accent-purple" aria-label="Shared card" />}
                    {c.card}
                  </span>
                  <span>{c.period}</span>
                  {c.used > 0 && <span>{fmtMoney(c.used)} used</span>}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm tabular-nums text-accent-yellow">{fmtMoney(c.left)} left</div>
                <div className={cn("text-[11px]", c.daysLeft <= 7 ? "text-status-error" : "text-text-muted")}>expires {relDays(c.daysLeft)}</div>
              </div>
            </Row>
          ))}
          <More count={credits.length - MAX_ROWS} href="/cards" />
          {offers.length > 0 && (
            <>
              <p className="px-4 pt-3 pb-1 text-[10px] uppercase tracking-widest text-text-muted">Offers expiring</p>
              {offers.slice(0, MAX_ROWS).map((o) => (
                <Row key={o.id} href={`/cards/${o.cardId}?year=${o.year}`}>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm text-text-bright truncate">{o.description}</div>
                    <div className="text-xs text-text-muted mt-0.5">{o.card}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm tabular-nums text-accent-green">{o.rewardType === "POINTS" ? fmtPoints(o.amount) : fmtMoney(o.amount)}</div>
                    <div className={cn("text-[11px]", o.days <= 7 ? "text-status-error" : "text-text-muted")}>expires {relDays(o.days)}</div>
                  </div>
                </Row>
              ))}
            </>
          )}
        </Panel>

        {/* Domains */}
        <Panel title="Domains about to renew" href="/domains" icon={<Globe className="w-4 h-4" />} empty={domains.length === 0 && `No domains renew in the next ${WINDOW_DAYS} days`}>
          {domains.slice(0, MAX_ROWS).map((d) => (
            <Row key={d.id} href="/domains">
              <div className="min-w-0 flex-1">
                <div className="text-sm text-text-bright truncate">{d.name}</div>
                <div className="flex flex-wrap gap-x-3 text-xs text-text-muted mt-0.5">
                  {d.registrar && <span>{d.registrar}</span>}
                  {d.yearlyPriceCents !== null && <span>{fmtMoney(d.yearlyPriceCents)}/yr</span>}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm text-text">{formatDate(d.renewalDate)}</div>
                <div className={cn("text-[11px]", d.days < 0 ? "text-status-error" : "text-accent-yellow")}>
                  {d.days < 0 ? `${-d.days}d past due` : relDays(d.days)}
                </div>
              </div>
            </Row>
          ))}
          <More count={domains.length - MAX_ROWS} href="/domains" />
        </Panel>

        {/* Read later */}
        <Panel title="Read later" href="/bookmarks" icon={<BookOpen className="w-4 h-4" />} empty={data.readLater.length === 0 && "Nothing tagged Read later"}>
          {data.readLater.slice(0, MAX_ROWS).map((b) => (
            <a key={b.id} href={b.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-hover transition-colors">
              <div className="min-w-0 flex-1">
                <div className="text-sm text-text-bright truncate">{b.title}</div>
                <div className="text-xs text-text-muted truncate mt-0.5">{hostOf(b.url)} · {b.folder}</div>
              </div>
            </a>
          ))}
          <More count={data.readLater.length - MAX_ROWS} href="/bookmarks" />
        </Panel>
      </div>
    </>
  );
}

function Tile({ href, icon, label, value, sub, tone }: { href: string; icon: React.ReactNode; label: string; value: string; sub?: string; tone?: string }) {
  return (
    <Link href={href} className="card px-3.5 py-2.5 hover:bg-bg-hover transition-colors min-w-0">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-text-muted">
        <span className="shrink-0">{icon}</span>
        <span className="truncate">{label}</span>
      </div>
      <div className={cn("text-lg font-semibold tabular-nums text-text-bright truncate", tone)}>{value}</div>
      {sub && <div className="text-xs text-text-muted truncate">{sub}</div>}
    </Link>
  );
}

function Panel({ title, href, icon, empty, children }: { title: string; href: string; icon: React.ReactNode; empty: string | false; children: React.ReactNode }) {
  return (
    <section className="card overflow-hidden self-start">
      <Link href={href} className="card-header hover:bg-bg-hover transition-colors group">
        <span className="flex items-center gap-2 text-sm font-medium text-text-bright">
          <span className="text-text-muted">{icon}</span>
          {title}
        </span>
        <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-text" />
      </Link>
      {empty ? <p className="px-4 py-6 text-sm text-text-muted text-center">{empty}</p> : <div className="divide-y divide-border">{children}</div>}
    </section>
  );
}

function Row({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-2.5 hover:bg-bg-hover transition-colors">
      {children}
    </Link>
  );
}

function More({ count, href }: { count: number; href: string }) {
  if (count <= 0) return null;
  return (
    <Link href={href} className="block px-4 py-2 text-xs text-text-link hover:underline">
      {count} more…
    </Link>
  );
}

function Skeleton() {
  return (
    <>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 mb-5">
        {[0, 1, 2, 3].map((i) => <div key={i} className="card h-[76px] animate-pulse" />)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1, 2, 3].map((i) => <div key={i} className="card h-40 animate-pulse" />)}
      </div>
    </>
  );
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
