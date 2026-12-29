"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { centsToInput, fmtInt, fmtMoney, parseMoney, parseWhole } from "@/lib/cards-math";

export const inlineInputClass =
  "w-full min-w-0 bg-transparent rounded px-1 py-0.5 -mx-1 border border-transparent text-sm " +
  "hover:border-border focus:border-border-focus focus:bg-bg-tertiary focus:outline-none transition-colors " +
  "read-only:cursor-default read-only:hover:border-transparent read-only:focus:border-transparent read-only:focus:bg-transparent";

export const inlineSelectClass =
  "bg-transparent rounded px-1 py-0.5 -mx-1 border border-transparent text-sm hover:border-border " +
  "focus:border-border-focus focus:bg-bg-tertiary focus:outline-none disabled:opacity-100 disabled:hover:border-transparent disabled:appearance-none";

interface DraftProps<T> {
  value: T;
  onCommit: (value: T) => void;
  readOnly?: boolean;
  className?: string;
  autoFocus?: boolean;
  ariaLabel?: string;
}

// Shows the formatted value; switches to a raw draft while focused and commits on blur/Enter.
function DraftInput<T>({
  value, onCommit, readOnly, className, autoFocus, ariaLabel, format, toRaw, parse, inputMode,
}: DraftProps<T> & {
  format: (v: T) => string;
  toRaw: (v: T) => string;
  parse: (s: string) => T | null;
  inputMode?: "decimal" | "numeric" | "text";
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className={cn(inlineInputClass, className)}
      value={draft ?? format(value)}
      readOnly={readOnly}
      autoFocus={autoFocus}
      inputMode={inputMode}
      aria-label={ariaLabel}
      onFocus={(e) => {
        if (readOnly) return;
        setDraft(toRaw(value));
        const el = e.currentTarget;
        requestAnimationFrame(() => el.select());
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft === null) return;
        const parsed = parse(draft);
        setDraft(null);
        if (parsed !== null && parsed !== value) onCommit(parsed);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setDraft(null);
          requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
        }
      }}
    />
  );
}

export function TextCell(props: DraftProps<string>) {
  return (
    <DraftInput
      {...props}
      format={(v) => v}
      toRaw={(v) => v}
      parse={(s) => (s.trim() ? s.trim() : null)}
    />
  );
}

export function MoneyCell(props: DraftProps<number>) {
  return (
    <DraftInput
      {...props}
      inputMode="decimal"
      format={fmtMoney}
      toRaw={centsToInput}
      parse={parseMoney}
    />
  );
}

export function WholeCell({ suffix, ...props }: DraftProps<number> & { suffix?: string }) {
  return (
    <DraftInput
      {...props}
      inputMode="numeric"
      format={(v) => fmtInt(v) + (suffix ? ` ${suffix}` : "")}
      toRaw={(v) => String(v)}
      parse={parseWhole}
    />
  );
}

export function DecimalCell({ suffix, ...props }: DraftProps<number> & { suffix?: string }) {
  return (
    <DraftInput
      {...props}
      inputMode="decimal"
      format={(v) => `${v}${suffix ?? ""}`}
      toRaw={(v) => String(v)}
      parse={(s) => {
        const t = s.replace(/[^\d.]/g, "");
        return /^\d+(\.\d+)?$|^\.\d+$/.test(t) ? parseFloat(t) : null;
      }}
    />
  );
}

// Small uppercase label shown only in the stacked phone layout
export function MLabel({ children, bp = "xl" }: { children: React.ReactNode; bp?: "lg" | "xl" }) {
  return (
    <span className={cn("text-[10px] uppercase tracking-wide text-text-muted mr-1.5 shrink-0", bp === "lg" ? "lg:hidden" : "xl:hidden")}>
      {children}
    </span>
  );
}
