"use client";

import { useState } from "react";
import { Copy, Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface Props {
  list: { id: string; name: string };
  onCopied: (newListId: string) => void;
  onClose: () => void;
}

// In-app replacement for the browser prompt when copying a packing list
export function CopyListDialog({ list, onCopied, onClose }: Props) {
  const [name, setName] = useState(`${list.name} (copy)`);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/packing/lists/${list.id}/copy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      return setError(data.error ?? "Could not copy the list");
    }
    onCopied(data.id); // keep the busy state while navigating to the copy
  }

  return (
    <Modal title="Copy List" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="block text-xs text-text-muted mb-1">Name for the copy of “{list.name}”</span>
          <input
            className="vscode-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onFocus={(e) => e.target.select()}
            autoFocus
            required
          />
        </label>
        <p className="text-xs text-text-muted">
          Items and pre-trip notes are copied. The copy starts in Planning with gathered, packed and post-trip notes cleared.
        </p>
        {error && <p className="text-xs text-status-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="vscode-btn-secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="vscode-btn-primary" disabled={busy || !name.trim()}>
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
            Copy list
          </button>
        </div>
      </form>
    </Modal>
  );
}
