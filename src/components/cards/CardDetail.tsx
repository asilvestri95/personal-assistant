"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronLeft, CreditCard, Pencil, Plus, Share2, Trash2, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { CURRENCY_LABELS, fmtMoney, fmtSigned, yearSummary, type BenefitRow, type YearData } from "@/lib/cards-math";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { BenefitsSection, EarnSection, FeesSection, OffersSection, type SectionApi, type SectionKey } from "./sections";
import { UsageDialog } from "./UsageDialog";
import { NewYearDialog } from "./NewYearDialog";
import { CardFormDialog } from "./CardFormDialog";
import { ShareDialog } from "@/components/ui/ShareDialog";
import { chipColor, ownerLabel, type CardInfo, type ShareInfo } from "./types";

const FIELD: Record<SectionKey, "fees" | "benefits" | "earnRates" | "offers"> = {
  fees: "fees",
  benefits: "benefits",
  earn: "earnRates",
  offers: "offers",
};

interface Props {
  card: CardInfo;
  shares: ShareInfo[];
  initialYear: number | null;
}

type Row = { id: string };

function pickYear(years: YearData[], wanted: number | null): number | null {
  if (wanted && years.some((y) => y.year === wanted)) return wanted;
  const thisYear = new Date().getFullYear();
  if (years.some((y) => y.year === thisYear)) return thisYear;
  return years.length ? years[years.length - 1].year : null;
}

export function CardDetail({ card: initial, shares: initialShares, initialYear }: Props) {
  const [info, setInfo] = useState({ name: initial.name, issuer: initial.issuer, last4: initial.last4, rewardCurrency: initial.rewardCurrency });
  const [years, setYears] = useState(initial.years);
  const [selected, setSelected] = useState(() => pickYear(initial.years, initialYear));
  const [shares, setShares] = useState(initialShares);
  const [newRowId, setNewRowId] = useState<string | null>(null);
  const [usage, setUsage] = useState<{ benefitId: string; period: number } | null>(null);
  const [dialog, setDialog] = useState<null | "year" | "share" | "edit" | "deleteYear">(null);

  const role = initial.role;
  const canEdit = role !== "VIEW";
  const isOwner = role === "OWNER";
  const year = years.find((y) => y.year === selected) ?? null;
  const nextYear = years.length ? years[years.length - 1].year + 1 : new Date().getFullYear();

  function selectYear(y: number | null) {
    setSelected(y);
    window.history.replaceState(null, "", y ? `?year=${y}` : window.location.pathname);
  }

  function updateYear(id: string, fn: (y: YearData) => YearData) {
    setYears((prev) => prev.map((y) => (y.id === id ? fn(y) : y)));
  }

  function updateRows(yearId: string, section: SectionKey, fn: (rows: Row[]) => Row[]) {
    const field = FIELD[section];
    updateYear(yearId, (y) => ({ ...y, [field]: fn(y[field] as Row[]) }));
  }

  async function send(url: string, method: string, body?: unknown) {
    const res = await fetch(url, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  }

  const api: SectionApi = {
    canEdit,
    newRowId,
    currency: info.rewardCurrency,
    async add(section) {
      if (!year) return;
      const field = FIELD[section];
      const body: Record<string, unknown> = { sortOrder: year[field].length };
      // New earn rows and offers default to the card's currency
      if (section === "earn" || section === "offers") body.rewardType = info.rewardCurrency === "CASH" ? "CASH" : "POINTS";
      const { ok, data } = await send(`/api/card-years/${year.id}/${section}`, "POST", body);
      if (!ok) return;
      updateRows(year.id, section, (rows) => [...rows, data]);
      setNewRowId(data.id);
    },
    async patch(section, id, patch) {
      if (!year) return;
      // Optimistic, then replace with the server row (earn rows recompute spend/earned)
      updateRows(year.id, section, (rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
      const { ok, data } = await send(`/api/card-years/${year.id}/${section}/${id}`, "PATCH", patch);
      if (ok) updateRows(year.id, section, (rows) => rows.map((r) => (r.id === id ? data : r)));
    },
    async remove(section, id) {
      if (!year) return;
      updateRows(year.id, section, (rows) => rows.filter((r) => r.id !== id));
      await send(`/api/card-years/${year.id}/${section}/${id}`, "DELETE");
    },
    openUsage(benefit, period) {
      setUsage({ benefitId: benefit.id, period });
    },
  };

  async function saveUsage(benefit: BenefitRow, period: number, amountCents: number) {
    if (!year) return;
    const { ok, data } = await send(`/api/card-years/${year.id}/benefits/${benefit.id}/usage`, "PUT", { period, amountCents });
    if (ok) updateRows(year.id, "benefits", (rows) => rows.map((r) => (r.id === benefit.id ? data : r)));
  }

  async function savePointValue(pointValueCents: number) {
    if (!year) return;
    updateYear(year.id, (y) => ({ ...y, pointValueCents }));
    await send(`/api/card-years/${year.id}`, "PATCH", { pointValueCents });
  }

  async function createYear(y: number): Promise<string | null> {
    const { ok, data } = await send(`/api/cards/${initial.id}/years`, "POST", { year: y });
    if (!ok) return data.error ?? "Could not start the year";
    setYears((prev) => [...prev, data].sort((a, b) => a.year - b.year));
    selectYear(y);
    return null;
  }

  async function deleteYear() {
    if (!year) return;
    const { ok } = await send(`/api/card-years/${year.id}`, "DELETE");
    if (!ok) return;
    const rest = years.filter((y) => y.id !== year.id);
    setYears(rest);
    selectYear(pickYear(rest, null));
  }

  const usageBenefit = usage && year ? year.benefits.find((b) => b.id === usage.benefitId) : null;
  const s = year ? yearSummary(year, new Date()) : null;

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="border-b border-border bg-bg-secondary px-3 md:px-6 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Link href="/cards" className="vscode-btn-ghost p-1" aria-label="Back to cards">
            <ChevronLeft className="w-4 h-4" />
          </Link>
          <div className="w-9 h-6 rounded flex items-center justify-center text-white shrink-0" style={{ background: chipColor(initial.id) }}>
            <CreditCard className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h1 className="text-sm font-semibold text-text-bright truncate">{info.name}</h1>
              {isOwner && (
                <button onClick={() => setDialog("edit")} className="vscode-btn-ghost p-1" title="Edit card" aria-label="Edit card">
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-x-3 text-xs text-text-muted">
              {(info.issuer || info.last4) && <span>{[info.issuer, info.last4 && `··${info.last4}`].filter(Boolean).join(" ")}</span>}
              <span>{info.rewardCurrency === "CASH" ? "Cash back" : CURRENCY_LABELS[info.rewardCurrency]}</span>
              {!isOwner && (
                <span className="flex items-center gap-1 text-accent-purple">
                  <Users className="w-3 h-3" />
                  Shared by {ownerLabel(initial.owner)} · {canEdit ? "can edit" : "view only"}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(years.length > 0 || canEdit) && (
            <div className="inline-flex border border-border rounded overflow-hidden text-sm">
              {years.map((y) => (
                <button
                  key={y.id}
                  onClick={() => selectYear(y.year)}
                  className={cn("px-3 py-1 border-r border-border last:border-r-0", y.year === selected ? "bg-bg-active text-text-bright" : "bg-bg-tertiary text-text-muted hover:text-text")}
                >
                  {y.year}
                </button>
              ))}
              {canEdit && (
                <button onClick={() => setDialog("year")} className="px-3 py-1 bg-bg-tertiary text-text-link hover:bg-bg-hover">
                  + Start {nextYear}
                </button>
              )}
            </div>
          )}
          {isOwner && (
            <button onClick={() => setDialog("share")} className="vscode-btn-secondary">
              <Share2 className="w-4 h-4" />
              Share{shares.length > 0 && <span className="text-text-muted">· {shares.length}</span>}
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        <div className="p-3 md:p-6 max-w-6xl mx-auto space-y-4">
          {!year || !s ? (
            <div className="card flex flex-col items-center py-12 text-center">
              <CreditCard className="w-10 h-10 text-text-muted/30 mb-3" />
              <p className="text-text-muted">No years tracked for this card yet.</p>
              {canEdit && (
                <button onClick={() => setDialog("year")} className="vscode-btn-primary mt-4">
                  <Plus className="w-4 h-4" />
                  Start {nextYear}
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Summary */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
                <Stat label="Net annual fee" value={fmtMoney(s.netFee)} className={s.netFee > 0 ? "text-status-error" : undefined} />
                <Stat label="Benefits used" value={fmtMoney(s.benefitsUsed)} />
                <Stat label="Cash/points back" value={fmtMoney(s.rewards)} />
                <Stat label="Offers earned" value={fmtMoney(s.offers)} />
                <Stat label="Benefits left" value={fmtMoney(s.benefitsLeft)} className="text-accent-yellow" />
                <div className={cn("card px-3.5 py-2.5", s.netValue >= 0 ? "border-accent-green/50" : "border-status-error/50")}>
                  <div className="text-[10px] uppercase tracking-wide text-text-muted">Net value · {year.year}</div>
                  <div className={cn("text-lg font-semibold tabular-nums", s.netValue >= 0 ? "text-accent-green" : "text-status-error")}>{fmtSigned(s.netValue)}</div>
                  <div className="text-[11px] text-text-muted">{fmtMoney(s.totalValue)} value − {fmtMoney(s.netFee)} fees</div>
                </div>
              </div>

              <FeesSection year={year} api={api} />
              <BenefitsSection year={year} api={api} />
              <EarnSection year={year} api={api} onPointValue={savePointValue} />
              <OffersSection year={year} api={api} />

              {isOwner && (
                <div className="flex justify-end">
                  <button onClick={() => setDialog("deleteYear")} className="vscode-btn-ghost text-xs hover:text-status-error">
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete {year.year}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {usage && usageBenefit && year && (
        <UsageDialog
          benefit={usageBenefit}
          period={usage.period}
          year={year.year}
          onSave={(cents) => saveUsage(usageBenefit, usage.period, cents)}
          onClose={() => setUsage(null)}
        />
      )}
      {dialog === "year" && (
        <NewYearDialog cardName={info.name} years={years} initialYear={nextYear} showPointValue={info.rewardCurrency !== "CASH"} onCreate={createYear} onClose={() => setDialog(null)} />
      )}
      {dialog === "share" && (
        <ShareDialog
          title={`Share “${info.name}”`}
          note="Shared users see every year of this card."
          endpoint={`/api/cards/${initial.id}/shares`}
          shares={shares}
          onChange={setShares}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === "edit" && (
        <CardFormDialog
          mode="edit"
          initial={{ name: info.name, issuer: info.issuer ?? "", last4: info.last4 ?? "", rewardCurrency: info.rewardCurrency }}
          onClose={() => setDialog(null)}
          onSubmit={async (v) => {
            const body = { name: v.name, issuer: v.issuer, last4: v.last4, rewardCurrency: v.rewardCurrency };
            const { ok, data } = await send(`/api/cards/${initial.id}`, "PATCH", body);
            if (!ok) return data.error ?? "Could not save";
            setInfo({ name: data.name, issuer: data.issuer, last4: data.last4, rewardCurrency: data.rewardCurrency });
            setDialog(null);
            return null;
          }}
        />
      )}
      {dialog === "deleteYear" && year && (
        <ConfirmDialog
          title={`Delete ${year.year}`}
          message={<>Delete all fees, benefits, spend and offers tracked for <span className="font-semibold text-text-bright">{info.name}</span> in {year.year}? This can&apos;t be undone.</>}
          confirmLabel={`Delete ${year.year}`}
          onConfirm={deleteYear}
          onClose={() => setDialog(null)}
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
