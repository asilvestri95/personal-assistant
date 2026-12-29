"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { LayoutDashboard, Package, CreditCard, Bookmark, Globe, UserRound, LogOut, ChevronRight, ShieldCheck, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SidebarProps {
  user: { name?: string | null; email?: string | null };
  isAdmin?: boolean;
}

const NAV = [
  { label: "Packing Lists", href: "/packing", icon: Package },
  { label: "Credit Cards", href: "/cards", icon: CreditCard },
  { label: "Bookmarks", href: "/bookmarks", icon: Bookmark },
  { label: "Domains", href: "/domains", icon: Globe },
];

const ADMIN_NAV = [
  { label: "Admin", href: "/admin", icon: ShieldCheck },
];

export function Sidebar({ user, isAdmin }: SidebarProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the mobile drawer after navigating
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <>
      {/* Mobile top bar */}
      <header className="md:hidden h-12 px-2 border-b border-border bg-bg-secondary flex items-center gap-2 shrink-0">
        <button onClick={() => setOpen(true)} className="vscode-btn-ghost p-2" aria-label="Open menu">
          <Menu className="w-5 h-5" />
        </button>
        <UserRound className="w-5 h-5 text-accent-blue shrink-0" />
        <span className="text-sm font-semibold text-text-bright truncate">Personal Assistant</span>
      </header>

      {/* Mobile backdrop */}
      {open && <div className="md:hidden fixed inset-0 bg-black/60 z-40" onClick={() => setOpen(false)} />}

      <aside
        className={cn(
          "w-64 md:w-56 bg-bg-secondary border-r border-border flex flex-col shrink-0",
          "fixed inset-y-0 left-0 z-50 transition-transform md:static md:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Logo */}
        <div className="px-4 py-3 border-b border-border flex items-center gap-2">
          <UserRound className="w-5 h-5 text-accent-blue shrink-0" />
          <span className="text-sm font-semibold text-text-bright truncate">Personal Assistant</span>
          <button onClick={() => setOpen(false)} className="md:hidden vscode-btn-ghost p-1 ml-auto" aria-label="Close menu">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-2 overflow-y-auto">
          {/* Dashboard sits on its own above the apps */}
          <div className="px-2 mb-2">
            <Link
              href="/dashboard"
              className={cn(
                "flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors",
                pathname.startsWith("/dashboard") ? "bg-bg-active text-text-bright" : "text-text-muted hover:text-text hover:bg-bg-hover"
              )}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span className="truncate">Dashboard</span>
              {pathname.startsWith("/dashboard") && <ChevronRight className="w-3 h-3 ml-auto shrink-0" />}
            </Link>
          </div>

          <div className="px-2 mb-1">
            <p className="text-[10px] uppercase tracking-widest text-text-muted px-2 py-1">Apps</p>
            {NAV.map(({ label, href, icon: Icon }) => {
              const active = pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors group",
                    active
                      ? "bg-bg-active text-text-bright"
                      : "text-text-muted hover:text-text hover:bg-bg-hover"
                  )}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                  {active && <ChevronRight className="w-3 h-3 ml-auto shrink-0" />}
                </Link>
              );
            })}
          </div>

          {isAdmin && (
            <div className="px-2 mb-1">
              <p className="text-[10px] uppercase tracking-widest text-text-muted px-2 py-1">Admin</p>
              {ADMIN_NAV.map(({ label, href, icon: Icon }) => {
                const active = pathname.startsWith(href);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={cn(
                      "flex items-center gap-2 px-2 py-1.5 rounded text-sm transition-colors group",
                      active
                        ? "bg-bg-active text-text-bright"
                        : "text-text-muted hover:text-text hover:bg-bg-hover"
                    )}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{label}</span>
                    {active && <ChevronRight className="w-3 h-3 ml-auto shrink-0" />}
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        {/* Footer */}
        <div className="border-t border-border p-3 space-y-1">
          <div className="px-2 py-1">
            <p className="text-xs text-text-muted truncate">{user.name}</p>
            <p className="text-[11px] text-text-muted/60 truncate">{user.email}</p>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="flex items-center gap-2 w-full px-2 py-1.5 rounded text-xs text-text-muted hover:text-status-error hover:bg-red-900/20 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign out
          </button>
        </div>
      </aside>
    </>
  );
}
