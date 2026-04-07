"use client";

import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { useSession, signOut } from "@/lib/auth-client";
import { IconLogout, IconChevronRight } from "@tabler/icons-react";

// ─── Breadcrumb builder ───────────────────────────────────────────────────────

type Crumb = { label: string; href?: string };

function buildCrumbs(pathname: string): Crumb[] {
  const parts = pathname.split("/").filter(Boolean);
  // parts: ["dashboard"] | ["dashboard","groups","u15"] | ["dashboard","groups","u15","athletes","127"]

  if (parts.length <= 1) return []; // root dashboard — no breadcrumb needed

  const crumbs: Crumb[] = [{ label: "Dashboard", href: "/dashboard" }];

  if (parts[1] === "groups" && parts[2]) {
    const category = parts[2].toUpperCase();
    crumbs.push({ label: category, href: `/dashboard/groups/${parts[2]}` });

    if (parts[3] === "athletes" && parts[4]) {
      crumbs.push({ label: "Athlete" }); // name unknown without data — kept generic
    }
  }

  return crumbs;
}

// ─── Component ────────────────────────────────────────────────────────────────

interface DashboardHeaderProps {
  /** Optional: pass athlete name to show in the last breadcrumb crumb */
  athleteName?: string;
}

export function DashboardHeader({ athleteName }: DashboardHeaderProps = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();
  const user = session?.user as any;

  const crumbs = buildCrumbs(pathname ?? "");

  // Patch last crumb with actual athlete name if provided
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
                      <Link
                        href={crumb.href}
                        className="text-sm text-af-muted hover:text-af-text transition-colors truncate"
                      >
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

        {/* Spacer */}
        <div className="flex-1" />

        {/* User + sign out */}
        <div className="flex items-center gap-4 shrink-0">
          {user?.name && (
            <div className="hidden sm:flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-af-accent/15 border border-af-accent/20 flex items-center justify-center font-display font-bold text-xs text-af-accent">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <span className="text-sm text-af-muted">{user.name}</span>
            </div>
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
