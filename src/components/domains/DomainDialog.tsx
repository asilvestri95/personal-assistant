"use client";

import { useState } from "react";
import { Loader2, Plus, Trash2, X } from "lucide-react";
import { centsToInput, parseMoney } from "@/lib/cards-math";
import { Modal } from "@/components/ui/Modal";
import { isClosed, STATUS_OPTIONS, type CustomField, type DomainInfo, type DomainStatus } from "./types";

export interface DomainPayload {
  name: string;
  registrar: string | null;
  yearlyPriceCents: number | null;
  valueCents: number | null;
  renewalDate: string | null;
  status: DomainStatus;
  closedDate: string | null;
  notes: string | null;
  customFields: CustomField[];
}

interface Props {
  domain?: DomainInfo; // edit when set
  registrars: string[];
  fieldLabels: string[];
  onSubmit: (v: DomainPayload) => Promise<string | null>; // returns an error message
  onDelete?: () => void;
  onClose: () => void;
}

export function DomainDialog({ domain, registrars, fieldLabels, onSubmit, onDelete, onClose }: Props) {
  const [name, setName] = useState(domain?.name ?? "");
  const [registrar, setRegistrar] = useState(domain?.registrar ?? "");
  const [price, setPrice] = useState(domain?.yearlyPriceCents != null ? centsToInput(domain.yearlyPriceCents) : "");
  const [value, setValue] = useState(domain?.valueCents != null ? centsToInput(domain.valueCents) : "");
  const [renewal, setRenewal] = useState(domain?.renewalDate ?? "");
  const [status, setStatus] = useState<DomainStatus>(domain?.status ?? "NOT_USED");
  const [closedDate, setClosedDate] = useState(domain?.closedDate ?? "");
  const [notes, setNotes] = useState(domain?.notes ?? "");
  const [fields, setFields] = useState<CustomField[]>(domain?.customFields ?? []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function money(raw: string, label: string): number | null | string {
    if (!raw.trim()) return null;
    const cents = parseMoney(raw);
    return cents === null ? `${label} must be an amount like 12.99` : cents;
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const yearly = money(price, "Yearly price");
    const sale = money(value, "Value if sold");
    if (typeof yearly === "string") return setError(yearly);
    if (typeof sale === "string") return setError(sale);
    setBusy(true);
    setError(null);
    const err = await onSubmit({
      name,
      registrar: registrar.trim() || null,
      yearlyPriceCents: yearly,
      valueCents: sale,
      renewalDate: renewal || null,
      status,
      closedDate: isClosed(status) ? closedDate || null : null,
      notes: notes.trim() || null,
      customFields: fields.map((f) => ({ label: f.label.trim(), value: f.value.trim() })).filter((f) => f.label || f.value),
    });
    setBusy(false);
    if (err) setError(err);
  }

  const setField = (i: number, patch: Partial<CustomField>) => setFields((p) => p.map((f, j) => (j === i ? { ...f, ...patch } : f)));

  return (
    <Modal title={domain ? "Edit Domain" : "Add Domain"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Domain name">
          <input className="vscode-input" placeholder="example.com" value={name} onChange={(e) => setName(e.target.value)} autoFocus={!domain} required />
        </Field>
        <Field label="Registrar">
          <input className="vscode-input" list="registrar-options" placeholder="e.g. Cloudflare, Namecheap" value={registrar} onChange={(e) => setRegistrar(e.target.value)} maxLength={100} />
          <datalist id="registrar-options">
            {registrars.map((r) => <option key={r} value={r} />)}
          </datalist>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Yearly price">
            <input className="vscode-input" inputMode="decimal" placeholder="$0.00" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label="Value if sold">
            <input className="vscode-input" inputMode="decimal" placeholder="$0.00" value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            <select
              className="vscode-input"
              value={status}
              onChange={(e) => {
                const next = e.target.value as DomainStatus;
                setStatus(next);
                if (isClosed(next) && !closedDate) setClosedDate(localToday());
              }}
            >
              {STATUS_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          {isClosed(status) ? (
            <Field label="Closed date">
              <input className="vscode-input" type="date" value={closedDate} onChange={(e) => setClosedDate(e.target.value)} title="When the domain was no longer in your control" />
            </Field>
          ) : (
            <Field label="Renewal date">
              <input className="vscode-input" type="date" value={renewal} onChange={(e) => setRenewal(e.target.value)} />
            </Field>
          )}
        </div>
        {isClosed(status) && (
          <Field label="Renewal date">
            <input className="vscode-input" type="date" value={renewal} onChange={(e) => setRenewal(e.target.value)} />
          </Field>
        )}
        <Field label="Notes">
          <textarea className="vscode-input min-h-[72px] resize-y" placeholder="What it's for, DNS host, buyer interest…" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>

        {/* User-defined extra data */}
        <div>
          <span className="block text-xs text-text-muted mb-1">Custom fields</span>
          <datalist id="field-label-options">
            {fieldLabels.map((l) => <option key={l} value={l} />)}
          </datalist>
          {fields.map((f, i) => (
            <div key={i} className="flex gap-2 mb-2">
              <input className="vscode-input w-2/5" list="field-label-options" placeholder="Label" value={f.label} maxLength={60} onChange={(e) => setField(i, { label: e.target.value })} aria-label="Field label" />
              <input className="vscode-input flex-1" placeholder="Value" value={f.value} maxLength={1000} onChange={(e) => setField(i, { value: e.target.value })} aria-label="Field value" />
              <button type="button" className="vscode-btn-ghost p-1.5 hover:text-status-error" onClick={() => setFields((p) => p.filter((_, j) => j !== i))} aria-label="Remove field">
                <X className="w-4 h-4" />
              </button>
            </div>
          ))}
          <button type="button" className="vscode-btn-ghost px-2 text-xs" onClick={() => setFields((p) => [...p, { label: "", value: "" }])} disabled={fields.length >= 30}>
            <Plus className="w-3.5 h-3.5" />
            Add field
          </button>
        </div>

        {error && <p className="text-xs text-status-error">{error}</p>}

        <div className="flex items-center gap-2 pt-1">
          {onDelete && (
            <button type="button" className="vscode-btn-danger" onClick={onDelete}>
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          )}
          <div className="flex gap-2 ml-auto">
            <button type="button" className="vscode-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="vscode-btn-primary" disabled={busy || !name.trim()}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {domain ? "Save changes" : "Add domain"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs text-text-muted mb-1">{label}</span>
      {children}
    </label>
  );
}

// Today in the viewer's time zone as YYYY-MM-DD
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
