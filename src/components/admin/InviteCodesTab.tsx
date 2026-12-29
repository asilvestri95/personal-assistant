"use client";

import { useState } from "react";
import { Check, Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export type InviteRow = {
  id: string;
  code: string;
  createdAt: Date | string;
  expiresAt: Date | string | null;
  usedAt: Date | string | null;
  usedBy: string | null;
  usedByUser: { name: string | null; email: string } | null;
  creator: { name: string | null; email: string };
};

// Phones: code, status, actions / expires, created. md+: one table row.
const GRID = "grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_150px_110px_64px]";

const inlineInput =
  "w-full min-w-0 bg-transparent rounded px-1 py-0.5 -mx-1 border border-transparent hover:border-border " +
  "focus:border-border-focus focus:bg-bg-tertiary focus:outline-none transition-colors";

function toDateInput(d: Date | string | null) {
  return d ? new Date(d).toISOString().slice(0, 10) : "";
}

function status(c: InviteRow) {
  if (c.usedBy) return { label: "Used", className: "badge-gray" };
  if (c.expiresAt && new Date(c.expiresAt) < new Date()) return { label: "Expired", className: "badge-yellow" };
  return { label: "Available", className: "badge-green" };
}

export function InviteCodesTab({ codes: initial }: { codes: InviteRow[] }) {
  const [codes, setCodes] = useState(initial);
  const [form, setForm] = useState({ code: "", expiresAt: "" });
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<InviteRow | null>(null);

  const available = codes.filter((c) => status(c).label === "Available").length;

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    const res = await fetch("/api/admin/invite-codes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: form.code.trim(), expiresAt: form.expiresAt || null }),
    });
    const data = await res.json();
    setAdding(false);
    if (!res.ok) return setError(data.error ?? "Could not add code.");
    setCodes((prev) => [data, ...prev]);
    setForm({ code: "", expiresAt: "" });
  }

  // Returns an error message, or null on success
  async function update(c: InviteRow, patch: { code?: string; expiresAt?: string | null }) {
    const res = await fetch(`/api/admin/invite-codes/${c.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) return (data.error as string) ?? "Could not save.";
    setCodes((prev) => prev.map((x) => (x.id === c.id ? { ...data, usedByUser: x.usedByUser } : x)));
    return null;
  }

  async function remove(c: InviteRow) {
    const res = await fetch(`/api/admin/invite-codes/${c.id}`, { method: "DELETE" });
    if (res.ok) setCodes((prev) => prev.filter((x) => x.id !== c.id));
  }

  return (
    <div>
      <p className="text-sm text-text-muted mb-4">
        New users need an unused, unexpired code to register. Each code works once.
      </p>

      {/* Add form */}
      <div className="card mb-6">
        <div className="card-header">
          <span className="text-sm font-medium text-text-bright">Add Invite Code</span>
        </div>
        <div className="card-body space-y-2">
          <form onSubmit={handleAdd} className="flex flex-wrap items-end gap-2">
            <div className="space-y-1 flex-1 min-w-[12rem]">
              <label className="text-xs text-text-muted">Code</label>
              <input
                className="vscode-input font-mono uppercase placeholder:normal-case placeholder:font-sans"
                placeholder="Leave blank to generate"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
              />
            </div>
            <div className="space-y-1 w-full sm:w-44">
              <label className="text-xs text-text-muted">Expires (optional)</label>
              <input type="date" className="vscode-input" value={form.expiresAt} onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))} />
            </div>
            <button type="submit" disabled={adding} className="vscode-btn-primary shrink-0">
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Add
            </button>
          </form>
          {error && <p className="text-xs text-status-error">{error}</p>}
        </div>
      </div>

      {/* Codes */}
      <div className="card overflow-hidden">
        <div className="card-header">
          <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">Invite Codes</span>
          <span className="text-xs text-text-muted">{available} available · {codes.length} total</span>
        </div>
        <div className={cn("hidden md:grid items-center gap-2 px-4 py-1.5 border-b border-border bg-bg-secondary", GRID)}>
          <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Code</span>
          <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Status</span>
          <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Expires</span>
          <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Created</span>
          <span />
        </div>
        {codes.length === 0 ? (
          <p className="px-4 py-6 text-sm text-text-muted text-center">No invite codes yet.</p>
        ) : (
          <div className="divide-y divide-border">
            {codes.map((c) => (
              <CodeRow key={c.id} code={c} onUpdate={update} onDelete={() => setDeleting(c)} />
            ))}
          </div>
        )}
      </div>

      {deleting && (
        <ConfirmDialog
          title="Delete Invite Code"
          message={
            deleting.usedBy ? (
              <>Delete <span className="font-mono text-text-bright">{deleting.code}</span>? It has already been used; the account that used it isn&apos;t affected.</>
            ) : (
              <>Delete <span className="font-mono text-text-bright">{deleting.code}</span>? Anyone holding it won&apos;t be able to register with it.</>
            )
          }
          confirmLabel="Delete code"
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function CodeRow({
  code: c, onUpdate, onDelete,
}: {
  code: InviteRow;
  onUpdate: (c: InviteRow, patch: { code?: string; expiresAt?: string | null }) => Promise<string | null>;
  onDelete: () => void;
}) {
  const [draft, setDraft] = useState(c.code);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const used = !!c.usedBy;
  const st = status(c);

  async function saveCode() {
    const next = draft.trim().toUpperCase();
    if (!next || next === c.code) {
      setDraft(c.code);
      setError(null);
      return;
    }
    const err = await onUpdate(c, { code: next });
    setError(err);
    setDraft(err ? c.code : next);
  }

  async function saveExpiry(value: string) {
    setError(await onUpdate(c, { expiresAt: value || null }));
  }

  function copy() {
    navigator.clipboard.writeText(c.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="px-4 py-2 group hover:bg-bg-hover transition-colors">
      <div className={cn("grid items-center gap-x-2 gap-y-1", GRID)}>
        <div className="order-1 md:order-none flex items-center gap-1 min-w-0">
          {used ? (
            <span className="font-mono text-sm text-text-muted truncate">{c.code}</span>
          ) : (
            <input
              className={cn(inlineInput, "font-mono text-sm text-text uppercase")}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={saveCode}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
                if (e.key === "Escape") {
                  setDraft(c.code);
                  requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
                }
              }}
              aria-label="Invite code"
            />
          )}
          <button onClick={copy} className="vscode-btn-ghost p-1 shrink-0" title="Copy code" aria-label="Copy code">
            {copied ? <Check className="w-3.5 h-3.5 text-accent-green" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="order-2 md:order-none flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
          <span className={st.className}>{st.label}</span>
          {used && (
            <span className="hidden md:inline text-xs text-text-muted truncate" title={c.usedByUser?.email}>
              {c.usedByUser ? c.usedByUser.name || c.usedByUser.email : "deleted user"}
              {c.usedAt && ` · ${formatDate(c.usedAt)}`}
            </span>
          )}
        </div>

        <div className="order-4 md:order-none col-span-2 md:col-span-1 flex items-center gap-1.5 text-xs text-text-muted">
          <span className="md:hidden">Expires</span>
          {used ? (
            <span>{c.expiresAt ? formatDate(c.expiresAt) : "Never"}</span>
          ) : (
            <input
              type="date"
              className={cn(inlineInput, "text-xs text-text-muted w-auto")}
              value={toDateInput(c.expiresAt)}
              onChange={(e) => saveExpiry(e.target.value)}
              aria-label="Expires"
              title="Clear to never expire"
            />
          )}
          {!used && !c.expiresAt && <span className="text-text-muted/60">Never</span>}
        </div>

        <span className="order-5 md:order-none text-xs text-text-muted" title={`Created by ${c.creator.name || c.creator.email}`}>
          <span className="md:hidden">Created </span>{formatDate(c.createdAt)}
        </span>

        <div className="order-3 md:order-none flex justify-end reveal-on-hover">
          <button onClick={onDelete} className="vscode-btn-ghost p-1 hover:text-status-error" title="Delete code" aria-label="Delete code">
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
      {used && (
        <p className="md:hidden text-xs text-text-muted mt-0.5">
          Used by {c.usedByUser ? c.usedByUser.name || c.usedByUser.email : "a deleted user"}
          {c.usedAt && ` · ${formatDate(c.usedAt)}`}
        </p>
      )}
      {error && <p className="text-xs text-status-error mt-1">{error}</p>}
    </div>
  );
}
