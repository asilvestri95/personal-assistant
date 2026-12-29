"use client";

import { useState } from "react";
import {
  Plus, Loader2, Trash2, ShieldCheck, Shield, KeyRound, Copy, Check, X,
} from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

type SafeUser = {
  id: string;
  name: string | null;
  email: string;
  isAdmin: boolean;
  createdAt: Date;
};

interface Props {
  users: SafeUser[];
  currentUserId: string;
}

// Phones: name, role, actions / email. md+: one table row.
const GRID = "grid-cols-[minmax(0,1fr)_auto_auto] md:grid-cols-[1fr_1fr_90px_110px_76px]";

export function AdminClient({ users: initial, currentUserId }: Props) {
  const [users, setUsers] = useState(initial);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", isAdmin: false });
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<{ action: "role" | "reset" | "delete"; user: SafeUser } | null>(null);
  const [revealed, setRevealed] = useState<{ email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setFormError(null);
    const res = await fetch("/api/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password.trim() || undefined,
        isAdmin: form.isAdmin,
      }),
    });
    const data = await res.json();
    setCreating(false);
    if (res.ok) {
      setUsers((prev) => [...prev, data.user].sort((a, b) => a.email.localeCompare(b.email)));
      setShowAdd(false);
      setForm({ name: "", email: "", password: "", isAdmin: false });
      if (data.generatedPassword) {
        setRevealed({ email: data.user.email, password: data.generatedPassword });
      }
    } else {
      setFormError(data.error || "Failed to create user.");
    }
  }

  // Each action runs from the in-app confirm dialog; a returned string is shown there as the error
  async function toggleAdmin(user: SafeUser) {
    const res = await fetch(`/api/admin/users/${user.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAdmin: !user.isAdmin }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.error || "Failed to update user.";
    setUsers((prev) => prev.map((u) => (u.id === user.id ? data : u)));
  }

  async function resetPassword(user: SafeUser) {
    const res = await fetch(`/api/admin/users/${user.id}/reset-password`, { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.error || "Failed to reset password.";
    setRevealed({ email: user.email, password: data.password });
  }

  async function deleteUser(user: SafeUser) {
    const res = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return data.error || "Failed to delete user.";
    setUsers((prev) => prev.filter((u) => u.id !== user.id));
  }

  function copyPassword() {
    if (!revealed) return;
    navigator.clipboard.writeText(revealed.password);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-sm text-text-muted">{users.length} user{users.length !== 1 ? "s" : ""}</p>
        </div>
        <button
          onClick={() => { setShowAdd(true); setFormError(null); }}
          className="vscode-btn-primary"
        >
          <Plus className="w-4 h-4" />
          Add User
        </button>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className={cn("hidden md:grid items-center gap-2 px-4 py-1.5 border-b border-border bg-bg-secondary", GRID)}>
          <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Name</span>
          <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Email</span>
          <span className="text-[10px] uppercase tracking-wide text-text-muted/60 text-center">Role</span>
          <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Joined</span>
          <span />
        </div>

        <div className="divide-y divide-border">
          {users.map((user) => {
            const isSelf = user.id === currentUserId;
            return (
              <div
                key={user.id}
                className={cn("grid items-center gap-x-2 gap-y-0.5 px-4 py-2 group hover:bg-bg-hover transition-colors", GRID)}
              >
                <span className="order-1 md:order-none text-sm text-text truncate">
                  {user.name || <span className="text-text-muted/50">—</span>}
                </span>
                <span className="order-4 md:order-none col-span-3 md:col-span-1 text-xs text-text-muted truncate">{user.email}</span>

                <button
                  onClick={() => setConfirming({ action: "role", user })}
                  disabled={isSelf}
                  title={isSelf ? "You can't change your own admin status" : user.isAdmin ? "Remove admin access" : "Make admin"}
                  className="order-2 md:order-none flex justify-center disabled:cursor-not-allowed"
                >
                  {user.isAdmin ? (
                    <span className="badge-green flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> Admin</span>
                  ) : (
                    <span className="badge-gray flex items-center gap-1"><Shield className="w-3 h-3" /> User</span>
                  )}
                </button>

                <span className="hidden md:block text-xs text-text-muted">{formatDate(user.createdAt)}</span>

                <div className="order-3 md:order-none flex items-center justify-end gap-1 reveal-on-hover">
                  <button
                    onClick={() => setConfirming({ action: "reset", user })}
                    className="vscode-btn-ghost p-1"
                    title="Reset password"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setConfirming({ action: "delete", user })}
                    disabled={isSelf}
                    className="vscode-btn-ghost p-1 hover:text-status-error"
                    title={isSelf ? "You can't delete your own account" : "Delete user"}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Action confirmations */}
      {confirming?.action === "role" && (
        <ConfirmDialog
          title={confirming.user.isAdmin ? "Remove Admin Access" : "Grant Admin Access"}
          message={
            confirming.user.isAdmin ? (
              <><span className="font-semibold text-text-bright">{confirming.user.email}</span> will no longer be able to open the Admin page.</>
            ) : (
              <>Make <span className="font-semibold text-text-bright">{confirming.user.email}</span> an admin? They&apos;ll be able to manage users and invite codes.</>
            )
          }
          confirmLabel={confirming.user.isAdmin ? "Remove admin" : "Make admin"}
          icon={confirming.user.isAdmin ? <Shield className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
          onConfirm={() => toggleAdmin(confirming.user)}
          onClose={() => setConfirming(null)}
        />
      )}
      {confirming?.action === "reset" && (
        <ConfirmDialog
          title="Reset Password"
          message={<>Reset the password for <span className="font-semibold text-text-bright">{confirming.user.email}</span>? Their current password will stop working and a new one will be shown once.</>}
          confirmLabel="Reset password"
          icon={<KeyRound className="w-4 h-4" />}
          onConfirm={() => resetPassword(confirming.user)}
          onClose={() => setConfirming(null)}
        />
      )}
      {confirming?.action === "delete" && (
        <ConfirmDialog
          title="Delete User"
          message={<>Delete <span className="font-semibold text-text-bright">{confirming.user.email}</span>? This also deletes all of their packing lists, credit cards, bookmarks and domains, and can&apos;t be undone.</>}
          confirmLabel="Delete user"
          onConfirm={() => deleteUser(confirming.user)}
          onClose={() => setConfirming(null)}
        />
      )}

      {/* Add user modal */}
      {showAdd && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md max-h-[90dvh] overflow-y-auto">
            <div className="card-header">
              <span className="text-sm font-medium text-text-bright">Add User</span>
              <button onClick={() => setShowAdd(false)} className="vscode-btn-ghost text-xs">Cancel</button>
            </div>
            <div className="card-body">
              <form onSubmit={handleAdd} className="space-y-3">
                {formError && <p className="text-xs text-status-error">{formError}</p>}
                <div className="space-y-1">
                  <label className="text-xs text-text-muted">Name *</label>
                  <input
                    className="vscode-input"
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    required
                    autoFocus
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-text-muted">Email *</label>
                  <input
                    type="email"
                    className="vscode-input"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-text-muted">Password</label>
                  <input
                    className="vscode-input"
                    placeholder="Leave blank to auto-generate"
                    value={form.password}
                    onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isAdmin}
                    onChange={(e) => setForm((f) => ({ ...f, isAdmin: e.target.checked }))}
                    className="accent-accent-blue"
                  />
                  Grant admin access
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowAdd(false)} className="vscode-btn-secondary">Cancel</button>
                  <button type="submit" disabled={creating} className="vscode-btn-primary">
                    {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    Create
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Revealed password modal */}
      {revealed && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="card w-full max-w-md max-h-[90dvh] overflow-y-auto">
            <div className="card-header">
              <span className="text-sm font-medium text-text-bright truncate">Password for {revealed.email}</span>
              <button onClick={() => setRevealed(null)} className="vscode-btn-ghost p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="card-body space-y-3">
              <p className="text-xs text-text-muted">Save this now — it will not be shown again.</p>
              <div className="flex items-center gap-2">
                <input className="vscode-input flex-1 text-xs font-mono" value={revealed.password} readOnly />
                <button onClick={copyPassword} className="vscode-btn-secondary shrink-0">
                  {copied ? <Check className="w-4 h-4 text-accent-green" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              <div className="flex justify-end pt-1">
                <button onClick={() => setRevealed(null)} className="vscode-btn-primary">Done</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
