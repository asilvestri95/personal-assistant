"use client";

import { useState } from "react";
import { ChevronDown, ChevronRight, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  benefitStats, CURRENCY_LABELS, earnValueCents, fmtMoney, fmtPoints, offerValueCents, pointUnit,
  periodCount, periodLabel, periodName, periodState, PERIOD_UNITS, yearSummary,
  type BenefitRow, type Currency, type EarnRow, type FeeRow, type OfferRow, type YearData,
} from "@/lib/cards-math";
import { DecimalCell, MLabel, MoneyCell, TextCell, WholeCell, inlineSelectClass } from "./cells";
import { BenefitDialog } from "./BenefitDialog";

export type SectionKey = "fees" | "benefits" | "earn" | "offers";

export interface SectionApi {
  canEdit: boolean;
  newRowId: string | null;
  currency: Currency;
  add: (section: SectionKey) => void;
  patch: (section: SectionKey, id: string, data: Record<string, unknown>) => void;
  remove: (section: SectionKey, id: string) => void;
  openUsage: (benefit: BenefitRow, period: number) => void;
}

const colHead = "text-[10px] uppercase tracking-wide text-text-muted/70";
const rowBase = "grid gap-x-3 gap-y-1 items-center px-4 py-2 border-b border-border group hover:bg-bg-hover/60";

// ---------- Shell ----------

function SectionCard({
  title, summary, children, addLabel, onAdd, canEdit, footnote,
}: {
  title: string;
  summary: React.ReactNode;
  children: React.ReactNode;
  addLabel: string;
  onAdd: () => void;
  canEdit: boolean;
  footnote?: string;
}) {
  const [open, setOpen] = useState(true);
  return (
    <div className="card overflow-hidden">
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2.5 bg-bg-tertiary hover:bg-bg-hover transition-colors text-left"
        aria-expanded={open}
      >
        {open ? <ChevronDown className="w-3.5 h-3.5 text-text-muted" /> : <ChevronRight className="w-3.5 h-3.5 text-text-muted" />}
        <span className="text-xs font-semibold uppercase tracking-wide text-text-muted flex-1">{title}</span>
        <span className="text-xs text-text-muted">{summary}</span>
      </button>
      {open && (
        <>
          {children}
          {(canEdit || footnote) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5">
              {canEdit && (
                <button onClick={onAdd} className="vscode-btn-ghost text-xs">
                  <Plus className="w-3.5 h-3.5" />
                  {addLabel}
                </button>
              )}
              {footnote && <span className="text-xs text-text-muted px-1">{footnote}</span>}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function DeleteButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick} className="vscode-btn-ghost p-1 hover:text-status-error reveal-on-hover" title={label} aria-label={label}>
      <Trash2 className="w-3.5 h-3.5" />
    </button>
  );
}

// ---------- Fees ----------

const FEE_GRID = "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_28px] lg:grid-cols-[minmax(0,1fr)_110px_130px_32px]";

export function FeesSection({ year, api }: { year: YearData; api: SectionApi }) {
  const { netFee } = yearSummary(year, new Date());
  return (
    <SectionCard
      title="Fees"
      summary={<>Net <span className="text-text-bright">{fmtMoney(netFee)}</span></>}
      addLabel="Add fee or discount"
      onAdd={() => api.add("fees")}
      canEdit={api.canEdit}
    >
      <div className={cn("hidden lg:grid gap-x-3 px-4 py-1.5 border-b border-border", FEE_GRID)}>
        <span className={colHead}>Description</span>
        <span className={colHead}>Type</span>
        <span className={cn(colHead, "text-right")}>Amount</span>
        <span />
      </div>
      {year.fees.length === 0 && <Empty text="No fees yet." />}
      {year.fees.map((f) => <FeeLine key={f.id} fee={f} api={api} />)}
      <div className={cn("grid gap-x-3 px-4 py-2 border-b border-border text-sm font-semibold text-text-bright", FEE_GRID)}>
        <span className="col-span-2 lg:col-span-2">Net annual fee</span>
        <span className="lg:text-right">{fmtMoney(netFee)}</span>
      </div>
    </SectionCard>
  );
}

function FeeLine({ fee, api }: { fee: FeeRow; api: SectionApi }) {
  const ro = !api.canEdit;
  const set = (data: Record<string, unknown>) => api.patch("fees", fee.id, data);
  return (
    <div className={cn(rowBase, FEE_GRID)}>
      <div className="order-1 col-span-2 lg:col-span-1 lg:order-none min-w-0">
        <TextCell value={fee.description} onCommit={(v) => set({ description: v })} readOnly={ro} autoFocus={api.newRowId === fee.id} className="text-text" ariaLabel="Description" />
      </div>
      <div className="order-3 lg:order-none">
        <select
          className={cn(inlineSelectClass, fee.type === "DISCOUNT" ? "text-accent-green" : "text-text")}
          value={fee.type}
          disabled={ro}
          onChange={(e) => set({ type: e.target.value })}
          aria-label="Type"
        >
          <option value="FEE">Fee</option>
          <option value="DISCOUNT">Discount</option>
        </select>
      </div>
      <div className="order-4 lg:order-none flex items-center lg:justify-end">
        {fee.type === "DISCOUNT" && <span className="text-accent-green text-sm">−</span>}
        <MoneyCell value={fee.amountCents} onCommit={(v) => set({ amountCents: v })} readOnly={ro} className={cn("lg:text-right", fee.type === "DISCOUNT" && "text-accent-green")} ariaLabel="Amount" />
      </div>
      <div className="order-2 lg:order-none flex justify-end">
        {!ro && <DeleteButton onClick={() => api.remove("fees", fee.id)} label="Delete fee" />}
      </div>
    </div>
  );
}

// ---------- Benefits ----------

const BEN_GRID =
  "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_28px] xl:grid-cols-[minmax(0,1fr)_130px_316px_80px_80px_80px_32px]";

export function BenefitsSection({ year, api }: { year: YearData; api: SectionApi }) {
  const today = new Date();
  const s = yearSummary(year, today);
  return (
    <SectionCard
      title="Benefits"
      summary={
        <>
          <span className="text-accent-green">{fmtMoney(s.benefitsUsed)} used</span>
          {" · "}<span className="text-accent-yellow">{fmtMoney(s.benefitsLeft)} left</span>
          {" · "}<span className={s.benefitsMissed ? "text-status-error" : ""}>{fmtMoney(s.benefitsMissed)} missed</span>
          {" · of "}{fmtMoney(s.benefitsAvailable)}
        </>
      }
      addLabel="Add benefit"
      onAdd={() => api.add("benefits")}
      canEdit={api.canEdit}
    >
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-2 border-b border-border text-[11px] text-text-muted">
        <Legend cls={CELL.full} label="Used" />
        <Legend cls={CELL.part} label="Partly used" />
        <Legend cls={CELL.miss} label="Missed (expired)" />
        <Legend cls={CELL.current} label="Current period" />
        <Legend cls={CELL.future} label="Future" />
      </div>
      <div className={cn("hidden xl:grid gap-x-3 px-4 py-1.5 border-b border-border", BEN_GRID)}>
        <span className={colHead}>Benefit</span>
        <span className={cn(colHead, "text-right")}>Per period</span>
        <span className={colHead}>{api.canEdit ? "Periods (click to record use)" : "Periods"}</span>
        <span className={cn(colHead, "text-right")}>Used</span>
        <span className={cn(colHead, "text-right")}>Left</span>
        <span className={cn(colHead, "text-right")}>Missed</span>
        <span />
      </div>
      {year.benefits.length === 0 && <Empty text="No benefits yet." />}
      {year.benefits.map((b) => <BenefitLine key={b.id} benefit={b} year={year.year} today={today} api={api} />)}
      {year.benefits.length > 0 && (
        <div className={cn("grid gap-x-3 gap-y-1 px-4 py-2 border-b border-border text-sm font-semibold text-text-bright", BEN_GRID)}>
          <span className="col-span-3 xl:col-span-3">Total · {fmtMoney(s.benefitsAvailable)} available</span>
          <span className="xl:text-right text-accent-green"><MLabel>Used</MLabel>{fmtMoney(s.benefitsUsed)}</span>
          <span className="xl:text-right text-accent-yellow"><MLabel>Left</MLabel>{fmtMoney(s.benefitsLeft)}</span>
          <span className={cn("xl:text-right", s.benefitsMissed ? "text-status-error" : "text-text-muted")}><MLabel>Missed</MLabel>{fmtMoney(s.benefitsMissed)}</span>
        </div>
      )}
    </SectionCard>
  );
}

const CELL = {
  full: "bg-accent-green/25 text-accent-green",
  part: "bg-accent-yellow/20 text-accent-yellow",
  miss: "bg-status-error/15 text-status-error",
  current: "border border-accent-blue text-text-link bg-accent-blue/10",
  future: "bg-bg-tertiary text-text-muted",
};

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <i className={cn("w-3 h-3 rounded-sm inline-block", cls)} />
      {label}
    </span>
  );
}

function BenefitLine({ benefit, year, today, api }: { benefit: BenefitRow; year: number; today: Date; api: SectionApi }) {
  const ro = !api.canEdit;
  const set = (data: Record<string, unknown>) => api.patch("benefits", benefit.id, data);
  const stats = benefitStats(benefit, year, today);
  const n = periodCount(benefit.frequency);
  // New benefits open the edit popup so frequency and amount get set right away
  const [editing, setEditing] = useState(api.newRowId === benefit.id && !ro);

  return (
    <div className={cn(rowBase, BEN_GRID)}>
      <div className="order-1 col-span-2 xl:col-span-1 xl:order-none min-w-0 flex items-center gap-2">
        <TextCell value={benefit.name} onCommit={(v) => set({ name: v })} readOnly={ro} className="text-text" ariaLabel="Benefit name" />
        {benefit.notExpected && (
          <span className="badge-gray shrink-0 text-[10px] py-0" title="Not expected to use: hidden from the dashboard's about-to-expire list">Not expected</span>
        )}
      </div>
      {/* Per period: read-only here, edited in the popup */}
      <div className="order-3 col-span-3 xl:col-span-1 xl:order-none flex items-center xl:justify-end text-sm tabular-nums">
        <MLabel>Per period</MLabel>
        <span className="text-text">{fmtMoney(benefit.amountCents)}</span>
        <span className="text-text-muted text-xs ml-1">/{PERIOD_UNITS[benefit.frequency]}</span>
      </div>
      <div className="order-5 col-span-3 xl:col-span-1 xl:order-none flex gap-0.5">
        {Array.from({ length: n }, (_, i) => i + 1).map((p) => {
          const used = Math.min(benefit.usages.find((u) => u.period === p)?.amountCents ?? 0, benefit.amountCents);
          const state = periodState(benefit.frequency, p, year, today);
          const full = benefit.amountCents > 0 && used >= benefit.amountCents;
          const cls = full ? CELL.full
            : used > 0 ? cn(CELL.part, state === "current" && "border border-accent-blue")
            : state === "past" ? CELL.miss
            : state === "current" ? CELL.current
            : CELL.future;
          return (
            <button
              key={p}
              onClick={() => api.openUsage(benefit, p)}
              disabled={ro}
              title={`${periodName(benefit.frequency, p, year)}: ${fmtMoney(used)} of ${fmtMoney(benefit.amountCents)}`}
              className={cn(
                "h-[22px] flex-1 xl:flex-none min-w-0 xl:min-w-[24px] px-1 rounded-sm text-[10px] font-semibold flex items-center justify-center",
                n <= 2 && "xl:min-w-[48px]",
                !ro && "hover:brightness-125 cursor-pointer",
                ro && "cursor-default",
                cls
              )}
            >
              {periodLabel(benefit.frequency, p, year)}
            </button>
          );
        })}
      </div>
      <div className="order-6 xl:order-none text-sm xl:text-right text-accent-green"><MLabel>Used</MLabel>{fmtMoney(stats.used)}</div>
      <div className="order-7 col-span-2 xl:col-span-1 xl:order-none text-sm xl:text-right text-accent-yellow"><MLabel>Left</MLabel>{fmtMoney(stats.left)}</div>
      <div className={cn("order-8 col-span-3 xl:col-span-1 xl:order-none text-sm xl:text-right", stats.missed ? "text-status-error" : "text-text-muted")}><MLabel>Missed</MLabel>{fmtMoney(stats.missed)}</div>
      <div className="order-2 xl:order-none flex justify-end">
        {!ro && (
          <button onClick={() => setEditing(true)} className="vscode-btn-ghost p-1 reveal-on-hover" title="Edit benefit" aria-label="Edit benefit">
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
      {editing && (
        <BenefitDialog
          benefit={benefit}
          onSave={(patch) => set(patch)}
          onDelete={() => api.remove("benefits", benefit.id)}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}

// ---------- Cash / Points Back ----------

const EARN_GRID =
  "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_28px] xl:grid-cols-[minmax(0,1fr)_80px_96px_130px_140px_110px_32px]";

export function EarnSection({
  year, api, onPointValue,
}: {
  year: YearData;
  api: SectionApi;
  onPointValue: (cents: number) => void;
}) {
  const s = yearSummary(year, new Date());
  const unit = pointUnit(api.currency);
  const pointsWord = api.currency === "MILES" ? "Miles" : "Points";
  const hasPoints = year.earnRates.some((r) => r.rewardType === "POINTS") || year.offers.some((o) => o.rewardType === "POINTS");
  // Cash cards skip the point value unless a points row was added anyway
  const showPointValue = api.currency !== "CASH" || hasPoints;
  return (
    <SectionCard
      title={api.currency === "CASH" ? "Cash Back" : `Cash / ${pointsWord} Back`}
      summary={<>{s.points > 0 && <>{fmtPoints(s.points, unit)} · </>}<span className="text-text-bright">{fmtMoney(s.rewards)}</span></>}
      addLabel="Add spend category"
      onAdd={() => api.add("earn")}
      canEdit={api.canEdit}
      footnote={`${api.currency === "CASH" ? "" : `${pointsWord}: 5 = 5 ${unit} per $1 · `}Cash: 5 = 5% back · edit spend or earned and the other updates`}
    >
      {showPointValue && (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2 border-b border-border text-xs text-text-muted">
        <span>{api.currency === "MILES" ? "Mile" : "Point"} value</span>
        <div className="w-20 bg-bg-tertiary border border-border rounded px-2">
          <DecimalCell value={year.pointValueCents} onCommit={onPointValue} readOnly={!api.canEdit} className="mx-0" ariaLabel="Point value in cents" />
        </div>
        <span>¢ per {api.currency === "MILES" ? "mile" : "point"}</span>
        <span className="text-text-muted/70">
          · {hasPoints ? `used for all ${unit === "miles" ? "miles" : "points"} on this card in ${year.year}` : `only used for ${pointsWord.toLowerCase()} rows and offers`}
        </span>
      </div>
      )}
      <div className={cn("hidden xl:grid gap-x-3 px-4 py-1.5 border-b border-border", EARN_GRID)}>
        <span className={colHead}>Spend category</span>
        <span className={cn(colHead, "text-right")}>Rate</span>
        <span className={colHead}>Type</span>
        <span className={cn(colHead, "text-right")}>{year.year} spend</span>
        <span className={cn(colHead, "text-right")}>Earned</span>
        <span className={cn(colHead, "text-right")}>Cash value</span>
        <span />
      </div>
      {year.earnRates.length === 0 && <Empty text="No spend categories yet." />}
      {year.earnRates.map((r) => <EarnLine key={r.id} row={r} pointValue={year.pointValueCents} api={api} />)}
      {year.earnRates.length > 0 && (
        <div className={cn("grid gap-x-3 gap-y-1 px-4 py-2 border-b border-border text-sm font-semibold text-text-bright", EARN_GRID)}>
          <span className="col-span-3 xl:col-span-3">Total</span>
          <span className="xl:text-right"><MLabel>Spend</MLabel>{fmtMoney(s.spend)}</span>
          <span className="xl:text-right"><MLabel>{pointsWord}</MLabel>{s.points > 0 ? fmtPoints(s.points, unit) : "—"}</span>
          <span className="xl:text-right"><MLabel>Value</MLabel>{fmtMoney(s.rewards)}</span>
        </div>
      )}
    </SectionCard>
  );
}

function EarnLine({ row, pointValue, api }: { row: EarnRow; pointValue: number; api: SectionApi }) {
  const ro = !api.canEdit;
  const set = (data: Record<string, unknown>) => api.patch("earn", row.id, data);
  const isPoints = row.rewardType === "POINTS";
  return (
    <div className={cn(rowBase, EARN_GRID)}>
      <div className="order-1 col-span-2 xl:col-span-1 xl:order-none min-w-0">
        <TextCell value={row.category} onCommit={(v) => set({ category: v })} readOnly={ro} autoFocus={api.newRowId === row.id} className="text-text" ariaLabel="Spend category" />
      </div>
      <div className="order-3 xl:order-none flex items-center xl:justify-end">
        <MLabel>Rate</MLabel>
        <DecimalCell value={row.rate} suffix={isPoints ? "×" : "%"} onCommit={(v) => set({ rate: v })} readOnly={ro} className="xl:text-right max-w-[4.5rem]" ariaLabel="Rate" />
      </div>
      <div className="order-4 xl:order-none">
        <select className={cn(inlineSelectClass, isPoints ? "text-text-link" : "text-accent-green", "text-xs")} value={row.rewardType} disabled={ro} onChange={(e) => set({ rewardType: e.target.value })} aria-label="Reward type">
          <option value="POINTS">{api.currency === "MILES" ? "Miles" : "Points"}</option>
          <option value="CASH">{CURRENCY_LABELS.CASH}</option>
        </select>
      </div>
      <div className="order-5 xl:order-none flex items-center xl:justify-end">
        <MLabel>Spend</MLabel>
        <MoneyCell value={row.spendCents} onCommit={(v) => set({ spendCents: v })} readOnly={ro} className="xl:text-right" ariaLabel="Spend" />
      </div>
      <div className="order-6 xl:order-none flex items-center xl:justify-end">
        <MLabel>Earned</MLabel>
        {isPoints ? (
          <WholeCell value={row.earned} suffix={pointUnit(api.currency)} onCommit={(v) => set({ earned: v })} readOnly={ro || row.rate <= 0} className="xl:text-right" ariaLabel="Points earned" />
        ) : (
          <MoneyCell value={row.earned} onCommit={(v) => set({ earned: v })} readOnly={ro || row.rate <= 0} className="xl:text-right" ariaLabel="Cash earned" />
        )}
      </div>
      <div className="order-7 col-span-3 xl:col-span-1 xl:order-none text-sm xl:text-right text-text-bright">
        <MLabel>Value</MLabel>{fmtMoney(earnValueCents(row, pointValue))}
      </div>
      <div className="order-2 xl:order-none flex justify-end">
        {!ro && <DeleteButton onClick={() => api.remove("earn", row.id)} label="Delete category" />}
      </div>
    </div>
  );
}

// ---------- Offers ----------

const OFFER_GRID =
  "grid-cols-[minmax(0,1fr)_minmax(0,1fr)_28px] xl:grid-cols-[minmax(0,1fr)_88px_120px_100px_140px_100px_32px]";

const STATUS_CLASS: Record<OfferRow["status"], string> = {
  ACTIVE: "text-accent-yellow",
  EARNED: "text-accent-green",
  EXPIRED: "text-text-muted",
};

export function OffersSection({ year, api }: { year: YearData; api: SectionApi }) {
  const s = yearSummary(year, new Date());
  const earned = year.offers.filter((o) => o.status === "EARNED").length;
  const active = year.offers.filter((o) => o.status === "ACTIVE").length;
  return (
    <SectionCard
      title="Offers"
      summary={<>{earned} earned · <span className="text-text-bright">{fmtMoney(s.offers)}</span>{active > 0 && <> · {active} active</>}</>}
      addLabel="Add offer"
      onAdd={() => api.add("offers")}
      canEdit={api.canEdit}
      footnote="Only earned offers count · offers are not copied to a new year"
    >
      <div className={cn("hidden xl:grid gap-x-3 px-4 py-1.5 border-b border-border", OFFER_GRID)}>
        <span className={colHead}>Offer</span>
        <span className={colHead}>Reward</span>
        <span className={cn(colHead, "text-right")}>Amount</span>
        <span className={colHead}>Status</span>
        <span className={colHead}>Expires</span>
        <span className={cn(colHead, "text-right")}>Cash value</span>
        <span />
      </div>
      {year.offers.length === 0 && <Empty text="No offers yet." />}
      {year.offers.map((o) => <OfferLine key={o.id} offer={o} pointValue={year.pointValueCents} api={api} />)}
      {s.offers > 0 && (
        <div className={cn("grid gap-x-3 px-4 py-2 border-b border-border text-sm font-semibold text-text-bright", OFFER_GRID)}>
          <span className="col-span-2 xl:col-span-5">Earned offers</span>
          <span className="xl:text-right">{fmtMoney(s.offers)}</span>
        </div>
      )}
    </SectionCard>
  );
}

function dateInputValue(d: Date | string | null): string {
  if (!d) return "";
  return new Date(d).toISOString().slice(0, 10);
}

function OfferLine({ offer, pointValue, api }: { offer: OfferRow; pointValue: number; api: SectionApi }) {
  const ro = !api.canEdit;
  const set = (data: Record<string, unknown>) => api.patch("offers", offer.id, data);
  const isPoints = offer.rewardType === "POINTS";
  const value = offerValueCents(offer, pointValue);
  return (
    <div className={cn(rowBase, OFFER_GRID)}>
      <div className="order-1 col-span-2 xl:col-span-1 xl:order-none min-w-0">
        <TextCell value={offer.description} onCommit={(v) => set({ description: v })} readOnly={ro} autoFocus={api.newRowId === offer.id} className="text-text" ariaLabel="Offer" />
      </div>
      <div className="order-3 xl:order-none">
        <select
          className={cn(inlineSelectClass, isPoints ? "text-text-link" : "text-accent-green", "text-xs")}
          value={offer.rewardType}
          disabled={ro}
          // Amount units differ (cents vs points), so reset it when the type flips
          onChange={(e) => set({ rewardType: e.target.value, amount: 0 })}
          aria-label="Reward type"
        >
          <option value="CASH">{CURRENCY_LABELS.CASH}</option>
          <option value="POINTS">{api.currency === "MILES" ? "Miles" : "Points"}</option>
        </select>
      </div>
      <div className="order-4 xl:order-none flex items-center xl:justify-end">
        <MLabel>Amount</MLabel>
        {isPoints ? (
          <WholeCell value={offer.amount} suffix={pointUnit(api.currency)} onCommit={(v) => set({ amount: v })} readOnly={ro} className="xl:text-right" ariaLabel="Points" />
        ) : (
          <MoneyCell value={offer.amount} onCommit={(v) => set({ amount: v })} readOnly={ro} className="xl:text-right" ariaLabel="Cash amount" />
        )}
      </div>
      <div className="order-5 xl:order-none">
        <select className={cn(inlineSelectClass, STATUS_CLASS[offer.status], "text-xs")} value={offer.status} disabled={ro} onChange={(e) => set({ status: e.target.value })} aria-label="Status">
          <option value="ACTIVE">Active</option>
          <option value="EARNED">Earned</option>
          <option value="EXPIRED">Expired</option>
        </select>
      </div>
      <div className="order-6 xl:order-none flex items-center min-w-0">
        <MLabel>Expires</MLabel>
        <input
          type="date"
          className={cn(inlineSelectClass, "text-xs text-text-muted min-w-0 w-full")}
          value={dateInputValue(offer.expiresAt)}
          readOnly={ro}
          onChange={(e) => set({ expiresAt: e.target.value || null })}
          aria-label="Expires"
        />
      </div>
      <div className={cn("order-7 col-span-3 xl:col-span-1 xl:order-none text-sm xl:text-right", value ? "text-text-bright" : "text-text-muted")}>
        <MLabel>Value</MLabel>{offer.status === "EARNED" ? fmtMoney(value) : "not counted"}
      </div>
      <div className="order-2 xl:order-none flex justify-end">
        {!ro && <DeleteButton onClick={() => api.remove("offers", offer.id)} label="Delete offer" />}
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="px-4 py-3 text-sm text-text-muted border-b border-border">{text}</p>;
}

