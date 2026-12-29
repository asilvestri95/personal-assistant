"use client";

import { useMemo, useState } from "react";
import { ExternalLink, Globe, Pencil, Plus, Search } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { fmtMoney } from "@/lib/cards-math";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DomainDialog, type DomainPayload } from "./DomainDialog";
import { daysUntil, isClosed, RENEWING_SOON_DAYS, STATUS_OPTIONS, statusInfo, type DomainInfo, type DomainStatus } from "./types";

type Filter = "active" | "soon" | "all" | DomainStatus;
type Sort = "renewal" | "name" | "value" | "price";

const ROW_GRID = "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_130px_90px_100px_150px_118px_32px]";

export function DomainsClient({ domains: initial }: { domains: DomainInfo[] }) {
  const [domains, setDomains] = useState(initial);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("active");
  const [sort, setSort] = useState<Sort>("renewal");
  const [editing, setEditing] = useState<{ domain?: DomainInfo } | null>(null);
  const [deleting, setDeleting] = useState<DomainInfo | null>(null);

  const today = new Date();
  const soon = (d: DomainInfo, now = today) => !isClosed(d.status) && d.renewalDate !== null && daysUntil(d.renewalDate, now) <= RENEWING_SOON_DAYS;
  // Totals cover domains still in my control
  const active = domains.filter((d) => !isClosed(d.status));
  const closedCount = domains.length - active.length;

  const registrars = useMemo(() => uniq(domains.map((d) => d.registrar)), [domains]);
  const fieldLabels = useMemo(() => uniq(domains.flatMap((d) => d.customFields.map((f) => f.label))), [domains]);

  const totals = {
    yearly: active.reduce((s, d) => s + (d.yearlyPriceCents ?? 0), 0),
    value: active.reduce((s, d) => s + (d.valueCents ?? 0), 0),
    used: active.filter((d) => d.status === "IN_USE").length,
    soon: active.filter((d) => soon(d)).length,
    overdue: active.filter((d) => d.renewalDate !== null && daysUntil(d.renewalDate, today) < 0).length,
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const now = new Date();
    return domains
      .filter((d) => {
        if (filter === "active" && isClosed(d.status)) return false;
        if (filter === "soon" && !soon(d, now)) return false;
        if (filter !== "all" && filter !== "active" && filter !== "soon" && d.status !== filter) return false;
        if (!q) return true;
        return [d.name, d.registrar ?? "", d.notes ?? "", ...d.customFields.flatMap((f) => [f.label, f.value])].some((s) => s.toLowerCase().includes(q));
      })
      .sort((a, b) => {
        if (sort === "name") return a.name.localeCompare(b.name);
        if (sort === "value") return (b.valueCents ?? -1) - (a.valueCents ?? -1) || a.name.localeCompare(b.name);
        if (sort === "price") return (b.yearlyPriceCents ?? -1) - (a.yearlyPriceCents ?? -1) || a.name.localeCompare(b.name);
        // Soonest renewal first; no date last
        return (a.renewalDate ?? "9999").localeCompare(b.renewalDate ?? "9999") || a.name.localeCompare(b.name);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `soon` only reads `now`
  }, [domains, query, filter, sort]);

  async function save(v: DomainPayload, existing?: DomainInfo) {
    const res = await fetch(existing ? `/api/domains/${existing.id}` : "/api/domains", {
      method: existing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(v),
    });
    const data = await res.json();
    if (!res.ok) return data.error ?? "Could not save domain";
    const row: DomainInfo = {
      ...(existing ?? { role: "OWNER" as const, owner: { name: null, email: "" } }),
      id: data.id,
      name: data.name,
      registrar: data.registrar,
      yearlyPriceCents: data.yearlyPriceCents,
      valueCents: data.valueCents,
      renewalDate: data.renewalDate ? String(data.renewalDate).slice(0, 10) : null,
      status: data.status,
      closedDate: data.closedDate ? String(data.closedDate).slice(0, 10) : null,
      notes: data.notes,
      customFields: data.customFields ?? [],
    };
    setDomains((p) => (existing ? p.map((d) => (d.id === row.id ? row : d)) : [...p, row]));
    setEditing(null);
    return null;
  }

  async function remove(d: DomainInfo) {
    const res = await fetch(`/api/domains/${d.id}`, { method: "DELETE" });
    if (res.ok) setDomains((p) => p.filter((x) => x.id !== d.id));
  }

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-text-bright">Domains</h1>
          <p className="text-sm text-text-muted mt-0.5">
            {active.length} domain{active.length !== 1 ? "s" : ""}
            {closedCount > 0 && ` · ${closedCount} sold or removed`}
          </p>
        </div>
        <button onClick={() => setEditing({})} className="vscode-btn-primary">
          <Plus className="w-4 h-4" />
          Add Domain
        </button>
      </div>

      {domains.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <Globe className="w-12 h-12 text-text-muted/40 mb-4" />
          <p className="text-text-muted font-medium">No domains yet</p>
          <p className="text-text-muted/60 text-sm mt-1">Track what you own, what it costs each year and when it renews</p>
          <button onClick={() => setEditing({})} className="vscode-btn-primary mt-4">
            <Plus className="w-4 h-4" />
            Add Domain
          </button>
        </div>
      ) : (
        <>
          {/* Totals */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-5">
            <Stat label="Yearly cost" value={fmtMoney(totals.yearly)} />
            <Stat label="Value if sold" value={fmtMoney(totals.value)} className="text-accent-green" />
            <Stat label="In use" value={`${totals.used} of ${active.length}`} />
            <Stat
              label={totals.overdue > 0 ? `Renewing soon · ${totals.overdue} past due` : `Renewing in ${RENEWING_SOON_DAYS} days`}
              value={String(totals.soon)}
              className={totals.overdue > 0 ? "text-status-error" : totals.soon > 0 ? "text-accent-yellow" : undefined}
              onClick={totals.soon > 0 ? () => setFilter("soon") : undefined}
            />
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap gap-2 mb-3">
            <div className="relative flex-1 min-w-[12rem]">
              <Search className="w-4 h-4 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input className="vscode-input pl-8" placeholder="Search domains, registrars, notes" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            <select className="vscode-input w-auto" value={filter} onChange={(e) => setFilter(e.target.value as Filter)} aria-label="Filter">
              <option value="active">Active</option>
              <option value="soon">Renewing soon</option>
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              <option value="all">All</option>
            </select>
            <select className="vscode-input w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
              <option value="renewal">Renewal date</option>
              <option value="name">Name</option>
              <option value="value">Value</option>
              <option value="price">Yearly price</option>
            </select>
          </div>

          {/* Table */}
          <div className="card overflow-hidden">
            <div className={cn("hidden md:grid gap-x-3 items-center px-4 py-2 border-b border-border bg-bg-tertiary text-[10px] uppercase tracking-wide text-text-muted/70", ROW_GRID)}>
              <span>Domain</span>
              <span>Registrar</span>
              <span className="text-right">Yearly</span>
              <span className="text-right">Value</span>
              <span>Renews</span>
              <span>Status</span>
              <span />
            </div>
            {visible.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-text-muted">No domains match</p>
            ) : (
              <div className="divide-y divide-border">
                {visible.map((d) => (
                  <DomainRow
                    key={d.id}
                    domain={d}
                    today={today}
                    onEdit={d.role !== "VIEW" ? () => setEditing({ domain: d }) : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {editing && (
        <DomainDialog
          domain={editing.domain}
          registrars={registrars}
          fieldLabels={fieldLabels}
          onSubmit={(v) => save(v, editing.domain)}
          onDelete={editing.domain?.role === "OWNER" ? () => { setDeleting(editing.domain!); setEditing(null); } : undefined}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete Domain"
          message={<>Stop tracking <span className="font-semibold text-text-bright">{deleting.name}</span>? This can&apos;t be undone.</>}
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function DomainRow({
  domain: d, today, onEdit,
}: {
  domain: DomainInfo;
  today: Date;
  onEdit?: () => void;
}) {
  const money = (c: number | null) => (c === null ? "—" : fmtMoney(c));
  const closed = isClosed(d.status);
  return (
    <div
      onClick={onEdit}
      className={cn("grid gap-x-3 gap-y-1 items-center px-4 py-3 group transition-colors", ROW_GRID, onEdit && "cursor-pointer hover:bg-bg-hover", closed && "text-text-muted")}
    >
      {/* Domain */}
      <div className="min-w-0">
        <a
          href={`https://${d.name}`}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={cn("inline-flex items-center gap-1.5 max-w-full text-sm font-medium hover:text-text-accent hover:underline", closed ? "text-text-muted line-through decoration-text-muted/50" : "text-text-bright")}
        >
          <span className="truncate">{d.name}</span>
          <ExternalLink className="w-3 h-3 shrink-0 opacity-50" />
        </a>
        {(d.notes || d.customFields.length > 0) && (
          <p className="text-xs text-text-muted truncate">
            {[d.notes?.split("\n")[0], ...d.customFields.map((f) => (f.label ? `${f.label}: ${f.value}` : f.value))].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>

      {/* Edit (top-right on phones, last column on desktop) */}
      <div className="md:order-last flex justify-end">
        {onEdit && (
          <button
            className="vscode-btn-ghost p-1.5 reveal-on-hover"
            onClick={(e) => { e.stopPropagation(); onEdit(); }}
            title="Edit domain"
            aria-label="Edit domain"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Phone summary line */}
      <div className="md:hidden col-span-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
        {d.registrar && <span>{d.registrar}</span>}
        {d.yearlyPriceCents !== null && <span>{fmtMoney(d.yearlyPriceCents)}/yr</span>}
        {d.valueCents !== null && <span className="text-accent-green">Worth {fmtMoney(d.valueCents)}</span>}
        {closed ? <ClosedOn domain={d} /> : d.renewalDate && <Renewal date={d.renewalDate} today={today} />}
        <StatusBadge status={d.status} />
      </div>

      {/* Desktop columns */}
      <span className="hidden md:block text-sm text-text truncate">{d.registrar ?? <span className="text-text-muted">—</span>}</span>
      <span className="hidden md:block text-sm tabular-nums text-right">{money(d.yearlyPriceCents)}</span>
      <span className={cn("hidden md:block text-sm tabular-nums text-right", d.valueCents !== null && "text-accent-green")}>{money(d.valueCents)}</span>
      <span className="hidden md:block">{closed ? <ClosedOn domain={d} stacked /> : <Renewal date={d.renewalDate} today={today} stacked />}</span>
      <span className="hidden md:block"><StatusBadge status={d.status} /></span>
    </div>
  );
}

function Renewal({ date, today, stacked }: { date: string | null; today: Date; stacked?: boolean }) {
  if (!date) return <span className="text-text-muted text-sm">—</span>;
  const days = daysUntil(date, today);
  const tone = days < 0 ? "text-status-error" : days <= RENEWING_SOON_DAYS ? "text-accent-yellow" : "text-text-muted";
  const rel = days < 0 ? `${-days}d past due` : days === 0 ? "today" : `in ${days}d`;
  return (
    <span className={cn(stacked ? "flex flex-col leading-tight" : "inline-flex gap-1")}>
      <span className={cn(stacked ? "text-sm text-text" : "")}>{formatDate(date)}</span>
      <span className={cn("text-xs", tone)} suppressHydrationWarning>{stacked ? rel : `(${rel})`}</span>
    </span>
  );
}

// Read-only on the list; status is changed in the edit dialog
function StatusBadge({ status }: { status: DomainStatus }) {
  const info = statusInfo(status);
  return <span className={info.badge}>{info.label}</span>;
}

// Replaces the renewal countdown once a domain is sold / removed
function ClosedOn({ domain: d, stacked }: { domain: DomainInfo; stacked?: boolean }) {
  const label = d.status === "SOLD" ? "Sold" : "Removed";
  return (
    <span className={cn(stacked ? "flex flex-col leading-tight" : "inline-flex gap-1", "text-text-muted")}>
      <span className={cn(stacked && "text-sm")}>{d.closedDate ? formatDate(d.closedDate) : "—"}</span>
      <span className="text-xs">{stacked ? `${label.toLowerCase()} date` : `(${label.toLowerCase()})`}</span>
    </span>
  );
}

function Stat({ label, value, className, onClick }: { label: string; value: string; className?: string; onClick?: () => void }) {
  return (
    <div className={cn("card px-3.5 py-2.5", onClick && "cursor-pointer hover:bg-bg-hover")} onClick={onClick}>
      <div className="text-[10px] uppercase tracking-wide text-text-muted truncate">{label}</div>
      <div className={cn("text-lg font-semibold tabular-nums text-text-bright", className)}>{value}</div>
    </div>
  );
}

function uniq(values: (string | null)[]) {
  const seen = new Map<string, string>();
  for (const v of values) if (v && !seen.has(v.toLowerCase())) seen.set(v.toLowerCase(), v);
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}
