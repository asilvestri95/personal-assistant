"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { centsToInput, FREQUENCY_LABELS, parseMoney, type BenefitRow, type Frequency } from "@/lib/cards-math";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

interface Props {
  benefit: BenefitRow;
  onSave: (patch: Partial<Pick<BenefitRow, "name" | "frequency" | "amountCents" | "notExpected">>) => void;
  onDelete: () => void;
  onClose: () => void;
}

// Edit a benefit's name, frequency, per-period amount and "not expected to use" flag
export function BenefitDialog({ benefit, onSave, onDelete, onClose }: Props) {
  const [name, setName] = useState(benefit.name);
  const [frequency, setFrequency] = useState<Frequency>(benefit.frequency);
  const [amount, setAmount] = useState(centsToInput(benefit.amountCents));
  const [notExpected, setNotExpected] = useState(benefit.notExpected ?? false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const cents = parseMoney(amount);
  const clearsUsage = frequency !== benefit.frequency && benefit.usages.length > 0;
  const valid = name.trim().length > 0 && cents !== null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    // Only send what changed
    const patch: Parameters<Props["onSave"]>[0] = {};
    if (name.trim() !== benefit.name) patch.name = name.trim();
    if (frequency !== benefit.frequency) patch.frequency = frequency;
    if (cents !== benefit.amountCents) patch.amountCents = cents!;
    if (notExpected !== (benefit.notExpected ?? false)) patch.notExpected = notExpected;
    if (Object.keys(patch).length) onSave(patch);
    onClose();
  }

  if (confirmDelete) {
    return (
      <ConfirmDialog
        title="Delete Benefit"
        message={<>Delete <span className="font-semibold text-text-bright">{benefit.name}</span> and the usage recorded for it this year?</>}
        confirmLabel="Delete benefit"
        onConfirm={async () => onDelete()}
        onClose={onClose}
      />
    );
  }

  return (
    <Modal title="Edit Benefit" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="block text-xs text-text-muted mb-1">Name</span>
          <input className="vscode-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={200} autoFocus required />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="block text-xs text-text-muted mb-1">Frequency</span>
            <select className="vscode-input" value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
              {Object.entries(FREQUENCY_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="block text-xs text-text-muted mb-1">Amount per period</span>
            <input className="vscode-input" inputMode="decimal" placeholder="$0.00" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
        </div>
        {clearsUsage && (
          <p className="text-xs text-accent-yellow">Changing the frequency clears the usage recorded for this benefit this year.</p>
        )}
        {cents === null && <p className="text-xs text-status-error">Enter an amount like 15.00</p>}
        <label className="flex items-start gap-2 text-sm cursor-pointer select-none">
          <input type="checkbox" className="w-4 h-4 mt-0.5 accent-[#007acc]" checked={notExpected} onChange={(e) => setNotExpected(e.target.checked)} />
          <span>
            Not expected to use
            <span className="block text-xs text-text-muted">Still counted on this card, but not shown on the dashboard as about to expire.</span>
          </span>
        </label>
        <div className="flex items-center gap-2 pt-1">
          <button type="button" className="vscode-btn-danger" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
          <div className="flex gap-2 ml-auto">
            <button type="button" className="vscode-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="vscode-btn-primary" disabled={!valid}>Save</button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
