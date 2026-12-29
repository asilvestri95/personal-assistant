"use client";

import { useState } from "react";
import { Check, Loader2, Plus } from "lucide-react";
import { CURRENCY_LABELS, type Currency } from "@/lib/cards-math";
import { Modal } from "@/components/ui/Modal";

export interface CardFormValues {
  name: string;
  issuer: string;
  last4: string;
  rewardCurrency: Currency;
  pointValueCents: number;
  year: number;
}

interface Props {
  mode: "create" | "edit";
  initial?: Partial<CardFormValues>;
  onSubmit: (values: CardFormValues) => Promise<string | null>;
  onClose: () => void;
}

export function CardFormDialog({ mode, initial, onSubmit, onClose }: Props) {
  const thisYear = new Date().getFullYear();
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    issuer: initial?.issuer ?? "",
    last4: initial?.last4 ?? "",
    rewardCurrency: initial?.rewardCurrency ?? ("POINTS" as Currency),
    pointValue: String(initial?.pointValueCents ?? 1),
    year: initial?.year ?? thisYear,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form, v: string | number) => setForm((f) => ({ ...f, [k]: v }));
  // Point value is only asked for when creating a points/miles card (later it's edited per year)
  const showPointValue = mode === "create" && form.rewardCurrency !== "CASH";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const isCash = form.rewardCurrency === "CASH";
    // Cash cards have no point valuation; keep the 1¢ default in case points rows are added later
    const pointValueCents = isCash ? 1 : parseFloat(form.pointValue);
    if (form.last4 && !/^\d{4}$/.test(form.last4)) return setError("Last 4 must be 4 digits.");
    if (mode === "create" && (isNaN(pointValueCents) || pointValueCents < 0)) return setError("Point value must be a number.");
    setSaving(true);
    setError(null);
    const err = await onSubmit({ ...form, pointValueCents });
    setSaving(false);
    if (err) setError(err);
  }

  return (
    <Modal title={mode === "create" ? "New Credit Card" : "Edit Card"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="space-y-1">
          <label className="text-xs text-text-muted">Card name *</label>
          <input className="vscode-input" placeholder="Travel Premium" value={form.name} onChange={(e) => set("name", e.target.value)} required autoFocus />
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_90px] gap-3">
          <div className="space-y-1">
            <label className="text-xs text-text-muted">Issuer</label>
            <input className="vscode-input" placeholder="Sample Bank" value={form.issuer} onChange={(e) => set("issuer", e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-text-muted">Last 4</label>
            <input className="vscode-input" placeholder="4321" inputMode="numeric" maxLength={4} value={form.last4} onChange={(e) => set("last4", e.target.value.replace(/\D/g, ""))} />
          </div>
        </div>
        <div className={showPointValue ? "grid grid-cols-[minmax(0,1fr)_110px] gap-3" : ""}>
          <div className="space-y-1">
            <label className="text-xs text-text-muted">Rewards currency</label>
            <select className="vscode-input" value={form.rewardCurrency} onChange={(e) => set("rewardCurrency", e.target.value)}>
              {(Object.keys(CURRENCY_LABELS) as Currency[]).map((c) => <option key={c} value={c}>{CURRENCY_LABELS[c]}</option>)}
            </select>
          </div>
          {showPointValue && (
            <div className="space-y-1">
              <label className="text-xs text-text-muted">{form.rewardCurrency === "MILES" ? "Mile" : "Point"} value (¢)</label>
              <input className="vscode-input" inputMode="decimal" value={form.pointValue} onChange={(e) => set("pointValue", e.target.value)} />
            </div>
          )}
        </div>
        {mode === "create" && (
          <div className="space-y-1">
            <label className="text-xs text-text-muted">Start tracking year</label>
            <select className="vscode-input" value={form.year} onChange={(e) => set("year", Number(e.target.value))}>
              {[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        )}
        <p className="text-xs text-text-muted">Never enter a full card number. Only the last 4 digits are stored.</p>
        {error && <p className="text-xs text-status-error">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="vscode-btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="vscode-btn-primary">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : mode === "create" ? <Plus className="w-4 h-4" /> : <Check className="w-4 h-4" />}
            {mode === "create" ? "Create" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
