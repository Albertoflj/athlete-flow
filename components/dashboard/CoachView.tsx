"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import { IconUpload, IconUsers, IconCalendar, IconChevronRight } from "@tabler/icons-react";
import { DashboardHeader } from "./DashboardHeader";
import ImportSessionModal from "@/components/import/ImportSessionModal";

// ─── Types ────────────────────────────────────────────────────────────────────

type Group = {
  id: number;
  name: string;
  ageCategory: string;
  sport: string;
  _count: { athletes: number };
  sessions: { date: string; type: string }[];
};

type SessionUser = { name: string | null; email: string };
interface CoachViewProps { user: SessionUser; }

// ─── Category config ──────────────────────────────────────────────────────────

const categoryMeta: Record<string, { text: string; bg: string; border: string; bar: string; init: string }> = {
  U15:    { text: "text-sky-400",     bg: "bg-sky-400/10",     border: "border-sky-400/20",     bar: "from-sky-400/60",     init: "text-sky-400 bg-sky-400/10 border-sky-400/20" },
  U17:    { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", bar: "from-emerald-400/60", init: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20" },
  U19:    { text: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20",   bar: "from-amber-400/60",   init: "text-amber-400 bg-amber-400/10 border-amber-400/20" },
  SENIOR: { text: "text-rose-400",    bg: "bg-rose-400/10",    border: "border-rose-400/20",    bar: "from-rose-400/60",    init: "text-rose-400 bg-rose-400/10 border-rose-400/20" },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function timeAgo(dateStr: string): string {
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(dateStr));
}

// ─── Group Card ───────────────────────────────────────────────────────────────

function GroupCard({ group, slug }: { group: Group; slug: string }) {
  const meta = categoryMeta[group.ageCategory];
  const lastSession = group.sessions[0];

  return (
    <Link href={`/dashboard/groups/${slug}`} className="block group/card">
      <div className="relative overflow-hidden bg-af-surface border border-af-border rounded-2xl p-5 h-full flex flex-col transition-all duration-200 hover:border-af-border-strong hover:shadow-[0_4px_32px_rgba(0,0,0,0.4)]">
        {/* Top accent bar */}
        {meta && (
          <div className={`absolute top-0 left-0 right-0 h-0.5 bg-linear-to-r ${meta.bar} to-transparent`} />
        )}

        {/* Category + sport */}
        <div className="flex items-start justify-between mb-4">
          {meta ? (
            <span className={`font-display font-bold text-[0.65rem] tracking-widest uppercase px-2 py-0.5 rounded-md border ${meta.text} ${meta.bg} ${meta.border}`}>
              {group.ageCategory === "SENIOR" ? "Senior" : group.ageCategory}
            </span>
          ) : (
            <span className="text-xs text-af-dim px-2 py-0.5 border border-af-border rounded-md">{group.ageCategory}</span>
          )}
          <span className="text-[0.7rem] text-af-dim">{group.sport}</span>
        </div>

        {/* Name */}
        <h3 className="font-display font-bold text-xl tracking-tight text-af-text mb-2 leading-tight">
          {group.name}
        </h3>

        {/* Athlete count */}
        <div className="flex items-center gap-1.5 text-af-muted text-xs mb-auto">
          <IconUsers size={12} />
          <span>{group._count.athletes} {group._count.athletes === 1 ? "athlete" : "athletes"}</span>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-af-border">
          <div className="flex items-center gap-1.5 text-af-dim text-[0.7rem]">
            <IconCalendar size={11} />
            <span>{lastSession ? `Last session ${timeAgo(lastSession.date)}` : "No sessions yet"}</span>
          </div>
          <IconChevronRight
            size={14}
            className="text-af-border-strong transition-colors duration-200 group-hover/card:text-af-accent"
          />
        </div>
      </div>
    </Link>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function CoachView({ user }: CoachViewProps) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    fetch("/api/groups")
      .then((r) => r.json())
      .then((d) => setGroups(d.groups ?? []))
      .finally(() => setLoading(false));
  }, []);

  const totalAthletes = groups.reduce((sum, g) => sum + g._count.athletes, 0);

  return (
    <main className="min-h-screen bg-af-base font-body">
      <DashboardHeader />

      <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8">

        {/* Page header */}
        <div className="mb-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">
              My Groups
            </h1>
            <p className="text-sm text-af-dim mt-1">{user.name || user.email}</p>
          </div>

          <button
            onClick={() => setImportOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-af-elevated border border-af-border rounded-xl text-af-muted text-sm font-medium transition-colors hover:border-af-border-strong hover:text-af-text cursor-pointer whitespace-nowrap"
          >
            <IconUpload size={15} />
            Import Session
          </button>
        </div>

        {/* Summary bar */}
        {!loading && groups.length > 0 && (
          <div className="flex items-center gap-6 mb-8 pb-6 border-b border-af-border">
            {[
              { label: "Groups", value: String(groups.length) },
              { label: "Athletes", value: String(totalAthletes) },
              {
                label: "Last Activity",
                value: (() => {
                  const all = groups.flatMap((g) => g.sessions);
                  if (!all.length) return "—";
                  const latest = [...all].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())[0];
                  return timeAgo(latest.date);
                })(),
              },
            ].map(({ label, value }) => (
              <div key={label}>
                <div className="font-display font-bold text-2xl tracking-tight text-af-text leading-none">{value}</div>
                <div className="text-[0.65rem] text-af-dim uppercase tracking-widest mt-1">{label}</div>
              </div>
            ))}
          </div>
        )}

        <ImportSessionModal open={importOpen} onClose={() => setImportOpen(false)} />

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Spinner size="lg" className="text-af-border" />
          </div>
        ) : groups.length === 0 ? (
          <p className="text-af-dim text-sm">No groups yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {groups.map((group) => (
              <GroupCard
                key={group.id}
                group={group}
                slug={group.ageCategory.toLowerCase()}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
