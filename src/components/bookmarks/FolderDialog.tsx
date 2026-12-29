"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";

interface Props {
  title: string;
  initial?: string;
  submitLabel: string;
  onSubmit: (name: string) => Promise<string | null>; // returns an error message
  onClose: () => void;
}

export function FolderDialog({ title, initial = "", submitLabel, onSubmit, onClose }: Props) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await onSubmit(name);
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <input className="vscode-input" placeholder="Folder name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoFocus required />
        {error && <p className="text-xs text-status-error">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="vscode-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="vscode-btn-primary" disabled={busy || !name.trim()}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}
