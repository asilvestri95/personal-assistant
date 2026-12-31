"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Plus, Plane, MapPin, Calendar, Loader2, Copy, Trash2, Settings, Users, Eye, ListTodo } from "lucide-react";
import { CopyTripDialog } from "./CopyTripDialog";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { cn, formatDate } from "@/lib/utils";
import { statusInfo, type TripRole } from "./types";

export interface TripRow {
  id: string;
  name: string;
  destination: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string;
  role: TripRole;
  owner: string;
  ownerEmail: string;
  gathered: number;
  packed: number;
  total: number;
  openTodos: number;
}

export function TripsClient({ trips: initial }: { trips: TripRow[] }) {
  const router = useRouter();
  const [trips, setTrips] = useState(initial);
  const [showNew, setShowNew] = useState(false);
  const [copying, setCopying] = useState<TripRow | null>(null);
  const [deleting, setDeleting] = useState<TripRow | null>(null);
  const sharedCount = trips.filter((t) => t.role !== "OWNER").length;

  async function deleteTrip(trip: TripRow) {
    const res = await fetch(`/api/trips/${trip.id}`, { method: "DELETE" });
    if (!res.ok) return "Could not delete the trip";
    setTrips((prev) => prev.filter((t) => t.id !== trip.id));
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-lg font-semibold text-text-bright">Trips</h1>
          <p className="text-sm text-text-muted mt-0.5">
            {trips.length} trip{trips.length !== 1 ? "s" : ""}
            {sharedCount > 0 && ` · ${sharedCount} shared with you`}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/trips/defaults" className="vscode-btn-secondary">
            <Settings className="w-4 h-4" />
            Defaults
          </Link>
          <button onClick={() => setShowNew(true)} className="vscode-btn-primary">
            <Plus className="w-4 h-4" />
            New Trip
          </button>
        </div>
      </div>

      {trips.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <Plane className="w-12 h-12 text-text-muted/40 mb-4" />
          <p className="text-text-muted font-medium">No trips yet</p>
          <p className="text-text-muted/60 text-sm mt-1">Create your first trip to start a packing list</p>
          <button onClick={() => setShowNew(true)} className="vscode-btn-primary mt-4">
            <Plus className="w-4 h-4" />
            New Trip
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          {trips.map((trip) => {
            const packedPct = trip.total > 0 ? Math.round((trip.packed / trip.total) * 100) : 0;
            const status = statusInfo(trip.status);
            const shared = trip.role !== "OWNER";

            return (
              <div key={trip.id} className="card hover:border-border-focus/50 transition-colors group">
                <div className="flex items-center gap-2 sm:gap-4 px-4 py-3">
                  <Link href={`/trips/${trip.id}`} className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {shared && (
                        <Users className="w-3.5 h-3.5 text-accent-purple shrink-0" aria-label="Shared with you" />
                      )}
                      <span className="text-sm font-medium text-text-bright truncate">{trip.name}</span>
                      <span className={cn("badge", status.badge)}>{status.label}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-text-muted">
                      {shared && (
                        <span className="flex items-center gap-1 text-accent-purple" title={trip.ownerEmail}>
                          {trip.role === "VIEW" && <Eye className="w-3 h-3" />}
                          Shared by {trip.owner} · {trip.role === "EDIT" ? "can edit" : "view only"}
                        </span>
                      )}
                      {trip.destination && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          {trip.destination}
                        </span>
                      )}
                      {trip.startDate && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(trip.startDate)}
                          {trip.endDate && ` – ${formatDate(trip.endDate)}`}
                        </span>
                      )}
                      <span>
                        {trip.total} items · <span className="text-accent-green">{trip.gathered} gathered</span> · <span className="text-accent-blue">{trip.packed} packed</span>
                      </span>
                      {trip.openTodos > 0 && (
                        <span className="flex items-center gap-1">
                          <ListTodo className="w-3 h-3" />
                          {trip.openTodos} to-do{trip.openTodos !== 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    {trip.total > 0 && (
                      <div className="mt-2 h-1 bg-bg-tertiary rounded-full overflow-hidden">
                        <div className="h-full bg-accent-green rounded-full transition-all" style={{ width: `${packedPct}%` }} />
                      </div>
                    )}
                  </Link>

                  <div className="flex items-center gap-1 shrink-0 reveal-on-hover">
                    <button onClick={() => setCopying(trip)} className="vscode-btn-ghost p-1.5" title="Copy trip">
                      <Copy className="w-4 h-4" />
                    </button>
                    {!shared && (
                      <button onClick={() => setDeleting(trip)} className="vscode-btn-ghost p-1.5 hover:text-status-error" title="Delete trip">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showNew && <NewTripDialog onCreated={(id) => router.push(`/trips/${id}/packing`)} onClose={() => setShowNew(false)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete Trip"
          message={<>Delete <span className="font-semibold text-text-bright">{deleting.name}</span> with its packing list, notes, links and to-dos? This can&apos;t be undone.</>}
          confirmLabel="Delete trip"
          onConfirm={() => deleteTrip(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
      {copying && (
        <CopyTripDialog trip={copying} onCopied={(id) => router.push(`/trips/${id}`)} onClose={() => setCopying(null)} />
      )}
    </div>
  );
}

function NewTripDialog({ onCreated, onClose }: { onCreated: (id: string) => void; onClose: () => void }) {
  const [form, setForm] = useState({ name: "", destination: "", startDate: "", endDate: "", fromDefaults: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      return setError(data.error ?? "Could not create the trip");
    }
    onCreated(data.id);
  }

  return (
    <Modal title="New Trip" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <div className="space-y-1">
          <label className="text-xs text-text-muted">Trip Name *</label>
          <input className="vscode-input" placeholder="Weekend in NYC" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required autoFocus />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-text-muted">Destination</label>
          <input className="vscode-input" placeholder="New York, NY" value={form.destination} onChange={(e) => setForm((f) => ({ ...f, destination: e.target.value }))} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="text-xs text-text-muted">Start Date</label>
            <input type="date" className="vscode-input" value={form.startDate} onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))} />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-text-muted">End Date</label>
            <input type="date" className="vscode-input" value={form.endDate} onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
          <input type="checkbox" checked={form.fromDefaults} onChange={(e) => setForm((f) => ({ ...f, fromDefaults: e.target.checked }))} className="accent-accent-blue" />
          Start packing list from my default items
        </label>
        {error && <p className="text-xs text-status-error">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="vscode-btn-secondary">Cancel</button>
          <button type="submit" disabled={busy || !form.name.trim()} className="vscode-btn-primary">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Create
          </button>
        </div>
      </form>
    </Modal>
  );
}
