"use client";

import { useEffect, useMemo, useState } from "react";
import { Bookmark, Check, Copy, Folder, FolderPlus, Globe, Library, Pencil, Plus, Search, Share2, Trash2, Users, X } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ShareDialog } from "@/components/ui/ShareDialog";
import { BookmarkDialog, toValues, type BookmarkValues } from "./BookmarkDialog";
import { FolderDialog } from "./FolderDialog";
import { hostOf, ownerLabel, tagClass, type BookmarkInfo, type FolderInfo } from "./types";

type Sort = "newest" | "oldest" | "title";
type Dialog =
  | { kind: "new-folder" }
  | { kind: "rename-folder"; folder: FolderInfo }
  | { kind: "delete-folder"; folder: FolderInfo }
  | { kind: "share-folder"; folder: FolderInfo }
  | { kind: "new-bookmark" }
  | { kind: "edit-bookmark"; bookmark: BookmarkInfo }
  | { kind: "delete-bookmark"; bookmark: BookmarkInfo };

const ALL = "all";

interface Props {
  folders: FolderInfo[];
  bookmarks: BookmarkInfo[];
  initialFolder: string | null;
}

export function BookmarksClient({ folders: initialFolders, bookmarks: initialBookmarks, initialFolder }: Props) {
  const [folders, setFolders] = useState(initialFolders);
  const [bookmarks, setBookmarks] = useState(initialBookmarks);
  const [active, setActive] = useState(initialFolders.some((f) => f.id === initialFolder) ? initialFolder! : ALL);
  const [query, setQuery] = useState("");
  const [tag, setTag] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("newest");
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const mine = folders.filter((f) => f.role === "OWNER");
  const shared = folders.filter((f) => f.role !== "OWNER");
  const editable = folders.filter((f) => f.role !== "VIEW");
  const folderById = useMemo(() => new Map(folders.map((f) => [f.id, f])), [folders]);
  const activeFolder = active === ALL ? null : folderById.get(active) ?? null;

  // Keep ?folder= in the URL so reloads and links land on the same folder
  useEffect(() => {
    const url = active === ALL ? "/bookmarks" : `/bookmarks?folder=${active}`;
    window.history.replaceState(null, "", url);
  }, [active]);

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const b of bookmarks) m.set(b.folderId, (m.get(b.folderId) ?? 0) + 1);
    return m;
  }, [bookmarks]);

  const inFolder = useMemo(
    () => (activeFolder ? bookmarks.filter((b) => b.folderId === activeFolder.id) : bookmarks),
    [bookmarks, activeFolder]
  );

  // Tags present in the current folder, most used first
  const folderTags = useMemo(() => {
    const m = new Map<string, { name: string; n: number }>();
    for (const b of inFolder) for (const t of b.tags) {
      const k = t.toLowerCase();
      m.set(k, { name: m.get(k)?.name ?? t, n: (m.get(k)?.n ?? 0) + 1 });
    }
    return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  }, [inFolder]);

  const allTags = useMemo(() => [...new Set(bookmarks.flatMap((b) => b.tags))].sort((a, b) => a.localeCompare(b)), [bookmarks]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = inFolder.filter(
      (b) =>
        (!tag || b.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) &&
        (!q || [b.title, b.url, b.notes ?? "", ...b.tags].some((s) => s.toLowerCase().includes(q)))
    );
    return list.sort((a, b) =>
      sort === "title" ? a.title.localeCompare(b.title) : sort === "oldest" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)
    );
  }, [inFolder, query, tag, sort]);

  function select(id: string) {
    setActive(id);
    setTag(null);
  }

  // ── Folder actions ──────────────────────────────────────────────────────────
  async function createFolder(name: string) {
    const res = await fetch("/api/bookmark-folders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) return data.error ?? "Could not create folder";
    const folder: FolderInfo = { id: data.id, name: data.name, role: "OWNER", owner: { name: null, email: "" }, shares: [] };
    setFolders((p) => [...p, folder].sort((a, b) => a.name.localeCompare(b.name)));
    select(folder.id);
    setDialog(null);
    return null;
  }

  async function renameFolder(folder: FolderInfo, name: string) {
    const res = await fetch(`/api/bookmark-folders/${folder.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (!res.ok) return data.error ?? "Could not rename folder";
    setFolders((p) => p.map((f) => (f.id === folder.id ? { ...f, name: data.name } : f)).sort((a, b) => a.name.localeCompare(b.name)));
    setDialog(null);
    return null;
  }

  async function deleteFolder(folder: FolderInfo) {
    const res = await fetch(`/api/bookmark-folders/${folder.id}`, { method: "DELETE" });
    if (!res.ok) return;
    setFolders((p) => p.filter((f) => f.id !== folder.id));
    setBookmarks((p) => p.filter((b) => b.folderId !== folder.id));
    if (active === folder.id) select(ALL);
  }

  // ── Bookmark actions ────────────────────────────────────────────────────────
  async function saveBookmark(v: BookmarkValues, existing?: BookmarkInfo) {
    const body = { folderId: v.folderId, url: v.url, title: v.title, notes: v.notes || null, tags: v.tags };
    const res = await fetch(existing ? `/api/bookmarks/${existing.id}` : "/api/bookmarks", {
      method: existing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return data.error ?? "Could not save bookmark";
    const row: BookmarkInfo = {
      id: data.id, folderId: data.folderId, url: data.url, title: data.title, notes: data.notes, tags: data.tags, createdAt: data.createdAt,
    };
    setBookmarks((p) => (existing ? p.map((b) => (b.id === row.id ? row : b)) : [row, ...p]));
    setDialog(null);
    return null;
  }

  async function deleteBookmark(b: BookmarkInfo) {
    const res = await fetch(`/api/bookmarks/${b.id}`, { method: "DELETE" });
    if (res.ok) setBookmarks((p) => p.filter((x) => x.id !== b.id));
  }

  const canAddHere = activeFolder ? activeFolder.role !== "VIEW" : editable.length > 0;
  const defaultFolder = activeFolder && activeFolder.role !== "VIEW" ? activeFolder.id : editable[0]?.id ?? "";

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-lg font-semibold text-text-bright">Bookmarks</h1>
          <p className="text-sm text-text-muted mt-0.5">
            {bookmarks.length} link{bookmarks.length !== 1 ? "s" : ""} in {folders.length} folder{folders.length !== 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setDialog({ kind: "new-folder" })} className="vscode-btn-secondary">
            <FolderPlus className="w-4 h-4" />
            <span className="hidden sm:inline">New Folder</span>
          </button>
          <button onClick={() => setDialog({ kind: "new-bookmark" })} className="vscode-btn-primary" disabled={!canAddHere}>
            <Plus className="w-4 h-4" />
            New Bookmark
          </button>
        </div>
      </div>

      {folders.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <Bookmark className="w-12 h-12 text-text-muted/40 mb-4" />
          <p className="text-text-muted font-medium">No folders yet</p>
          <p className="text-text-muted/60 text-sm mt-1">Bookmarks live in folders. Create one to start saving links.</p>
          <button onClick={() => setDialog({ kind: "new-folder" })} className="vscode-btn-primary mt-4">
            <FolderPlus className="w-4 h-4" />
            New Folder
          </button>
        </div>
      ) : (
        <div className="md:grid md:grid-cols-[220px_minmax(0,1fr)] md:gap-5">
          {/* Folder pane (desktop) */}
          <nav className="hidden md:block card py-2 self-start">
            <FolderLink icon={<Library className="w-4 h-4" />} label="All bookmarks" count={bookmarks.length} active={active === ALL} onClick={() => select(ALL)} />
            <PaneHeading>My folders</PaneHeading>
            {mine.length === 0 && <p className="px-4 py-1 text-xs text-text-muted/70">None yet</p>}
            {mine.map((f) => (
              <FolderLink
                key={f.id}
                icon={<Folder className="w-4 h-4" />}
                label={f.name}
                count={counts.get(f.id) ?? 0}
                active={active === f.id}
                onClick={() => select(f.id)}
                badge={f.shares.length > 0 ? <Share2 className="w-3 h-3 text-accent-purple" aria-label="Shared" /> : null}
              />
            ))}
            {shared.length > 0 && (
              <>
                <PaneHeading>Shared with me</PaneHeading>
                {shared.map((f) => (
                  <FolderLink
                    key={f.id}
                    icon={<Users className="w-4 h-4 text-accent-purple" />}
                    label={f.name}
                    sub={ownerLabel(f.owner)}
                    count={counts.get(f.id) ?? 0}
                    active={active === f.id}
                    onClick={() => select(f.id)}
                  />
                ))}
              </>
            )}
          </nav>

          {/* Folder picker (phone) */}
          <select className="vscode-input md:hidden mb-3" value={active} onChange={(e) => select(e.target.value)} aria-label="Folder">
            <option value={ALL}>All bookmarks ({bookmarks.length})</option>
            {mine.length > 0 && (
              <optgroup label="My folders">
                {mine.map((f) => <option key={f.id} value={f.id}>{f.name} ({counts.get(f.id) ?? 0})</option>)}
              </optgroup>
            )}
            {shared.length > 0 && (
              <optgroup label="Shared with me">
                {shared.map((f) => <option key={f.id} value={f.id}>{f.name} · {ownerLabel(f.owner)} ({counts.get(f.id) ?? 0})</option>)}
              </optgroup>
            )}
          </select>

          <div className="min-w-0">
            {/* Folder title + actions */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <div className="min-w-0 mr-auto">
                <h2 className="text-sm font-semibold text-text-bright flex items-center gap-2 truncate">
                  {activeFolder ? activeFolder.name : "All bookmarks"}
                </h2>
                {activeFolder && activeFolder.role !== "OWNER" && (
                  <p className="text-xs text-accent-purple" title={activeFolder.owner.email}>
                    Shared by {ownerLabel(activeFolder.owner)} · {activeFolder.role === "EDIT" ? "can edit" : "view only"}
                  </p>
                )}
                {activeFolder && activeFolder.role === "OWNER" && activeFolder.shares.length > 0 && (
                  <p className="text-xs text-text-muted">
                    Shared with {activeFolder.shares.length} user{activeFolder.shares.length !== 1 ? "s" : ""}
                  </p>
                )}
              </div>
              {activeFolder?.role === "OWNER" && (
                <div className="flex items-center gap-1">
                  <button className="vscode-btn-ghost px-2" onClick={() => setDialog({ kind: "share-folder", folder: activeFolder })}>
                    <Share2 className="w-4 h-4" />
                    Share
                  </button>
                  <button className="vscode-btn-ghost p-1.5" onClick={() => setDialog({ kind: "rename-folder", folder: activeFolder })} title="Rename folder" aria-label="Rename folder">
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button className="vscode-btn-ghost p-1.5 hover:text-status-error" onClick={() => setDialog({ kind: "delete-folder", folder: activeFolder })} title="Delete folder" aria-label="Delete folder">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Search + sort */}
            <div className="flex gap-2 mb-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input className="vscode-input pl-8" placeholder="Search titles, links, notes" value={query} onChange={(e) => setQuery(e.target.value)} />
              </div>
              <select className="vscode-input w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
                <option value="newest">Newest</option>
                <option value="oldest">Oldest</option>
                <option value="title">Title A–Z</option>
              </select>
            </div>

            {/* Tag filter */}
            {folderTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mb-3">
                {folderTags.map(({ name, n }) => {
                  const on = tag?.toLowerCase() === name.toLowerCase();
                  return (
                    <button
                      key={name}
                      onClick={() => setTag(on ? null : name)}
                      className={cn(tagClass(name), "gap-1 transition-opacity", tag && !on && "opacity-40 hover:opacity-70", on && "ring-1 ring-current")}
                      aria-pressed={on}
                    >
                      {name} <span className="opacity-70 tabular-nums">{n}</span>
                    </button>
                  );
                })}
                {tag && (
                  <button className="vscode-btn-ghost px-1.5 py-0.5 text-xs" onClick={() => setTag(null)}>
                    <X className="w-3 h-3" />
                    Clear
                  </button>
                )}
              </div>
            )}

            {/* Bookmarks */}
            {visible.length === 0 ? (
              <div className="card flex flex-col items-center justify-center py-12 text-center px-4">
                <Bookmark className="w-10 h-10 text-text-muted/40 mb-3" />
                {inFolder.length === 0 ? (
                  <>
                    <p className="text-text-muted font-medium">No bookmarks here yet</p>
                    {canAddHere && (
                      <button onClick={() => setDialog({ kind: "new-bookmark" })} className="vscode-btn-primary mt-4">
                        <Plus className="w-4 h-4" />
                        New Bookmark
                      </button>
                    )}
                  </>
                ) : (
                  <p className="text-text-muted font-medium">No bookmarks match</p>
                )}
              </div>
            ) : (
              <div className="card divide-y divide-border">
                {visible.map((b) => {
                  const folder = folderById.get(b.folderId);
                  return (
                    <BookmarkRow
                      key={b.id}
                      bookmark={b}
                      folderName={active === ALL ? folder?.name : undefined}
                      canEdit={folder?.role !== "VIEW"}
                      activeTag={tag}
                      onTag={(t) => setTag(tag?.toLowerCase() === t.toLowerCase() ? null : t)}
                      onEdit={() => setDialog({ kind: "edit-bookmark", bookmark: b })}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dialogs */}
      {dialog?.kind === "new-folder" && (
        <FolderDialog title="New Folder" submitLabel="Create" onSubmit={createFolder} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "rename-folder" && (
        <FolderDialog
          title="Rename Folder"
          initial={dialog.folder.name}
          submitLabel="Save"
          onSubmit={(name) => renameFolder(dialog.folder, name)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "delete-folder" && (
        <ConfirmDialog
          title="Delete Folder"
          message={
            <>
              Delete <span className="font-semibold text-text-bright">{dialog.folder.name}</span>
              {(counts.get(dialog.folder.id) ?? 0) > 0 && <> and its {counts.get(dialog.folder.id)} bookmark{counts.get(dialog.folder.id) !== 1 ? "s" : ""}</>}?
              {dialog.folder.shares.length > 0 && " Users it's shared with will lose access."} This can&apos;t be undone.
            </>
          }
          confirmLabel="Delete folder"
          onConfirm={() => deleteFolder(dialog.folder)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "share-folder" && (
        <ShareDialog
          title={`Share “${dialog.folder.name}”`}
          note="Shared users see every bookmark in this folder; editors can also add, change and remove them."
          endpoint={`/api/bookmark-folders/${dialog.folder.id}/shares`}
          shares={dialog.folder.shares}
          onChange={(shares) => {
            const next = { ...dialog.folder, shares };
            setFolders((p) => p.map((f) => (f.id === next.id ? next : f)));
            setDialog({ kind: "share-folder", folder: next });
          }}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "new-bookmark" && (
        <BookmarkDialog
          mode="create"
          initial={{ folderId: defaultFolder, url: "", title: "", notes: "", tags: tag ? [tag] : [] }}
          folders={editable}
          knownTags={allTags}
          onSubmit={(v) => saveBookmark(v)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "edit-bookmark" && (
        <BookmarkDialog
          mode="edit"
          initial={toValues(dialog.bookmark)}
          folders={editable}
          knownTags={allTags}
          onSubmit={(v) => saveBookmark(v, dialog.bookmark)}
          onDelete={() => setDialog({ kind: "delete-bookmark", bookmark: dialog.bookmark })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "delete-bookmark" && (
        <ConfirmDialog
          title="Delete Bookmark"
          message={<>Delete <span className="font-semibold text-text-bright">{dialog.bookmark.title}</span>?</>}
          onConfirm={() => deleteBookmark(dialog.bookmark)}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

function PaneHeading({ children }: { children: React.ReactNode }) {
  return <p className="text-[10px] uppercase tracking-widest text-text-muted px-4 pt-3 pb-1">{children}</p>;
}

function FolderLink({
  icon, label, sub, count, active, badge, onClick,
}: {
  icon: React.ReactNode;
  label: string;
  sub?: string;
  count: number;
  active: boolean;
  badge?: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-2 px-4 py-1.5 text-sm text-left transition-colors",
        active ? "bg-bg-active text-text-bright" : "text-text-muted hover:text-text hover:bg-bg-hover"
      )}
    >
      <span className="shrink-0">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate">{label}</span>
          {badge}
        </span>
        {sub && <span className="block text-[11px] text-text-muted/70 truncate">{sub}</span>}
      </span>
      <span className="text-xs tabular-nums text-text-muted/70">{count}</span>
    </button>
  );
}

function BookmarkRow({
  bookmark: b, folderName, canEdit, activeTag, onTag, onEdit,
}: {
  bookmark: BookmarkInfo;
  folderName?: string;
  canEdit: boolean;
  activeTag: string | null;
  onTag: (t: string) => void;
  onEdit: () => void;
}) {
  const [iconFailed, setIconFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const host = hostOf(b.url);

  async function copy() {
    await navigator.clipboard.writeText(b.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="flex items-start gap-3 px-4 py-3 group hover:bg-bg-hover/50 transition-colors">
      <div className="w-5 h-5 mt-0.5 shrink-0 flex items-center justify-center">
        {iconFailed ? (
          <Globe className="w-4 h-4 text-text-muted" />
        ) : (
          // Served by the bookmarked site itself; falls back to a globe
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`${new URL(b.url).origin}/favicon.ico`} alt="" className="w-4 h-4" loading="lazy" referrerPolicy="no-referrer" onError={() => setIconFailed(true)} />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <a href={b.url} target="_blank" rel="noopener noreferrer" className="block text-sm font-medium text-text-bright hover:text-text-accent hover:underline truncate" title={b.title}>
          {b.title}
        </a>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-text-muted mt-0.5">
          <span className="truncate max-w-full" title={b.url}>{host}</span>
          {folderName && (
            <span className="inline-flex items-center gap-1">
              <Folder className="w-3 h-3" />
              {folderName}
            </span>
          )}
          <span>{formatDate(b.createdAt)}</span>
        </div>
        {b.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {b.tags.map((t) => (
              <button
                key={t}
                onClick={() => onTag(t)}
                className={cn(tagClass(t), "text-[11px] py-0", activeTag?.toLowerCase() === t.toLowerCase() && "ring-1 ring-current")}
                title={`Filter by ${t}`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        {b.notes && <p className="text-xs text-text-muted mt-1.5 whitespace-pre-line line-clamp-3">{b.notes}</p>}
      </div>
      <div className="flex items-center gap-0.5 shrink-0 reveal-on-hover">
        <button className="vscode-btn-ghost p-1.5" onClick={copy} title="Copy link" aria-label="Copy link">
          {copied ? <Check className="w-3.5 h-3.5 text-accent-green" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
        {canEdit && (
          <button className="vscode-btn-ghost p-1.5" onClick={onEdit} title="Edit bookmark" aria-label="Edit bookmark">
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
