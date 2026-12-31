"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft, Check, X, Pencil, MapPin, Calendar, Share2, Copy, Users, Eye,
  LayoutDashboard, NotebookPen, Package, ListTodo,
} from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { ShareDialog, type ShareInfo } from "@/components/ui/ShareDialog";
import { CopyTripDialog } from "./CopyTripDialog";
import { STATUS_OPTIONS, statusInfo, ymd, type TripRole, type TripStatus } from "./types";

export interface TripHeaderData {
  id: string;
  name: string;
  destination: string | null;
  startDate: string | null; // YYYY-MM-DD
  endDate: string | null;
  status: TripStatus;
  owner: string;
}

interface Props {
  trip: TripHeaderData;
  role: TripRole;
  shares: ShareInfo[]; // owner only; empty for others
}

const TABS = [
  { href: "", label: "Overview", icon: LayoutDashboard },
  { href: "/notes", label: "Notes", icon: NotebookPen },
  { href: "/packing", label: "Packing", icon: Package },
  { href: "/todos", label: "To-dos", icon: ListTodo },
];

export function TripHeader({ trip: initial, role, shares: initialShares }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [trip, setTrip] = useState(initial);
  const [shares, setShares] = useState(initialShares);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showCopy, setShowCopy] = useState(false);

  const isOwner = role === "OWNER";
  const canEdit = role !== "VIEW";
  const base = `/trips/${trip.id}`;
  const status = statusInfo(trip.status);

  async function save() {
    setSaving(true);
    const res = await fetch(`/api/trips/${trip.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.name,
        destination: form.destination || null,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
        status: form.status,
      }),
    });
    setSaving(false);
    if (!res.ok) return;
    const data = await res.json();
    setTrip((t) => ({ ...t, ...data, startDate: ymd(data.startDate), endDate: ymd(data.endDate) }));
    setEditing(false);
    // Status drives the tabs (Completed lock, post-trip notes), so re-render them
    router.refresh();
  }

  function startEdit() {
    setForm(trip);
    setEditing(true);
  }

  return (
    <div className="border-b border-border bg-bg-secondary px-3 md:px-6 pt-3 shrink-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Link href="/trips" className="vscode-btn-ghost p-1" aria-label="Back to trips">
          <ChevronLeft className="w-4 h-4" />
        </Link>

        {editing ? (
          <div className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3 flex-wrap">
            <input className="vscode-input w-full sm:w-52" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Trip name" autoFocus />
            <input className="vscode-input w-full sm:w-40" value={form.destination ?? ""} onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))} placeholder="Destination" />
            <label className="w-full sm:w-auto flex items-center gap-2">
              <span className="sm:hidden w-10 shrink-0 text-xs text-text-muted">Start</span>
              <input type="date" className="vscode-input flex-1 min-w-0 sm:flex-none sm:w-36" value={form.startDate ?? ""} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
            </label>
            <span className="hidden sm:inline text-text-muted text-xs">to</span>
            <label className="w-full sm:w-auto flex items-center gap-2">
              <span className="sm:hidden w-10 shrink-0 text-xs text-text-muted">End</span>
              <input type="date" className="vscode-input flex-1 min-w-0 sm:flex-none sm:w-36" value={form.endDate ?? ""} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
            </label>
            <select className="vscode-input w-full sm:w-32" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as TripStatus }))}>
              {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <div className="w-full sm:w-auto flex items-center gap-2">
              <button onClick={save} disabled={saving || !form.name.trim()} className="vscode-btn-primary"><Check className="w-4 h-4" /> Save</button>
              <button onClick={() => setEditing(false)} className="vscode-btn-secondary" title="Cancel">
                <X className="w-4 h-4" />
                <span className="sm:hidden">Cancel</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold text-text-bright truncate">{trip.name}</h1>
                <span className={cn("text-xs font-medium", status.text)}>{status.label}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted mt-0.5">
                {trip.destination && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{trip.destination}</span>}
                {trip.startDate && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{formatDate(trip.startDate)}{trip.endDate && ` – ${formatDate(trip.endDate)}`}</span>}
                {!isOwner && (
                  <span className="flex items-center gap-1 text-accent-purple">
                    {canEdit ? <Users className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    Shared by {trip.owner} · {canEdit ? "can edit" : "view only"}
                  </span>
                )}
              </div>
            </div>
            {canEdit && (
              <button onClick={startEdit} className="vscode-btn-ghost p-1 shrink-0" title="Edit trip details">
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        <div className={cn("flex items-center gap-1 shrink-0", editing && "hidden sm:flex")}>
          {isOwner && (
            <button onClick={() => setShowShare(true)} className="vscode-btn-secondary text-xs" title="Share">
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share</span>
              {shares.length > 0 && <span className="badge-gray">{shares.length}</span>}
            </button>
          )}
          <button onClick={() => setShowCopy(true)} className="vscode-btn-ghost p-1.5" title="Copy trip">
            <Copy className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <nav className="flex gap-1 mt-2 -mb-px overflow-x-auto" aria-label="Trip sections">
        {TABS.map((t) => {
          const href = base + t.href;
          const active = pathname === href;
          const Icon = t.icon;
          return (
            <Link
              key={t.label}
              href={href}
              className={cn(
                "flex items-center gap-1.5 px-3 py-2 text-sm border-b-2 whitespace-nowrap transition-colors",
                active ? "border-accent-blue text-text-bright" : "border-transparent text-text-muted hover:text-text"
              )}
              aria-current={active ? "page" : undefined}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </Link>
          );
        })}
      </nav>

      {showShare && (
        <ShareDialog
          title={`Share “${trip.name}”`}
          note="Shared trips appear on the other person's Trips page. Editors can change everything on every tab; only you can delete or share the trip."
          endpoint={`/api/trips/${trip.id}/shares`}
          shares={shares}
          onChange={setShares}
          onClose={() => setShowShare(false)}
        />
      )}
      {showCopy && (
        <CopyTripDialog trip={trip} onCopied={(id) => router.push(`/trips/${id}`)} onClose={() => setShowCopy(false)} />
      )}
    </div>
  );
}
