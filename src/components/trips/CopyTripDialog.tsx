"use client";

import { useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface Props {
  trip: { id: string; name: string };
  onCopied: (newTripId: string) => void;
  onClose: () => void;
}

const OPTIONS = [
  { key: "notes", label: "Trip notes", hint: "Pre-trip and post-trip notes merged into pre-trip notes" },
  { key: "links", label: "Links", hint: undefined },
  { key: "todos", label: "To-dos", hint: "All unchecked, due dates cleared" },
] as const;

type Key = (typeof OPTIONS)[number]["key"];

export function CopyTripDialog({ trip, onCopied, onClose }: Props) {
  const [name, setName] = useState(`${trip.name} (copy)`);
  const [include, setInclude] = useState<Record<Key, boolean>>({ notes: true, links: true, todos: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/trips/${trip.id}/copy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), ...include }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      return setError(data.error ?? "Could not copy the trip");
    }
    onCopied(data.id); // keep the busy state while navigating to the copy
  }

  return (
    <Modal title="Copy Trip" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="block text-xs text-text-muted mb-1">Name for the copy of “{trip.name}”</span>
          <input
            className="vscode-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onFocus={(e) => e.target.select()}
            autoFocus
            required
          />
        </label>
        <p className="text-xs text-text-muted">The copy is yours, starts in Planning and isn&apos;t shared with anyone.</p>

        <div className="space-y-1.5">
          <span className="block text-[10px] uppercase tracking-wide text-text-muted">What to bring over</span>
          <label className="flex items-start gap-2 text-sm text-text-muted">
            <input type="checkbox" checked disabled className="mt-1 accent-accent-blue" />
            <span>
              <span className="text-text">Packing list</span> (always)
              <span className="block text-xs">Items, qty and bags. Gathered, packed and post-trip notes reset; item notes merged.</span>
            </span>
          </label>
          {OPTIONS.map((o) => (
            <label key={o.key} className="flex items-start gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={include[o.key]}
                onChange={(e) => setInclude((v) => ({ ...v, [o.key]: e.target.checked }))}
                className="mt-1 accent-accent-blue"
              />
              <span>
                <span className="text-text">{o.label}</span>
                {o.hint && <span className="block text-xs text-text-muted">{o.hint}</span>}
              </span>
            </label>
          ))}
        </div>

        {error && <p className="text-xs text-status-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="vscode-btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="vscode-btn-primary" disabled={busy || !name.trim()}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
            Copy trip
          </button>
        </div>
      </form>
    </Modal>
  );
}
