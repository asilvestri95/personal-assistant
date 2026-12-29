"use client";

import { useState } from "react";
import { Loader2, Users, X } from "lucide-react";
import { Modal } from "./Modal";

export interface ShareInfo {
  id: string;
  permission: "VIEW" | "EDIT";
  user: { id: string; name: string | null; email: string };
}

interface Props {
  title: string;
  note: string;
  // Collection endpoint: POST here, PATCH/DELETE at `${endpoint}/${shareId}`
  endpoint: string;
  shares: ShareInfo[];
  onChange: (shares: ShareInfo[]) => void;
  onClose: () => void;
}

// Share with registered users by email, as view-only or editor
export function ShareDialog({ title, note, endpoint, shares, onChange, onClose }: Props) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<"VIEW" | "EDIT">("VIEW");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, permission }),
    });
    const data = await res.json();
    setAdding(false);
    if (!res.ok) return setError(data.error ?? "Could not share");
    onChange([...shares.filter((s) => s.id !== data.id), data]);
    setEmail("");
  }

  async function setShare(share: ShareInfo, next: "VIEW" | "EDIT") {
    const res = await fetch(`${endpoint}/${share.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ permission: next }),
    });
    if (res.ok) onChange(shares.map((s) => (s.id === share.id ? { ...s, permission: next } : s)));
  }

  async function remove(share: ShareInfo) {
    const res = await fetch(`${endpoint}/${share.id}`, { method: "DELETE" });
    if (res.ok) onChange(shares.filter((s) => s.id !== share.id));
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-text-muted">{note} Only registered users can be added.</p>
        <form onSubmit={add} className="flex flex-wrap gap-2">
          <input className="vscode-input flex-1 min-w-[10rem]" type="email" placeholder="user@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <select className="vscode-input w-auto" value={permission} onChange={(e) => setPermission(e.target.value as "VIEW" | "EDIT")}>
            <option value="VIEW">Can view</option>
            <option value="EDIT">Can edit</option>
          </select>
          <button type="submit" className="vscode-btn-primary" disabled={adding}>
            {adding && <Loader2 className="w-4 h-4 animate-spin" />}
            Add
          </button>
        </form>
        {error && <p className="text-xs text-status-error">{error}</p>}
        {shares.length > 0 && (
          <div>
            {shares.map((s) => (
              <div key={s.id} className="flex items-center gap-2 py-2 border-t border-border text-sm">
                <Users className="w-3.5 h-3.5 text-accent-purple shrink-0" />
                <span className="flex-1 min-w-0 truncate" title={s.user.email}>
                  {s.user.name ? <>{s.user.name} <span className="text-text-muted">· {s.user.email}</span></> : s.user.email}
                </span>
                <select className="vscode-input w-auto py-0.5 text-xs" value={s.permission} onChange={(e) => setShare(s, e.target.value as "VIEW" | "EDIT")} aria-label="Permission">
                  <option value="VIEW">Can view</option>
                  <option value="EDIT">Can edit</option>
                </select>
                <button className="vscode-btn-ghost p-1 hover:text-status-error" onClick={() => remove(s)} title="Remove access" aria-label="Remove access">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end pt-1">
          <button className="vscode-btn-secondary" onClick={onClose}>Done</button>
        </div>
      </div>
    </Modal>
  );
}
