"use client";

import { useState } from "react";
import { ExternalLink, Globe, Link2, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export interface LinkInfo {
  id: string;
  url: string;
  title: string;
  notes: string | null;
  sortOrder: number;
}

interface Props {
  tripId: string;
  preTripNotes: string | null;
  postTripNotes: string | null;
  showPostTripNotes: boolean;
  // Completed trips: pre-trip notes are read-only, matching item notes
  locked: boolean;
  readOnly: boolean;
  links: LinkInfo[];
}

const textareaClass =
  "vscode-input min-h-[8rem] resize-y read-only:cursor-default read-only:focus:border-border read-only:focus:ring-0";

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function NotesTab({ tripId, preTripNotes, postTripNotes, showPostTripNotes, locked, readOnly, links: initialLinks }: Props) {
  const [savedPre, setSavedPre] = useState(preTripNotes ?? "");
  const [savedPost, setSavedPost] = useState(postTripNotes ?? "");
  const [pre, setPre] = useState(savedPre);
  const [post, setPost] = useState(savedPost);
  const [links, setLinks] = useState(initialLinks);
  const [editingLink, setEditingLink] = useState<LinkInfo | null>(null);

  async function saveNotes(field: "preTripNotes" | "postTripNotes", value: string, saved: string) {
    const trimmed = value.trim();
    if (trimmed === saved) return;
    const res = await fetch(`/api/trips/${tripId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: trimmed || null }),
    });
    if (!res.ok) return;
    if (field === "preTripNotes") setSavedPre(trimmed);
    else setSavedPost(trimmed);
  }

  return (
    <div className="space-y-4">
      <div className={cn("grid gap-4", showPostTripNotes && "md:grid-cols-2")}>
        <div className="card">
          <div className="card-header"><span className="text-sm font-medium text-text-bright">Pre-trip notes</span></div>
          <div className="card-body">
            <textarea
              className={textareaClass}
              placeholder="—"
              value={pre}
              readOnly={locked || readOnly}
              onChange={(e) => setPre(e.target.value)}
              onBlur={() => saveNotes("preTripNotes", pre, savedPre)}
              aria-label="Pre-trip notes"
            />
          </div>
        </div>
        {showPostTripNotes && (
          <div className="card">
            <div className="card-header"><span className="text-sm font-medium text-text-bright">Post-trip notes</span></div>
            <div className="card-body">
              <textarea
                className={textareaClass}
                placeholder="—"
                value={post}
                readOnly={readOnly}
                onChange={(e) => setPost(e.target.value)}
                onBlur={() => saveNotes("postTripNotes", post, savedPost)}
                aria-label="Post-trip notes"
              />
            </div>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-header">
          <span className="flex items-center gap-2 text-sm font-medium text-text-bright">
            <Link2 className="w-4 h-4" />
            Links
            {links.length > 0 && <span className="badge-gray">{links.length}</span>}
          </span>
        </div>
        {links.length === 0 && readOnly && <p className="px-4 py-6 text-center text-sm text-text-muted">No links saved for this trip.</p>}
        <div className="divide-y divide-border">
          {links.map((l) => (
            <LinkRow key={l.id} link={l} readOnly={readOnly} onEdit={() => setEditingLink(l)} />
          ))}
        </div>
        {!readOnly && (
          <AddLinkForm
            tripId={tripId}
            nextSortOrder={links.length ? Math.max(...links.map((l) => l.sortOrder)) + 1 : 0}
            onAdded={(l) => setLinks((prev) => [...prev, l])}
            hasLinks={links.length > 0}
          />
        )}
      </div>

      {editingLink && (
        <EditLinkDialog
          tripId={tripId}
          link={editingLink}
          onSaved={(l) => setLinks((prev) => prev.map((x) => (x.id === l.id ? l : x)))}
          onDeleted={(id) => setLinks((prev) => prev.filter((x) => x.id !== id))}
          onClose={() => setEditingLink(null)}
        />
      )}
    </div>
  );
}

function LinkRow({ link, readOnly, onEdit }: { link: LinkInfo; readOnly: boolean; onEdit: () => void }) {
  const [iconFailed, setIconFailed] = useState(false);
  return (
    <div className="flex items-start gap-3 px-4 py-2.5 group hover:bg-bg-hover/50 transition-colors">
      <div className="w-5 h-5 mt-0.5 shrink-0 flex items-center justify-center">
        {iconFailed ? (
          <Globe className="w-4 h-4 text-text-muted" />
        ) : (
          // Served by the linked site itself; falls back to a globe
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${new URL(link.url).origin}/favicon.ico`} alt="" className="w-4 h-4" loading="lazy" referrerPolicy="no-referrer" onError={() => setIconFailed(true)} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <a href={link.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-sm text-text-bright hover:text-text-accent hover:underline min-w-0" title={link.url}>
          <span className="truncate">{link.title}</span>
          <ExternalLink className="w-3 h-3 shrink-0 text-text-muted" />
        </a>
        <div className="text-xs text-text-muted truncate">
          {hostOf(link.url)}
          {link.notes && <> · {link.notes}</>}
        </div>
      </div>
      {!readOnly && (
        <button onClick={onEdit} className="reveal-on-hover vscode-btn-ghost p-1 shrink-0" title="Edit link" aria-label={`Edit ${link.title}`}>
          <Pencil className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

function AddLinkForm({ tripId, nextSortOrder, onAdded, hasLinks }: { tripId: string; nextSortOrder: number; onAdded: (l: LinkInfo) => void; hasLinks: boolean }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/trips/${tripId}/links`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, title, sortOrder: nextSortOrder }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Could not add the link");
    onAdded(data);
    setUrl("");
    setTitle("");
  }

  return (
    <form onSubmit={add} className={cn("px-4 py-3 space-y-1", hasLinks && "border-t border-border")}>
      <div className="flex flex-wrap gap-2">
        <input className="vscode-input flex-[2] min-w-[12rem]" placeholder="Paste a link…" value={url} onChange={(e) => setUrl(e.target.value)} required aria-label="Link URL" />
        <input className="vscode-input flex-1 min-w-[8rem]" placeholder="Title (optional)" value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Link title" />
        <button type="submit" className="vscode-btn-primary" disabled={busy || !url.trim()}>
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          Add
        </button>
      </div>
      {error && <p className="text-xs text-status-error">{error}</p>}
    </form>
  );
}

function EditLinkDialog({ tripId, link, onSaved, onDeleted, onClose }: {
  tripId: string;
  link: LinkInfo;
  onSaved: (l: LinkInfo) => void;
  onDeleted: (id: string) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState({ url: link.url, title: link.title, notes: link.notes ?? "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const endpoint = `/api/trips/${tripId}/links/${link.id}`;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch(endpoint, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: form.url, title: form.title, notes: form.notes.trim() || null }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(data.error ?? "Could not save the link");
    onSaved(data);
    onClose();
  }

  async function remove() {
    const res = await fetch(endpoint, { method: "DELETE" });
    if (!res.ok) return "Could not delete the link";
    onDeleted(link.id);
    onClose();
  }

  return (
    <Modal title="Edit Link" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <label className="block">
          <span className="block text-xs text-text-muted mb-1">Link</span>
          <input className="vscode-input" value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} required autoFocus />
        </label>
        <label className="block">
          <span className="block text-xs text-text-muted mb-1">Title</span>
          <input className="vscode-input" placeholder="Defaults to the site name" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
        </label>
        <label className="block">
          <span className="block text-xs text-text-muted mb-1">Note</span>
          <input className="vscode-input" placeholder="—" value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
        </label>
        {error && <p className="text-xs text-status-error">{error}</p>}
        <div className="flex items-center gap-2 pt-1">
          <button type="button" className="vscode-btn-ghost hover:text-status-error mr-auto" onClick={() => setConfirmDelete(true)}>
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
          <button type="button" className="vscode-btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="vscode-btn-primary" disabled={busy || !form.url.trim()}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            Save
          </button>
        </div>
      </form>
      {confirmDelete && (
        <ConfirmDialog
          title="Delete Link"
          message={<>Delete <span className="font-semibold text-text-bright">{link.title}</span> from this trip?</>}
          confirmLabel="Delete link"
          onConfirm={remove}
          onClose={() => setConfirmDelete(false)}
        />
      )}
    </Modal>
  );
}
