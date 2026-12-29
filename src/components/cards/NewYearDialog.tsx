"use client";

import { useState } from "react";
import { Check, Copy, Loader2, X } from "lucide-react";
import type { YearData } from "@/lib/cards-math";
import { Modal } from "@/components/ui/Modal";

interface Props {
  cardName: string;
  years: YearData[];
  initialYear: number;
  showPointValue: boolean;
  onCreate: (year: number) => Promise<string | null>;
  onClose: () => void;
}

export function NewYearDialog({ cardName, years, initialYear, showPointValue, onCreate, onClose }: Props) {
  const existing = new Set(years.map((y) => y.year));
  const thisYear = new Date().getFullYear();
  const lo = Math.min(thisYear - 5, ...years.map((y) => y.year - 1));
  const hi = Math.max(thisYear + 1, ...years.map((y) => y.year + 1));
  const options: number[] = [];
  for (let y = hi; y >= lo; y--) if (!existing.has(y)) options.push(y);

  const [year, setYear] = useState(existing.has(initialYear) ? options[0] : initialYear);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Copies come from the closest earlier year
  const source = years.filter((y) => y.year < year).sort((a, b) => b.year - a.year)[0];

  async function create() {
    setSaving(true);
    setError(null);
    const err = await onCreate(year);
    setSaving(false);
    if (err) setError(err);
    else onClose();
  }

  return (
    <Modal title={`Start a year for ${cardName}`} onClose={onClose}>
      <div className="space-y-3">
        <div className="space-y-1">
          <label className="text-xs text-text-muted">Year</label>
          <select className="vscode-input" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {options.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        {source ? (
          <>
            <p className="text-sm text-text-muted">Copies the setup from <span className="text-text-bright font-medium">{source.year}</span>:</p>
            <ul className="space-y-1.5 text-sm">
              <Item ok>{source.fees.length} fee/discount rows <span className="text-text-muted">(edit amounts after)</span></Item>
              <Item ok>{source.benefits.length} benefits <span className="text-text-muted">(usage reset to $0)</span></Item>
              <Item ok>{source.earnRates.length} spend categories <span className="text-text-muted">(spend reset to $0)</span></Item>
              {showPointValue && <Item ok>Point value {source.pointValueCents}¢</Item>}
              <Item>Offers are <b>not</b> copied</Item>
            </ul>
          </>
        ) : (
          <p className="text-sm text-text-muted">No earlier year to copy from, so {year} starts empty.</p>
        )}
        {error && <p className="text-xs text-status-error">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button className="vscode-btn-secondary" onClick={onClose}>Cancel</button>
          <button className="vscode-btn-primary" onClick={create} disabled={saving || !year}>
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
            Start {year}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Item({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      {ok ? <Check className="w-4 h-4 text-accent-green shrink-0 mt-0.5" /> : <X className="w-4 h-4 text-status-error shrink-0 mt-0.5" />}
      <span>{children}</span>
    </li>
  );
}
