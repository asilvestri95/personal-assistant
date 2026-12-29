"use client";

import { useState } from "react";
import { Check, Loader2, Plus } from "lucide-react";
import { Modal } from "./Modal";

export interface CardFormValues {
  name: string;
  issuer: string;
  last4: string;
  pointsName: string;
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
    pointsName: initial?.pointsName ?? "",
    pointValue: String(initial?.pointValueCents ?? 1),
    year: initial?.year ?? thisYear,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form, v: string | number) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const pointValueCents = parseFloat(form.pointValue);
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
        <div className={mode === "create" ? "grid grid-cols-[minmax(0,1fr)_110px] gap-3" : ""}>
          <div className="space-y-1">
            <label className="text-xs text-text-muted">Rewards currency</label>
            <input className="vscode-input" placeholder="Rewards points (blank for cash back)" value={form.pointsName} onChange={(e) => set("pointsName", e.target.value)} />
          </div>
          {mode === "create" && (
            <div className="space-y-1">
              <label className="text-xs text-text-muted">Point value (¢)</label>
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
