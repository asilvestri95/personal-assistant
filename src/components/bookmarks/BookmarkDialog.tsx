"use client";

import { useState } from "react";
import { Check, Loader2, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Modal } from "@/components/ui/Modal";
import { PRESET_TAGS, tagClass, type BookmarkInfo, type FolderInfo } from "./types";

export interface BookmarkValues {
  folderId: string;
  url: string;
  title: string;
  notes: string;
  tags: string[];
}

interface Props {
  mode: "create" | "edit";
  initial: BookmarkValues;
  folders: FolderInfo[]; // folders the user can add to
  knownTags: string[];
  onSubmit: (v: BookmarkValues) => Promise<string | null>; // returns an error message
  onDelete?: () => void;
  onClose: () => void;
}

export function BookmarkDialog({ mode, initial, folders, knownTags, onSubmit, onDelete, onClose }: Props) {
  const [v, setV] = useState(initial);
  const [newTag, setNewTag] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Presets first, then tags already used anywhere, then any just typed here
  const options = dedupe([...PRESET_TAGS, ...knownTags, ...v.tags]);
  const has = (t: string) => v.tags.some((x) => x.toLowerCase() === t.toLowerCase());

  function toggle(tag: string) {
    setV((p) => ({ ...p, tags: has(tag) ? p.tags.filter((x) => x.toLowerCase() !== tag.toLowerCase()) : [...p.tags, tag] }));
  }

  function addTag() {
    const t = newTag.trim();
    if (t && !has(t)) setV((p) => ({ ...p, tags: [...p.tags, t] }));
    setNewTag("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const err = await onSubmit(v);
    setBusy(false);
    if (err) setError(err);
  }

  return (
    <Modal title={mode === "create" ? "New Bookmark" : "Edit Bookmark"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Link">
          <input
            className="vscode-input"
            type="text"
            inputMode="url"
            placeholder="https://example.com/article"
            value={v.url}
            onChange={(e) => setV({ ...v, url: e.target.value })}
            autoFocus={mode === "create"}
            required
          />
        </Field>
        <Field label="Title">
          <input className="vscode-input" placeholder="Defaults to the site name" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />
        </Field>
        <Field label="Folder">
          <select className="vscode-input" value={v.folderId} onChange={(e) => setV({ ...v, folderId: e.target.value })}>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}{f.role !== "OWNER" ? ` (shared by ${f.owner.name || f.owner.email})` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Tags" group>
          <div className="flex flex-wrap gap-1.5">
            {options.map((t) => {
              const on = has(t);
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => toggle(t)}
                  className={cn("inline-flex items-center gap-1 transition-opacity", tagClass(t), !on && "opacity-40 hover:opacity-70")}
                  aria-pressed={on}
                >
                  {on && <Check className="w-3 h-3" />}
                  {t}
                </button>
              );
            })}
          </div>
          <div className="flex gap-2 mt-2">
            <input
              className="vscode-input"
              placeholder="Add a tag"
              value={newTag}
              maxLength={40}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addTag();
                }
              }}
            />
            <button type="button" className="vscode-btn-secondary" onClick={addTag} disabled={!newTag.trim()} aria-label="Add tag">
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </Field>
        <Field label="Notes">
          <textarea className="vscode-input min-h-[72px] resize-y" placeholder="Why you saved it…" value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />
        </Field>

        {error && <p className="text-xs text-status-error">{error}</p>}

        <div className="flex items-center gap-2 pt-1">
          {onDelete && (
            <button type="button" className="vscode-btn-danger" onClick={onDelete}>
              <Trash2 className="w-4 h-4" />
              Delete
            </button>
          )}
          <div className="flex gap-2 ml-auto">
            <button type="button" className="vscode-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="vscode-btn-primary" disabled={busy || !v.folderId}>
              {busy && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "create" ? "Save" : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

// `group` renders a div: a <label> around several buttons would forward clicks to the first one
function Field({ label, group, children }: { label: string; group?: boolean; children: React.ReactNode }) {
  const Tag = group ? "div" : "label";
  return (
    <Tag className="block">
      <span className="block text-xs text-text-muted mb-1">{label}</span>
      {children}
    </Tag>
  );
}

function dedupe(tags: string[]) {
  const seen = new Set<string>();
  return tags.filter((t) => (seen.has(t.toLowerCase()) ? false : (seen.add(t.toLowerCase()), true)));
}

export function toValues(b: BookmarkInfo): BookmarkValues {
  return { folderId: b.folderId, url: b.url, title: b.title, notes: b.notes ?? "", tags: b.tags };
}
