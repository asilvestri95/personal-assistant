"use client";

import { useState, useCallback } from "react";
import {
  Plus, Loader2, ChevronDown, ChevronRight, Package2, ChevronsDownUp, ChevronsUpDown, Trash2,
} from "lucide-react";
import { cn, parseQuantity } from "@/lib/utils";
import type { PackingListItem } from "@prisma/client";
import { ItemRow, itemGridClass } from "./ItemRow";
import { BagSelect } from "./BagSelect";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { isCompleted, showsPostTripNotes } from "../types";

interface Props {
  tripId: string;
  items: PackingListItem[];
  status: string;
  savedBags: string[];
  // View-only share
  readOnly: boolean;
}

export function PackingTab({ tripId, items: initialItems, status, savedBags, readOnly }: Props) {
  const [items, setItems] = useState(initialItems);
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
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
  // Saved bags first, then any one-time bags already used in this trip
  const oneTimeBags = [...new Set(items.map((i) => i.bag).filter((b): b is string => !!b && !savedBags.includes(b)))].sort();
  const bagOptions = [...savedBags, ...oneTimeBags];

  const showPostTripNotes = showsPostTripNotes(status);
  const completed = isCompleted(status);
  const canAdd = !completed && !readOnly;
  const canDeleteCategories = status === "PLANNING" && !readOnly;
  const base = `/api/trips/${tripId}/items`;

  async function handleAddItem(e: React.FormEvent) {
    e.preventDefault();
    setAddingItem(true);
    const res = await fetch(base, {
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
    const res = await fetch(`${base}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const data = await res.json();
      setItems((prev) => prev.map((i) => (i.id === id ? data : i)));
    }
  }, [base]);

  const deleteItem = useCallback(async (id: string) => {
    await fetch(`${base}/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, [base]);

  async function deleteCategory(category: string) {
    const ids = (grouped[category] ?? []).map((i) => i.id);
    if (ids.length === 0) return;
    const res = await fetch(base, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemIds: ids }),
    });
    if (!res.ok) return "Could not delete the category";
    setItems((prev) => prev.filter((i) => !ids.includes(i.id)));
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.delete(category);
      return next;
    });
  }

  const allCollapsed = categories.length > 0 && categories.every((c) => collapsed.has(c));
  const gathered = items.filter((i) => i.gathered).length;
  const packed = items.filter((i) => i.packed).length;

  function toggleCategory(cat: string) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next;
    });
  }

  return (
    <div className="space-y-4">
      {/* Add item (hidden once the trip is completed, and for viewers) */}
      {canAdd && (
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

      {/* Progress + collapse / expand all categories */}
      {items.length > 0 && (
        <div className="flex items-center justify-between gap-2 -mb-2">
          <span className="text-xs text-text-muted">
            <span className="text-accent-green">{gathered}/{items.length} gathered</span>
            {" · "}
            <span className="text-accent-blue">{packed}/{items.length} packed</span>
          </span>
          <button onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(categories))} className="vscode-btn-ghost text-xs">
            {allCollapsed ? <ChevronsUpDown className="w-3.5 h-3.5" /> : <ChevronsDownUp className="w-3.5 h-3.5" />}
            {allCollapsed ? "Expand all" : "Collapse all"}
          </button>
        </div>
      )}

      {/* Items by category */}
      {items.length === 0 ? (
        <div className="card flex flex-col items-center py-12 text-center">
          <Package2 className="w-10 h-10 text-text-muted/30 mb-3" />
          <p className="text-text-muted">{canAdd ? "No items yet. Add your first item above." : "No items on this trip."}</p>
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

              {!isCollapsed && (
                <>
                  {/* Column headers */}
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
                        locked={completed}
                        readOnly={readOnly}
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
    </div>
  );
}
