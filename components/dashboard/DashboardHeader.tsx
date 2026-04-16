"use client";

import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useSession, signOut } from "@/lib/auth-client";
import { IconLogout, IconChevronRight, IconBell, IconUsers, IconUserCheck, IconLayoutGrid, IconLayoutDashboard } from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";

// ─── Breadcrumb builder ───────────────────────────────────────────────────────

type Crumb = { label: string; href?: string };

function buildCrumbs(pathname: string): Crumb[] {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length <= 1) return [];
  const crumbs: Crumb[] = [{ label: "Dashboard", href: "/dashboard" }];
  if (parts[1] === "groups" && parts[2]) {
    const category = parts[2].toUpperCase();
    crumbs.push({ label: category, href: `/dashboard/groups/${parts[2]}` });
    if (parts[3] === "athletes" && parts[4]) {
      crumbs.push({ label: "Athlete" });
    }
  } else if (parts[1] === "sessions" && parts[2]) {
    crumbs.push({ label: `Session #${parts[2]}` });
  } else if (parts[1] === "profile") {
    crumbs.push({ label: "Profile" });
  }
  return crumbs;
}

// ─── Notification types ───────────────────────────────────────────────────────

type Notification = {
  id: number;
  type: string;
  message: string;
  link: string | null;
  read: boolean;
  createdAt: string;
};

function timeAgo(dateStr: string): string {
  const secs = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (secs < 60)   return "just now";
  if (secs < 3600) return `${Math.floor(secs / 60)}m ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)}h ago`;
  return `${Math.floor(secs / 86400)}d ago`;
}

// ─── Notification bell ────────────────────────────────────────────────────────

function NotificationBell() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const unread = notifications.filter((n) => !n.read).length;

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) return;
      const d = await res.json();
      setNotifications(d.notifications ?? []);
    } catch {}
  };

  // Poll every 60s when tab is focused
  useEffect(() => {
    fetchNotifications();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") fetchNotifications();
    }, 60_000);
    return () => clearInterval(id);
  }, []);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const markRead = async (n: Notification) => {
    if (!n.read) {
      await fetch(`/api/notifications/${n.id}/read`, { method: "PUT" });
      setNotifications((prev) => prev.map((x) => x.id === n.id ? { ...x, read: true } : x));
    }
    setOpen(false);
    if (n.link) router.push(n.link);
  };

  const markAllRead = async () => {
    await fetch("/api/notifications/read-all", { method: "PUT" });
    setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
  };

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative flex items-center justify-center w-8 h-8 rounded-lg border border-af-border hover:border-af-border-strong hover:bg-af-elevated transition-colors text-af-muted hover:text-af-text"
      >
        <IconBell size={16} />
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-af-accent text-af-base text-[0.55rem] font-bold flex items-center justify-center leading-none">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-10 w-80 bg-af-surface border border-af-border rounded-2xl shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-af-border">
            <span className="text-xs font-bold uppercase tracking-widest text-af-muted">Notifications</span>
            {unread > 0 && (
              <button onClick={markAllRead} className="text-[0.65rem] text-af-accent hover:underline font-semibold">
                Mark all read
              </button>
            )}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-af-border">
            {notifications.length === 0 ? (
              <p className="text-sm text-af-dim text-center py-8">No notifications yet.</p>
            ) : (
              notifications.slice(0, 10).map((n) => (
                <button
                  key={n.id}
                  onClick={() => markRead(n)}
                  className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors hover:bg-af-elevated ${!n.read ? "bg-af-accent/5" : ""}`}
                >
                  <span className={`mt-1 w-1.5 h-1.5 rounded-full shrink-0 ${!n.read ? "bg-af-accent" : "bg-af-border-strong"}`} />
                  <div className="min-w-0 flex-1">
                    <p className={`text-xs leading-snug ${!n.read ? "text-af-text font-medium" : "text-af-muted"}`}>
                      {n.message}
                    </p>
                    <p className="text-[0.6rem] text-af-dim mt-0.5">{timeAgo(n.createdAt)}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

interface DashboardHeaderProps {
  athleteName?: string;
}

export function DashboardHeader({ athleteName }: DashboardHeaderProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user as any;

  const crumbs = buildCrumbs(pathname ?? "");
  if (athleteName && crumbs.length > 0) {
    crumbs[crumbs.length - 1].label = athleteName;
  }

  async function handleSignOut() {
    await signOut();
    router.push("/sign-in");
  }

  return (
    <header className="bg-af-surface border-b border-af-border sticky top-0 z-20 font-body">
      <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 h-14 flex items-center gap-6">

        {/* Logo */}
        <Link href="/dashboard" className="shrink-0">
          <span className="font-display font-extrabold text-xl tracking-tight text-af-text">
            athlete<span className="text-af-accent">flow</span>
          </span>
        </Link>

        {/* Separator + breadcrumbs */}
        {crumbs.length > 0 && (
          <>
            <div className="w-px h-5 bg-af-border shrink-0" />
            <nav className="flex items-center gap-1.5 min-w-0">
              {crumbs.map((crumb, i) => {
                const isLast = i === crumbs.length - 1;
                return (
                  <span key={i} className="flex items-center gap-1.5 min-w-0">
                    {i > 0 && <IconChevronRight size={13} className="text-af-border-strong shrink-0" />}
                    {crumb.href && !isLast ? (
                      <Link href={crumb.href} className="text-sm text-af-muted hover:text-af-text transition-colors truncate">
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className={`text-sm truncate ${isLast ? "text-af-text font-medium" : "text-af-muted"}`}>
                        {crumb.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </nav>
          </>
        )}

        {/* Admin nav */}
        {user?.role === "ADMIN" && (
          <nav className="flex items-center gap-1 ml-2">
            {[
              { href: "/admin",          label: "Overview", icon: IconLayoutDashboard },
              { href: "/admin/coaches",  label: "Coaches",  icon: IconUserCheck },
              { href: "/admin/athletes", label: "Athletes", icon: IconUsers },
              { href: "/admin/groups",   label: "Groups",   icon: IconLayoutGrid },
            ].map(({ href, label, icon: Icon }) => {
              const active = pathname === href || (href !== "/admin" && pathname?.startsWith(href));
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? "bg-af-accent/10 text-af-accent border border-af-accent/20"
                      : "text-af-muted hover:text-af-text hover:bg-af-elevated border border-transparent"
                  }`}
                >
                  <Icon size={13} />
                  <span className="hidden sm:inline">{label}</span>
                </Link>
              );
            })}
          </nav>
        )}

        <div className="flex-1" />

        {/* Right side: bell + user + sign out */}
        <div className="flex items-center gap-3 shrink-0">
          <NotificationBell />

          {user?.name && (
            <Link
              href="/dashboard/profile"
              className="hidden sm:flex items-center gap-2.5 rounded-lg px-1.5 py-1 -mx-1.5 transition-colors hover:bg-af-elevated group/profile"
            >
              <div className="w-7 h-7 rounded-lg bg-af-accent/15 border border-af-accent/20 flex items-center justify-center font-display font-bold text-xs text-af-accent group-hover/profile:bg-af-accent/25 transition-colors">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm text-af-muted group-hover/profile:text-af-text transition-colors">{user.name}</span>
            </Link>
          )}
          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 text-sm text-af-muted px-3 py-1.5 rounded-lg border border-transparent transition-colors hover:text-af-text hover:border-af-border hover:bg-af-elevated cursor-pointer"
          >
            <IconLogout size={15} />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
