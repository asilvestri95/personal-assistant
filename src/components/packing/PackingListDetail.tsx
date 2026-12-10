"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import {
  ChevronLeft, Plus, Loader2, Share2, Copy,
  ChevronDown, ChevronRight, Check, X, Pencil, Package2,
  MapPin, Calendar, ChevronsDownUp, ChevronsUpDown, Trash2,
} from "lucide-react";
import { cn, formatDate, getProgress, parseQuantity } from "@/lib/utils";
import type { PackingList, PackingListItem } from "@prisma/client";
import { ShareDialog } from "./ShareDialog";
import { ItemRow, itemGridClass } from "./ItemRow";
import { BagSelect } from "./BagSelect";
import { TripNotes } from "./TripNotes";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

type ListWithShares = PackingList & {
  items: PackingListItem[];
  shares: { user: { id: string; name: string | null; email: string } }[];
};

const STATUS_OPTIONS = [
  { value: "PLANNING", label: "Planning" },
  { value: "PACKING", label: "Packing" },
  { value: "TRAVELING", label: "Traveling" },
  { value: "COMPLETED", label: "Completed" },
] as const;

const STATUS_COLORS: Record<string, string> = {
  PLANNING: "text-accent-blue",
  PACKING: "text-accent-yellow",
  TRAVELING: "text-accent-green",
  COMPLETED: "text-text-muted",
};

interface Props {
  list: ListWithShares;
  savedBags: string[];
}

export function PackingListDetail({ list: initial, savedBags }: Props) {
  const [list, setList] = useState(initial);
  const [items, setItems] = useState(initial.items);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [showShare, setShowShare] = useState(false);
  const [editingHeader, setEditingHeader] = useState(false);
  const [headerForm, setHeaderForm] = useState({
    name: initial.name,
    destination: initial.destination ?? "",
    startDate: initial.startDate ? new Date(initial.startDate).toISOString().split("T")[0] : "",
    endDate: initial.endDate ? new Date(initial.endDate).toISOString().split("T")[0] : "",
    status: initial.status,
  });

  // New item form
  const [newItem, setNewItem] = useState({ name: "", category: "", quantity: "1", bag: "" });
  const [addingItem, setAddingItem] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState<string | null>(null);

  // Group items by category
  const grouped = items.reduce<Record<string, PackingListItem[]>>((acc, item) => {
    const key = item.category || "Uncategorized";
    if (!acc[key]) acc[key] = [];
    acc[key].push(item);
    return acc;
  }, {});
  const categories = Object.keys(grouped).sort();
  const existingCategories = [...new Set(items.map((i) => i.category))].sort();
  // Saved bags first, then any one-time bags already used in this list
  const oneTimeBags = [...new Set(items.map((i) => i.bag).filter((b): b is string => !!b && !savedBags.includes(b)))].sort();
  const bagOptions = [...savedBags, ...oneTimeBags];

  const { gathered, packed, total } = getProgress(items);
  const showPostTripNotes = list.status === "TRAVELING" || list.status === "COMPLETED";
  const isLocked = list.status === "COMPLETED";
  const canDeleteCategories = list.status === "PLANNING";

  async function saveHeader() {
    const res = await fetch(`/api/packing/lists/${list.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: headerForm.name,
        destination: headerForm.destination || null,
        startDate: headerForm.startDate || null,
        endDate: headerForm.endDate || null,
        status: headerForm.status,
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setList((l) => ({ ...l, ...data }));
      setEditingHeader(false);
    }
  }

  async function saveTripNotes(patch: { preTripNotes?: string | null; postTripNotes?: string | null }) {
    const res = await fetch(`/api/packing/lists/${list.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setList((l) => ({ ...l, ...data }));
    }
  }

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    setAddingItem(true);
    const res = await fetch(`/api/packing/lists/${list.id}/items`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: newItem.name.trim(),
        category: newItem.category.trim() || "General",
        quantity: parseQuantity(newItem.quantity) ?? 1,
        bag: newItem.bag || null,
        sortOrder: items.length,
      }),
    });
    const data = await res.json();
    setAddingItem(false);
    if (res.ok) {
      setItems((prev) => [...prev, data]);
      setNewItem((n) => ({ ...n, name: "" }));
    }
  }

  const updateItem = useCallback(async (id: string, patch: Partial<PackingListItem>) => {
    const res = await fetch(`/api/packing/lists/${list.id}/items/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((i) => (i.id === id ? data : i)));
    }
  }, [list.id]);

  const deleteItem = useCallback(async (id: string) => {
    await fetch(`/api/packing/lists/${list.id}/items/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, [list.id]);

  async function deleteCategory(category: string) {
    const ids = (grouped[category] ?? []).map((i) => i.id);
    if (ids.length === 0) return;
    const res = await fetch(`/api/packing/lists/${list.id}/items`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemIds: ids }),
    });
    if (!res.ok) return;
    setItems((prev) => prev.filter((i) => !ids.includes(i.id)));
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.delete(category);
      return next;
    });
  }

  const allCollapsed = categories.length > 0 && categories.every((c) => collapsed.has(c));

  function toggleAllCategories() {
    setCollapsed(allCollapsed ? new Set() : new Set(categories));
  }

  function toggleCategory(cat: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  }

  async function handleCopy() {
    const name = prompt(`Name for the copy?`, `${list.name} (copy)`);
    if (!name) return;
    const res = await fetch(`/api/packing/lists/${list.id}/copy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await res.json();
    if (res.ok) window.location.href = `/packing/${data.id}`;
  }

  return (
    <div className="h-full flex flex-col">
      {/* Top bar */}
      <div className="border-b border-border bg-bg-secondary px-3 md:px-6 py-3 flex flex-wrap items-center gap-x-4 gap-y-2 shrink-0">
        <Link href="/packing" className="vscode-btn-ghost p-1">
          <ChevronLeft className="w-4 h-4" />
        </Link>

        {editingHeader ? (
          <div className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3 flex-wrap">
            <input className="vscode-input w-full sm:w-52" value={headerForm.name} onChange={(e) => setHeaderForm((f) => ({ ...f, name: e.target.value }))} placeholder="Trip name" autoFocus />
            <input className="vscode-input w-full sm:w-40" value={headerForm.destination} onChange={(e) => setHeaderForm((f) => ({ ...f, destination: e.target.value }))} placeholder="Destination" />
            <label className="w-full sm:w-auto flex items-center gap-2">
              <span className="sm:hidden w-10 shrink-0 text-xs text-text-muted">Start</span>
              <input type="date" className="vscode-input flex-1 min-w-0 sm:flex-none sm:w-36" value={headerForm.startDate} onChange={(e) => setHeaderForm((f) => ({ ...f, startDate: e.target.value }))} />
            </label>
            <span className="hidden sm:inline text-text-muted text-xs">to</span>
            <label className="w-full sm:w-auto flex items-center gap-2">
              <span className="sm:hidden w-10 shrink-0 text-xs text-text-muted">End</span>
              <input type="date" className="vscode-input flex-1 min-w-0 sm:flex-none sm:w-36" value={headerForm.endDate} onChange={(e) => setHeaderForm((f) => ({ ...f, endDate: e.target.value }))} />
            </label>
            <select className="vscode-input w-full sm:w-32" value={headerForm.status} onChange={(e) => setHeaderForm((f) => ({ ...f, status: e.target.value as typeof headerForm.status }))}>
              {STATUS_OPTIONS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
            <div className="w-full sm:w-auto flex items-center gap-2">
              <button onClick={saveHeader} className="vscode-btn-primary"><Check className="w-4 h-4" /> Save</button>
              <button onClick={() => setEditingHeader(false)} className="vscode-btn-secondary" title="Cancel">
                <X className="w-4 h-4" />
                <span className="sm:hidden">Cancel</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-semibold text-text-bright truncate">{list.name}</h1>
                <span className={cn("text-xs font-medium", STATUS_COLORS[list.status])}>
                  {STATUS_OPTIONS.find((s) => s.value === list.status)?.label}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-text-muted mt-0.5">
                {list.destination && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{list.destination}</span>}
                {list.startDate && <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{formatDate(list.startDate)}{list.endDate && ` – ${formatDate(list.endDate)}`}</span>}
                <span>{gathered}/{total} gathered · {packed}/{total} packed</span>
              </div>
            </div>
            <button onClick={() => setEditingHeader(true)} className="vscode-btn-ghost p-1 shrink-0"><Pencil className="w-3.5 h-3.5" /></button>
          </div>
        )}

        {/* Progress bar */}
        {total > 0 && !editingHeader && (
          <div className="hidden sm:block w-24 shrink-0">
            <div className="h-1.5 bg-bg-tertiary rounded-full overflow-hidden">
              <div className="h-full bg-accent-green rounded-full transition-all" style={{ width: `${Math.round((packed / total) * 100)}%` }} />
            </div>
            <p className="text-[10px] text-text-muted text-right mt-0.5">{Math.round((packed / total) * 100)}% packed</p>
          </div>
        )}

        <div className={cn("flex items-center gap-1 shrink-0", editingHeader && "hidden sm:flex")}>
          <button onClick={() => setShowShare(true)} className="vscode-btn-secondary text-xs" title="Share">
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Share</span>
          </button>
          <button onClick={handleCopy} className="vscode-btn-ghost p-1.5" title="Copy list">
            <Copy className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-auto p-3 md:p-6">
        <div className="max-w-4xl mx-auto space-y-4">

          <TripNotes
            preTripNotes={list.preTripNotes}
            postTripNotes={list.postTripNotes}
            showPostTripNotes={showPostTripNotes}
            locked={isLocked}
            onSave={saveTripNotes}
          />

          {/* Add item (hidden once the trip is completed) */}
          {!isLocked && (
            <div className="card">
              <button
                onClick={() => setShowAddForm((v) => !v)}
                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-text-muted hover:text-text hover:bg-bg-hover transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add item
                <ChevronDown className={cn("w-4 h-4 ml-auto transition-transform", showAddForm && "rotate-180")} />
              </button>
              {showAddForm && (
                <div className="border-t border-border px-4 py-3">
                  <form onSubmit={handleAddItem} className="flex items-end gap-2 flex-wrap">
                    <div className="space-y-1 w-full sm:w-auto">
                      <label className="text-[10px] text-text-muted">Item Name *</label>
                      <input className="vscode-input sm:w-44" placeholder="Passport" value={newItem.name} onChange={(e) => setNewItem((n) => ({ ...n, name: e.target.value }))} required autoFocus />
                    </div>
                    <div className="space-y-1 flex-1 min-w-0 sm:flex-none">
                      <label className="text-[10px] text-text-muted">Category</label>
                      <input className="vscode-input sm:w-32" placeholder="Documents" value={newItem.category} onChange={(e) => setNewItem((n) => ({ ...n, category: e.target.value }))} list="item-cats" />
                      <datalist id="item-cats">{existingCategories.map((c) => <option key={c} value={c} />)}</datalist>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-text-muted">Qty</label>
                      <input type="number" min={0} inputMode="numeric" className="vscode-input w-16" value={newItem.quantity} onChange={(e) => setNewItem((n) => ({ ...n, quantity: e.target.value }))} />
                    </div>
                    <div className="space-y-1 flex-1 min-w-0 sm:flex-none">
                      <label className="text-[10px] text-text-muted">Bag</label>
                      <BagSelect
                        className="vscode-input sm:w-40"
                        value={newItem.bag}
                        options={bagOptions}
                        onChange={(bag) => setNewItem((n) => ({ ...n, bag }))}
                      />
                    </div>
                    <button type="submit" disabled={addingItem} className="vscode-btn-primary">
                      {addingItem ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                      Add
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Collapse / expand all categories */}
          {items.length > 0 && (
            <div className="flex justify-end -mb-2">
              <button onClick={toggleAllCategories} className="vscode-btn-ghost text-xs">
                {allCollapsed ? <ChevronsUpDown className="w-3.5 h-3.5" /> : <ChevronsDownUp className="w-3.5 h-3.5" />}
                {allCollapsed ? "Expand all" : "Collapse all"}
              </button>
            </div>
          )}

          {/* Items by category */}
          {items.length === 0 ? (
            <div className="card flex flex-col items-center py-12 text-center">
              <Package2 className="w-10 h-10 text-text-muted/30 mb-3" />
              <p className="text-text-muted">{isLocked ? "No items on this trip." : "No items yet. Add your first item above."}</p>
            </div>
          ) : (
            categories.map((category) => {
              const catItems = grouped[category];
              const isCollapsed = collapsed.has(category);
              const catGathered = catItems.filter((i) => i.gathered).length;
              const catPacked = catItems.filter((i) => i.packed).length;

              return (
                <div key={category} className="card overflow-hidden">
                  {/* Category header */}
                  <div className="group flex items-center bg-bg-tertiary hover:bg-bg-hover transition-colors">
                  <button
                    onClick={() => toggleCategory(category)}
                    className="flex-1 min-w-0 flex items-center gap-2 px-4 py-2.5 text-left"
                  >
                    {isCollapsed ? <ChevronRight className="w-3.5 h-3.5 text-text-muted" /> : <ChevronDown className="w-3.5 h-3.5 text-text-muted" />}
                    <span className="text-xs font-semibold uppercase tracking-wide text-text-muted flex-1 truncate">{category}</span>
                    <span className="text-xs text-text-muted shrink-0">
                      <span className="text-accent-green">{catGathered}/{catItems.length} gathered</span>
                      {" · "}
                      <span className="text-accent-blue">{catPacked}/{catItems.length} packed</span>
                    </span>
                  </button>
                  {canDeleteCategories && (
                    <button
                      onClick={() => setDeletingCategory(category)}
                      className="reveal-on-hover vscode-btn-ghost p-1 mr-2 shrink-0 hover:text-status-error"
                      title="Delete category"
                      aria-label={`Delete category ${category}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  </div>

                  {/* Column headers */}
                  {!isCollapsed && (
                    <>
                      <div className={cn("hidden lg:grid items-center gap-2 px-4 py-1.5 border-b border-border bg-bg-secondary", itemGridClass(showPostTripNotes))}>
                        <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Item</span>
                        <span className="text-[10px] uppercase tracking-wide text-text-muted/60 text-center">Qty</span>
                        <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Bag</span>
                        <span className="text-[10px] uppercase tracking-wide text-text-muted/60 text-center">Gathered</span>
                        <span className="text-[10px] uppercase tracking-wide text-text-muted/60 text-center">Packed</span>
                        <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Pre-trip Notes</span>
                        {showPostTripNotes && <span className="text-[10px] uppercase tracking-wide text-text-muted/60">Post-trip Notes</span>}
                        <span />
                      </div>

                      <div className="divide-y divide-border">
                        {catItems.map((item) => (
                          <ItemRow
                            key={item.id}
                            item={item}
                            showPostTripNotes={showPostTripNotes}
                            locked={isLocked}
                            bagOptions={bagOptions}
                            categoryOptions={existingCategories}
                            onUpdate={updateItem}
                            onDelete={deleteItem}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Delete category confirmation */}
      {deletingCategory && (
        <ConfirmDialog
          title="Delete Category"
          message={
            <>
              Delete <span className="font-semibold text-text-bright">{deletingCategory}</span> and its{" "}
              {grouped[deletingCategory]?.length ?? 0}{" "}
              {(grouped[deletingCategory]?.length ?? 0) === 1 ? "item" : "items"}? This can&apos;t be undone.
            </>
          }
          confirmLabel="Delete category"
          onConfirm={() => deleteCategory(deletingCategory)}
          onClose={() => setDeletingCategory(null)}
        />
      )}

      {/* Share dialog */}
      {showShare && (
        <ShareDialog
          list={list}
          onClose={() => setShowShare(false)}
          onUpdate={(updated) => setList((l) => ({ ...l, ...updated }))}
        />
      )}
    </div>
  );
}
