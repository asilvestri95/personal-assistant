"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Square } from "lucide-react";
import { cn } from "@/lib/utils";
import { daysUntil, localToday, type TripRole } from "./types";
import { dueLabel, sortTodos, type TodoInfo } from "./TodosTab";

interface Props {
  tripId: string;
  status: string;
  startDate: string | null;
  endDate: string | null;
  packing: { gathered: number; packed: number; total: number };
  todos: TodoInfo[];
  preTripNotes: string | null;
  linkCount: number;
  role: TripRole;
  sharing: { edit: number; view: number }; // owner's view of who it's shared with
  owner: string;
}

const MAX_TODOS = 5;

// Read-only summary; everything that depends on "today" waits for the browser
export function OverviewTab({ tripId, status, startDate, endDate, packing, todos, preTripNotes, linkCount, role, sharing, owner }: Props) {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(localToday()), []);

  const base = `/trips/${tripId}`;
  const open = sortTodos(todos).filter((t) => !t.done);
  const dueSoon = today ? open.filter((t) => t.dueDate && daysUntil(t.dueDate, today) <= 7).length : 0;
  const nights = startDate && endDate ? daysUntil(endDate, startDate) : null;

  let when = { label: "Starts in", value: "—", sub: "No dates set", tone: "" };
  if (status === "COMPLETED") when = { label: "Trip", value: "Completed", sub: "", tone: "text-text-muted" };
  else if (status === "TRAVELING") when = { label: "Trip", value: "Traveling", sub: endDate && today ? endsLabel(daysUntil(endDate, today)) : "", tone: "text-accent-green" };
  else if (startDate && today) {
    const d = daysUntil(startDate, today);
    when = d > 0
      ? { label: "Starts in", value: `${d} day${d !== 1 ? "s" : ""}`, sub: "", tone: d <= 7 ? "text-accent-yellow" : "" }
      : { label: "Started", value: d === 0 ? "Today" : `${-d} day${d !== -1 ? "s" : ""} ago`, sub: "", tone: "" };
  } else if (startDate) when = { ...when, value: "…", sub: "" };
  if (nights !== null && nights >= 0 && !when.sub) when.sub = `${nights} night${nights !== 1 ? "s" : ""}`;

  const shareTile = role === "OWNER"
    ? {
        value: String(sharing.edit + sharing.view),
        sub: sharing.edit + sharing.view === 0 ? "Not shared" : [sharing.edit && `${sharing.edit} can edit`, sharing.view && `${sharing.view} view only`].filter(Boolean).join(" · "),
      }
    : { value: owner, sub: role === "EDIT" ? "You can edit" : "You can view" };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        <Tile label={when.label} value={when.value} sub={when.sub} tone={when.tone} />
        <Tile
          href={`${base}/packing`}
          label="Packing"
          value={
            // Green = gathered, blue = packed (matches the packing checkboxes)
            <>
              <span className="text-accent-green">{packing.gathered}</span>
              <span className="text-text-muted"> / </span>
              <span className="text-accent-blue">{packing.packed}</span>
              <span className="text-text-muted"> / {packing.total}</span>
            </>
          }
          sub="gathered / packed / items"
        />
        <Tile
          href={`${base}/todos`}
          label="Open to-dos"
          value={String(open.length)}
          sub={dueSoon ? `${dueSoon} due within a week` : todos.length ? `${todos.length - open.length} of ${todos.length} done` : "None yet"}
          subTone={dueSoon ? "text-accent-yellow" : undefined}
        />
        <Tile label={role === "OWNER" ? "Shared with" : "Shared by"} value={shareTile.value} sub={shareTile.sub} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Pre-trip notes" href={`${base}/notes`} action={linkCount ? `Notes · ${linkCount} link${linkCount !== 1 ? "s" : ""}` : "Open notes"}>
          {preTripNotes ? (
            <p className="px-4 py-3 text-sm whitespace-pre-line line-clamp-[8]">{preTripNotes}</p>
          ) : (
            <p className="px-4 py-6 text-center text-sm text-text-muted">No pre-trip notes</p>
          )}
        </Panel>
        <Panel title="To-dos" href={`${base}/todos`} action="View all">
          {open.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-text-muted">{todos.length ? "All done" : "No to-dos"}</p>
          ) : (
            <div className="divide-y divide-border">
              {open.slice(0, MAX_TODOS).map((t) => {
                const due = t.dueDate ? dueLabel(t.dueDate, today) : null;
                return (
                  <div key={t.id} className="flex items-center gap-3 px-4 py-2 text-sm">
                    <Square className="w-4 h-4 text-text-muted shrink-0" />
                    <span className="flex-1 min-w-0 truncate">{t.title}</span>
                    {due && <span className={cn("text-xs whitespace-nowrap", due.tone)}>{due.text}</span>}
                  </div>
                );
              })}
              {open.length > MAX_TODOS && (
                <Link href={`${base}/todos`} className="block px-4 py-2 text-xs text-text-muted hover:text-text">+{open.length - MAX_TODOS} more</Link>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function endsLabel(days: number) {
  return days > 0 ? `ends in ${days} day${days !== 1 ? "s" : ""}` : days === 0 ? "ends today" : "past end date";
}

function Tile({ label, value, sub, tone, subTone, href }: { label: string; value: React.ReactNode; sub?: string; tone?: string; subTone?: string; href?: string }) {
  const body = (
    <>
      <div className="text-[10px] uppercase tracking-wide text-text-muted">{label}</div>
      <div className={cn("text-lg font-semibold text-text-bright tabular-nums truncate mt-0.5", tone)}>{value}</div>
      {sub && <div className={cn("text-xs text-text-muted truncate", subTone)}>{sub}</div>}
    </>
  );
  return href ? (
    <Link href={href} className="card px-3.5 py-2.5 hover:bg-bg-hover transition-colors min-w-0">{body}</Link>
  ) : (
    <div className="card px-3.5 py-2.5 min-w-0">{body}</div>
  );
}

function Panel({ title, href, action, children }: { title: string; href: string; action: string; children: React.ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <div className="card-header">
        <span className="text-sm font-medium text-text-bright">{title}</span>
        <Link href={href} className="text-xs text-text-accent hover:underline">{action}</Link>
      </div>
      {children}
    </div>
  );
}
