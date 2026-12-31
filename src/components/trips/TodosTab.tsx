"use client";

import { useEffect, useState } from "react";
import { CheckSquare, ListTodo, Loader2, Plus, Square, Trash2 } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { daysUntil, localToday } from "./types";

export interface TodoInfo {
  id: string;
  title: string;
  done: boolean;
  dueDate: string | null; // YYYY-MM-DD
  sortOrder: number;
}

interface Props {
  tripId: string;
  todos: TodoInfo[];
  readOnly: boolean;
}

// Open first (soonest due, then undated), done last
export function sortTodos(todos: TodoInfo[]) {
  return [...todos].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.dueDate !== b.dueDate) {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate < b.dueDate ? -1 : 1;
    }
    return a.sortOrder - b.sortOrder;
  });
}

// "due in 3 days" etc., judged against the viewer's local date
export function dueLabel(dueDate: string, today: string | null) {
  if (!today) return null;
  const days = daysUntil(dueDate, today);
  const text = days < 0 ? `${-days} day${days !== -1 ? "s" : ""} overdue` : days === 0 ? "due today" : days === 1 ? "due tomorrow" : `due in ${days} days`;
  const tone = days < 0 ? "text-status-error" : days <= 7 ? "text-accent-yellow" : "text-text-muted";
  return { text, tone };
}

export function TodosTab({ tripId, todos: initial, readOnly }: Props) {
  const [todos, setTodos] = useState(initial);
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Local date is only known in the browser
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(localToday()), []);

  const base = `/api/trips/${tripId}/todos`;
  const sorted = sortTodos(todos);
  const doneCount = todos.filter((t) => t.done).length;

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    const res = await fetch(base, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        dueDate: dueDate || null,
        sortOrder: todos.length ? Math.max(...todos.map((t) => t.sortOrder)) + 1 : 0,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setAdding(false);
    if (!res.ok) return setError(data.error ?? "Could not add the to-do");
    setTodos((prev) => [...prev, toInfo(data)]);
    setTitle("");
    setDueDate("");
  }

  async function update(id: string, patch: Partial<Pick<TodoInfo, "title" | "done" | "dueDate">>) {
    // Optimistic: checkboxes and inline edits feel instant
    const before = todos;
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
    const res = await fetch(`${base}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) setTodos(before);
  }

  async function remove(id: string) {
    const res = await fetch(`${base}/${id}`, { method: "DELETE" });
    if (res.ok) setTodos((prev) => prev.filter((t) => t.id !== id));
  }

  return (
    <div className="card">
      <div className="card-header">
        <span className="flex items-center gap-2 text-sm font-medium text-text-bright">
          <ListTodo className="w-4 h-4" />
          Before you go
        </span>
        {todos.length > 0 && <span className="text-xs text-text-muted">{doneCount} of {todos.length} done</span>}
      </div>

      {todos.length === 0 && (
        <p className="px-4 py-6 text-center text-sm text-text-muted">
          {readOnly ? "No to-dos for this trip." : "Nothing to do yet. Add things like “Hold mail” or “Renew passport”."}
        </p>
      )}

      <div className="divide-y divide-border">
        {sorted.map((t) => (
          <TodoRow key={t.id} todo={t} today={today} readOnly={readOnly} onUpdate={(p) => update(t.id, p)} onDelete={() => remove(t.id)} />
        ))}
      </div>

      {!readOnly && (
        <form onSubmit={add} className={cn("px-4 py-3 space-y-1", todos.length > 0 && "border-t border-border")}>
          <div className="flex flex-wrap gap-2">
            <input className="vscode-input flex-1 min-w-[12rem]" placeholder="Add a to-do…" value={title} onChange={(e) => setTitle(e.target.value)} required aria-label="New to-do" />
            <input type="date" className="vscode-input w-auto" value={dueDate} onChange={(e) => setDueDate(e.target.value)} aria-label="Due date (optional)" title="Due date (optional)" />
            <button type="submit" className="vscode-btn-primary" disabled={adding || !title.trim()}>
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Add
            </button>
          </div>
          {error && <p className="text-xs text-status-error">{error}</p>}
        </form>
      )}
    </div>
  );
}

function TodoRow({ todo, today, readOnly, onUpdate, onDelete }: {
  todo: TodoInfo;
  today: string | null;
  readOnly: boolean;
  onUpdate: (patch: Partial<Pick<TodoInfo, "title" | "done" | "dueDate">>) => void;
  onDelete: () => void;
}) {
  const [title, setTitle] = useState(todo.title);
  const due = todo.dueDate && !todo.done ? dueLabel(todo.dueDate, today) : null;

  function saveTitle() {
    const trimmed = title.trim();
    if (!trimmed) return setTitle(todo.title);
    if (trimmed !== todo.title) onUpdate({ title: trimmed });
  }

  return (
    <div className="flex flex-wrap sm:flex-nowrap items-center gap-x-3 gap-y-1 px-4 py-2 group hover:bg-bg-hover/50 transition-colors">
      <button
        onClick={() => onUpdate({ done: !todo.done })}
        disabled={readOnly}
        className={cn("shrink-0 text-text-muted transition-colors", !readOnly && "hover:text-accent-green")}
        aria-label={todo.done ? "Mark not done" : "Mark done"}
      >
        {todo.done ? <CheckSquare className="w-4 h-4 text-accent-green" /> : <Square className="w-4 h-4" />}
      </button>
      <input
        className={cn(
          "flex-1 min-w-0 bg-transparent rounded px-1 py-0.5 -mx-1 border border-transparent text-sm focus:outline-none transition-colors",
          readOnly ? "cursor-default" : "hover:border-border focus:border-border-focus focus:bg-bg-tertiary",
          todo.done && "line-through text-text-muted"
        )}
        value={title}
        readOnly={readOnly}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={saveTitle}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-label="To-do"
      />
      <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
        {due && <span className={cn("text-xs whitespace-nowrap", due.tone)}>{due.text}</span>}
        {readOnly ? (
          todo.dueDate && <span className="text-xs text-text-muted">{formatDate(todo.dueDate)}</span>
        ) : (
          <input
            type="date"
            className="bg-transparent text-xs text-text-muted rounded px-1 py-0.5 border border-transparent hover:border-border focus:border-border-focus focus:outline-none"
            value={todo.dueDate ?? ""}
            onChange={(e) => onUpdate({ dueDate: e.target.value || null })}
            aria-label="Due date"
          />
        )}
        {!readOnly && (
          <button onClick={onDelete} className="reveal-on-hover vscode-btn-ghost p-1 hover:text-status-error" title="Delete to-do" aria-label={`Delete ${todo.title}`}>
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

function toInfo(t: { id: string; title: string; done: boolean; dueDate: string | null; sortOrder: number }): TodoInfo {
  return { id: t.id, title: t.title, done: t.done, dueDate: t.dueDate ? t.dueDate.slice(0, 10) : null, sortOrder: t.sortOrder };
}
