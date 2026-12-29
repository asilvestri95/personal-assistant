"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CreditCard, Plus, Trash2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { CURRENCY_LABELS, fmtMoney, fmtSigned, yearSummary } from "@/lib/cards-math";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CardFormDialog } from "./CardFormDialog";
import { chipColor, ownerLabel, type CardInfo } from "./types";

const ROW_GRID = "grid-cols-[36px_minmax(0,1fr)_auto_28px] md:grid-cols-[36px_minmax(0,1fr)_110px_110px_120px_32px]";

export function CardsClient({ cards: initial }: { cards: CardInfo[] }) {
  const router = useRouter();
  const [cards, setCards] = useState(initial);
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [showNew, setShowNew] = useState(false);
  const [deleting, setDeleting] = useState<CardInfo | null>(null);

  const yearOptions = [...new Set([thisYear, ...cards.flatMap((c) => c.years.map((y) => y.year))])].sort((a, b) => b - a);
  const mine = cards.filter((c) => c.role === "OWNER");
  const shared = cards.filter((c) => c.role !== "OWNER");

  // Totals cover your own cards only
  const today = new Date();
  const totals = mine.reduce(
    (t, c) => {
      const y = c.years.find((x) => x.year === year);
      if (!y) return t;
      const s = yearSummary(y, today);
      return { fee: t.fee + s.netFee, value: t.value + s.totalValue, left: t.left + s.benefitsLeft };
    },
    { fee: 0, value: 0, left: 0 }
  );
  const net = totals.value - totals.fee;

  async function startYear(card: CardInfo) {
    const res = await fetch(`/api/cards/${card.id}/years`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ year }),
    });
    if (res.ok || res.status === 409) router.push(`/cards/${card.id}?year=${year}`);
  }

  async function deleteCard(card: CardInfo) {
    const res = await fetch(`/api/cards/${card.id}`, { method: "DELETE" });
    if (res.ok) setCards((prev) => prev.filter((c) => c.id !== card.id));
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-text-bright">Credit Cards</h1>
          <p className="text-sm text-text-muted mt-0.5">
            {mine.length} card{mine.length !== 1 ? "s" : ""}
            {shared.length > 0 && ` · ${shared.length} shared with you`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select className="vscode-input w-auto" value={year} onChange={(e) => setYear(Number(e.target.value))} aria-label="Year">
            {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <button onClick={() => setShowNew(true)} className="vscode-btn-primary">
            <Plus className="w-4 h-4" />
            New Card
          </button>
        </div>
      </div>

      {/* Totals (own cards) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-5">
        <Stat label="Net fees · your cards" value={fmtMoney(totals.fee)} />
        <Stat label="Value received" value={fmtMoney(totals.value)} />
        <Stat label="Net value" value={fmtSigned(net)} className={net >= 0 ? "text-accent-green" : "text-status-error"} />
        <Stat label={`Benefits left in ${year}`} value={fmtMoney(totals.left)} className="text-accent-yellow" />
      </div>

      {/* My cards */}
      {mine.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <CreditCard className="w-12 h-12 text-text-muted/40 mb-4" />
          <p className="text-text-muted font-medium">No credit cards yet</p>
          <p className="text-text-muted/60 text-sm mt-1">Add a card to track its fees against its benefits and rewards</p>
          <button onClick={() => setShowNew(true)} className="vscode-btn-primary mt-4">
            <Plus className="w-4 h-4" />
            New Card
          </button>
        </div>
      ) : (
        <CardTable title="My cards" cards={mine} year={year} onStartYear={startYear} onDelete={setDeleting} />
      )}

      {/* Shared with me */}
      {shared.length > 0 && (
        <div className="mt-6">
          <CardTable title="Shared with me" cards={shared} year={year} onStartYear={startYear} onDelete={setDeleting} />
          <p className="text-xs text-text-muted mt-2">Shared cards aren&apos;t included in the totals above.</p>
        </div>
      )}

      {showNew && (
        <CardFormDialog
          mode="create"
          initial={{ year }}
          onClose={() => setShowNew(false)}
          onSubmit={async (v) => {
            const res = await fetch("/api/cards", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(v),
            });
            const data = await res.json();
            if (!res.ok) return data.error ?? "Could not create card";
            router.push(`/cards/${data.id}?year=${v.year}`);
            return null;
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete Card"
          message={<>Delete <span className="font-semibold text-text-bright">{deleting.name}</span> and every year tracked for it? This can&apos;t be undone.</>}
          confirmLabel="Delete card"
          onConfirm={() => deleteCard(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function Stat({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className="card px-3.5 py-2.5">
      <div className="text-[10px] uppercase tracking-wide text-text-muted">{label}</div>
      <div className={cn("text-lg font-semibold tabular-nums text-text-bright", className)}>{value}</div>
    </div>
  );
}

function CardTable({
  title, cards, year, onStartYear, onDelete,
}: {
  title: string;
  cards: CardInfo[];
  year: number;
  onStartYear: (c: CardInfo) => void;
  onDelete: (c: CardInfo) => void;
}) {
  const router = useRouter();
  const today = new Date();
  return (
    <div className="card overflow-hidden">
      <div className={cn("grid gap-x-3 items-center px-4 py-2 border-b border-border bg-bg-tertiary", ROW_GRID)}>
        <span className="col-span-2 text-xs font-semibold uppercase tracking-wide text-text-muted">{title}</span>
        <span className="hidden md:block text-[10px] uppercase tracking-wide text-text-muted/70 text-right">Net fee</span>
        <span className="hidden md:block text-[10px] uppercase tracking-wide text-text-muted/70 text-right">Value</span>
        <span className="hidden md:block text-[10px] uppercase tracking-wide text-text-muted/70 text-right">Net value</span>
        <span />
      </div>
      <div className="divide-y divide-border">
        {cards.map((card) => {
          const y = card.years.find((x) => x.year === year);
          const s = y ? yearSummary(y, today) : null;
          const href = `/cards/${card.id}${y ? `?year=${year}` : ""}`;
          const usedPct = s && s.benefitsAvailable > 0 ? Math.min(100, (s.benefitsUsed / s.benefitsAvailable) * 100) : 0;
          const shared = card.role !== "OWNER";
          return (
            <div
              key={card.id}
              onClick={() => router.push(href)}
              className={cn("grid gap-x-3 items-center px-4 py-3 cursor-pointer hover:bg-bg-hover transition-colors group", ROW_GRID)}
            >
              <div className="w-9 h-6 rounded flex items-center justify-center text-white" style={{ background: chipColor(card.id) }}>
                <CreditCard className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0">
                <Link href={href} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1.5 text-sm font-medium text-text-bright">
                  {shared && <Users className="w-3.5 h-3.5 text-accent-purple shrink-0" aria-label="Shared with you" />}
                  <span className="truncate">{card.name}</span>
                </Link>
                <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-text-muted mt-0.5">
                  {shared && (
                    <span className="text-accent-purple" title={card.owner.email}>
                      Shared by {ownerLabel(card.owner)} · {card.role === "EDIT" ? "can edit" : "view only"}
                    </span>
                  )}
                  {(card.issuer || card.last4) && <span>{[card.issuer, card.last4 && `··${card.last4}`].filter(Boolean).join(" ")}</span>}
                  <span>{card.rewardCurrency === "CASH" ? "Cash back" : CURRENCY_LABELS[card.rewardCurrency]}</span>
                  {!y && (
                    <>
                      <span>No {year} data</span>
                      {card.role !== "VIEW" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onStartYear(card);
                          }}
                          className="text-text-link hover:underline"
                        >
                          Start {year} →
                        </button>
                      )}
                    </>
                  )}
                </div>
                {/* Benefits used this year: the actionable "credits still to claim" reminder */}
                {s && s.benefitsAvailable > 0 && (
                  <div className="mt-2 max-w-md">
                    <div className="h-1 rounded-full overflow-hidden bg-bg-tertiary">
                      <div className="h-full bg-accent-green rounded-full" style={{ width: `${usedPct}%` }} />
                    </div>
                    <div className="text-[11px] text-text-muted mt-1 tabular-nums">
                      {fmtMoney(s.benefitsUsed)} of {fmtMoney(s.benefitsAvailable)} benefits used
                      {s.benefitsLeft > 0 && <> · <span className="text-accent-yellow">{fmtMoney(s.benefitsLeft)} left</span></>}
                    </div>
                  </div>
                )}
              </div>
              <div className="hidden md:block text-sm text-right tabular-nums">{s ? fmtMoney(s.netFee) : <span className="text-text-muted">—</span>}</div>
              <div className="hidden md:block text-sm text-right tabular-nums">{s ? fmtMoney(s.totalValue) : <span className="text-text-muted">—</span>}</div>
              <div className="text-right">
                {s ? (
                  <span className={s.netValue >= 0 ? "badge-green" : "badge bg-status-error/15 text-status-error"}>{fmtSigned(s.netValue)}</span>
                ) : (
                  <span className="text-text-muted">—</span>
                )}
              </div>
              <div className="flex justify-end">
                {!shared && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(card);
                    }}
                    className="vscode-btn-ghost p-1 hover:text-status-error reveal-on-hover"
                    title="Delete card"
                    aria-label={`Delete ${card.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
