"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { centsToInput, fmtMoney, parseMoney, periodName, type BenefitRow } from "@/lib/cards-math";
import { Modal } from "@/components/ui/Modal";

interface Props {
  benefit: BenefitRow;
  period: number;
  year: number;
  onSave: (amountCents: number) => Promise<void>;
  onClose: () => void;
}

export function UsageDialog({ benefit, period, year, onSave, onClose }: Props) {
  const current = benefit.usages.find((u) => u.period === period)?.amountCents ?? 0;
  const [value, setValue] = useState(centsToInput(current));
  const [saving, setSaving] = useState(false);
  const parsed = parseMoney(value);
  const invalid = parsed === null || parsed > benefit.amountCents;

  async function save(cents: number) {
    setSaving(true);
    await onSave(cents);
    setSaving(false);
    onClose();
  }

  return (
    <Modal title="Record usage" onClose={onClose}>
      <form
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid) save(parsed!);
        }}
      >
        <div>
          <div className="text-sm text-text-bright">{benefit.name} · {periodName(benefit.frequency, period, year)}</div>
          <div className="text-xs text-text-muted mt-0.5">{fmtMoney(benefit.amountCents)} available this period</div>
        </div>
        <div className="space-y-1">
          <label className="text-xs text-text-muted">Amount used</label>
          <input className="vscode-input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} autoFocus onFocus={(e) => e.currentTarget.select()} />
          {invalid && <p className="text-xs text-status-error">Enter an amount from $0 to {fmtMoney(benefit.amountCents)}.</p>}
        </div>
        <button type="button" className="vscode-btn-secondary" onClick={() => setValue(centsToInput(benefit.amountCents))}>
          <Check className="w-4 h-4" />
          Mark fully used
        </button>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button type="button" className="vscode-btn-ghost" disabled={saving || current === 0} onClick={() => save(0)}>Clear</button>
          <div className="flex gap-2 ml-auto">
            <button type="button" className="vscode-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="vscode-btn-primary" disabled={saving || invalid}>
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
