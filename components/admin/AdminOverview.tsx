"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import { IconUsers, IconUserCheck, IconLayoutGrid, IconCalendar, IconChevronRight } from "@tabler/icons-react";

type OverviewData = {
  counts: { coaches: number; athletes: number; groups: number; sessions: number };
  recentCoaches: { id: number; name: string | null; email: string; createdAt: string }[];
  recentGroups: { id: number; name: string; ageCategory: string; sport: string; athleteCount: number; coachName: string | null }[];
};

const categoryColor: Record<string, string> = {
  U13:    "text-violet-400 bg-violet-400/10 border-violet-400/20",
  U15:    "text-sky-400 bg-sky-400/10 border-sky-400/20",
  U17:    "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  U19:    "text-amber-400 bg-amber-400/10 border-amber-400/20",
  SENIOR: "text-rose-400 bg-rose-400/10 border-rose-400/20",
};

function timeAgo(dateStr: string) {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(dateStr));
}

export default function AdminOverview({ user }: { user: { name: string | null; email: string } }) {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const stats = [
    { label: "Coaches",  value: data?.counts.coaches  ?? 0, icon: IconUserCheck,   href: "/admin/coaches" },
    { label: "Athletes", value: data?.counts.athletes ?? 0, icon: IconUsers,        href: "/admin/athletes" },
    { label: "Groups",   value: data?.counts.groups   ?? 0, icon: IconLayoutGrid,   href: "/admin/groups" },
    { label: "Sessions", value: data?.counts.sessions ?? 0, icon: IconCalendar,     href: null },
  ];

  return (
    <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8">
      <div className="mb-8">
        <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">
          Club Admin
        </h1>
        <p className="text-sm text-af-dim mt-1">{user.name || user.email}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
        {stats.map(({ label, value, icon: Icon, href }) => {
          const inner = (
            <div className="bg-af-surface border border-af-border rounded-2xl p-5 flex items-center gap-4 hover:border-af-border-strong transition-colors">
              <div className="w-10 h-10 rounded-xl bg-af-accent/10 border border-af-accent/20 flex items-center justify-center shrink-0">
                <Icon size={18} className="text-af-accent" />
              </div>
              <div>
                <div className="font-display font-bold text-2xl tracking-tight text-af-text leading-none">
                  {loading ? "—" : value}
                </div>
                <div className="text-[0.65rem] text-af-dim uppercase tracking-widest mt-1">{label}</div>
              </div>
            </div>
          );
          return href ? <Link key={label} href={href}>{inner}</Link> : <div key={label}>{inner}</div>;
        })}
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Spinner size="lg" className="text-af-border" /></div>
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          {/* Recent Coaches */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-af-dim uppercase tracking-widest">Recent Coaches</h2>
              <Link href="/admin/coaches" className="text-[0.65rem] text-af-accent hover:underline">View all</Link>
            </div>
            <div className="bg-af-surface border border-af-border rounded-2xl divide-y divide-af-border overflow-hidden">
              {data?.recentCoaches.length === 0 ? (
                <p className="text-sm text-af-dim text-center py-8">No coaches yet.</p>
              ) : (
                data?.recentCoaches.map((c) => (
                  <div key={c.id} className="flex items-center gap-3 px-5 py-3.5">
                    <div className="w-7 h-7 rounded-lg bg-af-accent/10 border border-af-accent/20 flex items-center justify-center font-display font-bold text-xs text-af-accent shrink-0">
                      {(c.name ?? c.email).charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-af-text truncate">{c.name ?? "—"}</p>
                      <p className="text-[0.65rem] text-af-dim truncate">{c.email}</p>
                    </div>
                    <span className="text-[0.65rem] text-af-dim shrink-0">{timeAgo(c.createdAt)}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Groups */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-af-dim uppercase tracking-widest">Recent Groups</h2>
              <Link href="/admin/groups" className="text-[0.65rem] text-af-accent hover:underline">View all</Link>
            </div>
            <div className="bg-af-surface border border-af-border rounded-2xl divide-y divide-af-border overflow-hidden">
              {data?.recentGroups.length === 0 ? (
                <p className="text-sm text-af-dim text-center py-8">No groups yet.</p>
              ) : (
                data?.recentGroups.map((g) => (
                  <div key={g.id} className="flex items-center gap-3 px-5 py-3.5">
                    <span className={`text-[0.55rem] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded border ${categoryColor[g.ageCategory] ?? "text-af-muted bg-af-elevated border-af-border"} shrink-0`}>
                      {g.ageCategory === "SENIOR" ? "SEN" : g.ageCategory}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-af-text truncate">{g.name}</p>
                      <p className="text-[0.65rem] text-af-dim truncate">{g.coachName} · {g.athleteCount} athletes</p>
                    </div>
                    <span className="text-[0.65rem] text-af-dim shrink-0">{g.sport}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
