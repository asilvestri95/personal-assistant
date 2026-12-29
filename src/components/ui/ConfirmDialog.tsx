"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Trash2, X } from "lucide-react";

interface Props {
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  icon?: React.ReactNode; // defaults to a trash can
  // Return an error message to keep the dialog open and show it
  onConfirm: () => Promise<void | string | null>;
  onClose: () => void;
}

// Destructive-action confirmation popup
export function ConfirmDialog({ title, message, confirmLabel = "Delete", icon, onConfirm, onClose }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !busy) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    const err = await onConfirm();
    setBusy(false);
    if (err) return setError(err);
    onClose();
  }

  return createPortal(
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => !busy && onClose()}>
      <div className="card w-full max-w-md" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-modal="true">
        <div className="card-header">
          <span className="text-sm font-medium text-text-bright">{title}</span>
          <button onClick={onClose} disabled={busy} className="vscode-btn-ghost p-1" aria-label="Close">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="card-body space-y-4">
          <div className="text-sm text-text">{message}</div>
          {error && <p className="text-xs text-status-error">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={busy} className="vscode-btn-secondary">Cancel</button>
            <button type="button" onClick={handleConfirm} disabled={busy} className="vscode-btn-danger" autoFocus>
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : icon ?? <Trash2 className="w-4 h-4" />}
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
