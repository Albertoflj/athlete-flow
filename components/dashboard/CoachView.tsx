"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import { IconUpload, IconUsers, IconCalendar, IconChevronRight, IconAlertTriangle } from "@tabler/icons-react";
import { DashboardHeader } from "./DashboardHeader";
import ImportSessionModal from "@/components/import/ImportSessionModal";
import CoachChatbot from "@/components/chatbot/CoachChatbot";
import { useCoachLive } from "@/lib/use-coach-live";

// ─── Types ────────────────────────────────────────────────────────────────────

type Group = {
  id: number;
  name: string;
  ageCategory: string;
  sport: string;
  _count: { athletes: number };
  sessions: { date: string; type: string }[];
  alertCounts: { atRisk: number; critical: number };
};

type ActivitySession = {
  id: number;
  date: string;
  type: string;
  athleteCount: number;
  group: { id: number; name: string; ageCategory: string };
};

type SessionUser = { name: string | null; email: string };
interface CoachViewProps { user: SessionUser; }

// athleteId → display name + group slug, used to label/link live entries
type AthleteMeta = { name: string; slug: string };

// ─── Category config ──────────────────────────────────────────────────────────

const sessionTypeMeta: Record<string, { text: string; bg: string; label: string }> = {
  TRAINING: { text: "text-blue-400",   bg: "bg-blue-400/10",   label: "Training" },
  MATCH:    { text: "text-violet-400", bg: "bg-violet-400/10", label: "Match"    },
  TEST:     { text: "text-cyan-400",   bg: "bg-cyan-400/10",   label: "Test"     },
};

const categoryMeta: Record<string, { text: string; bg: string; border: string; bar: string; init: string }> = {
  U13:    { text: "text-violet-400",  bg: "bg-violet-400/10",  border: "border-violet-400/20",  bar: "from-violet-400/60",  init: "text-violet-400 bg-violet-400/10 border-violet-400/20" },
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

        {/* Athlete count + alert badge */}
        <div className="flex items-center gap-3 mb-auto">
          <div className="flex items-center gap-1.5 text-af-muted text-xs">
            <IconUsers size={12} />
            <span>{group._count.athletes} {group._count.athletes === 1 ? "athlete" : "athletes"}</span>
          </div>
          {group.alertCounts?.atRisk > 0 && (
            <span className="inline-flex items-center gap-1 text-[0.6rem] font-semibold px-1.5 py-0.5 rounded-md bg-rose-500/10 border border-rose-500/20 text-rose-400">
              <IconAlertTriangle size={9} />
              {group.alertCounts.atRisk} at risk
            </span>
          )}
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
  const [activity, setActivity] = useState<ActivitySession[]>([]);
  const [loading, setLoading] = useState(true);
  const [importOpen, setImportOpen] = useState(false);
  const [athleteMeta, setAthleteMeta] = useState<Map<number, AthleteMeta>>(new Map());

  const { liveList } = useCoachLive();

  useEffect(() => {
    Promise.all([
      fetch("/api/groups").then((r) => r.json()),
      fetch("/api/coach/activity").then((r) => r.json()),
    ])
      .then(([groupData, activityData]) => {
        setGroups(groupData.groups ?? []);
        setActivity(activityData.sessions ?? []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Build an athleteId → { name, slug } lookup so live entries (which only carry
  // athleteId) can be labelled and deep-linked. One fetch per group; groups are few.
  useEffect(() => {
    if (groups.length === 0) return;
    let cancelled = false;

    Promise.all(
      groups.map((g) =>
        fetch(`/api/coach/athletes?groupId=${g.id}`)
          .then((r) => r.json())
          .then((data) => ({ slug: g.ageCategory.toLowerCase(), athletes: data.athletes ?? [] }))
          .catch(() => ({ slug: g.ageCategory.toLowerCase(), athletes: [] as { id: number; name: string }[] })),
      ),
    ).then((results) => {
      if (cancelled) return;
      const map = new Map<number, AthleteMeta>();
      for (const { slug, athletes } of results) {
        for (const a of athletes as { id: number; name: string }[]) {
          map.set(a.id, { name: a.name, slug });
        }
      }
      setAthleteMeta(map);
    });

    return () => {
      cancelled = true;
    };
  }, [groups]);

  const totalAthletes = groups.reduce((sum, g) => sum + g._count.athletes, 0);
  const totalAtRisk   = groups.reduce((sum, g) => sum + (g.alertCounts?.atRisk ?? 0), 0);
  const totalCritical = groups.reduce((sum, g) => sum + (g.alertCounts?.critical ?? 0), 0);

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
          <div className="flex flex-wrap items-center gap-6 mb-8 pb-6 border-b border-af-border">
            {/* Base stats */}
            {[
              { label: "Groups",   value: String(groups.length) },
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

            <div className="w-px h-8 bg-af-border" />

            {/* Athletes at Risk */}
            <div className="flex items-center gap-2">
              {totalAtRisk > 0 && (
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-400" />
                </span>
              )}
              <div>
                <div className={`font-display font-bold text-2xl tracking-tight leading-none ${totalAtRisk > 0 ? "text-orange-400" : "text-af-text"}`}>
                  {totalAtRisk}
                </div>
                <div className="text-[0.65rem] text-af-dim uppercase tracking-widest mt-1">At Risk</div>
              </div>
            </div>

            {/* Critical alerts */}
            <div className="flex items-center gap-2">
              {totalCritical > 0 && (
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500" />
                </span>
              )}
              <div>
                <div className={`font-display font-bold text-2xl tracking-tight leading-none ${totalCritical > 0 ? "text-rose-400" : "text-af-text"}`}>
                  {totalCritical}
                </div>
                <div className="text-[0.65rem] text-af-dim uppercase tracking-widest mt-1">Critical</div>
              </div>
            </div>
          </div>
        )}

        {/* Training-now strip */}
        {liveList.length > 0 && (
          <div className="mb-8">
            <h2 className="flex items-center gap-2 text-xs font-semibold text-af-dim uppercase tracking-widest mb-3">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-400" />
              </span>
              Se antrenează acum · {liveList.length}
            </h2>
            <div className="flex flex-wrap gap-2">
              {liveList.map((entry) => {
                const info = athleteMeta.get(entry.athleteId);
                const label = info?.name || `Atlet #${entry.athleteId}`;
                const chip = (
                  <span className="inline-flex items-center gap-2 bg-af-surface border border-green-400/20 rounded-xl pl-2.5 pr-3 py-1.5 text-sm transition-colors hover:border-green-400/40">
                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse shrink-0" />
                    <span className="font-medium text-af-text truncate max-w-[10rem]">{label}</span>
                    {typeof entry.hr === "number" && (
                      <span className="text-xs text-green-400 tabular-nums">{entry.hr} bpm</span>
                    )}
                  </span>
                );
                return info ? (
                  <Link
                    key={entry.athleteId}
                    href={`/dashboard/groups/${info.slug}/athletes/${entry.athleteId}?tab=live`}
                    className="block"
                  >
                    {chip}
                  </Link>
                ) : (
                  <div key={entry.athleteId}>{chip}</div>
                );
              })}
            </div>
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
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {groups.map((group) => (
                <GroupCard
                  key={group.id}
                  group={group}
                  slug={group.ageCategory.toLowerCase()}
                />
              ))}
            </div>

            {/* Recent Activity Feed */}
            {activity.length > 0 && (
              <div className="mt-10">
                <h2 className="text-xs font-semibold text-af-dim uppercase tracking-widest mb-4 flex items-center gap-2">
                  <IconCalendar size={13} /> Recent Activity
                </h2>
                <div className="bg-af-surface border border-af-border rounded-2xl divide-y divide-af-border overflow-hidden">
                  {activity.map((s) => {
                    const typeMeta = sessionTypeMeta[s.type] ?? { text: "text-af-muted", bg: "bg-af-elevated", label: s.type };
                    const catMeta = categoryMeta[s.group.ageCategory];
                    return (
                      <a key={s.id} href={`/dashboard/sessions/${s.id}`} className="flex items-center gap-4 px-5 py-3.5 hover:bg-af-elevated transition-colors group/row">
                        {/* Group name + category */}
                        <div className="flex items-center gap-2 w-40 shrink-0 min-w-0">
                          {catMeta && (
                            <span className={`text-[0.55rem] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded border ${catMeta.text} ${catMeta.bg} ${catMeta.border} shrink-0`}>
                              {s.group.ageCategory === "SENIOR" ? "SEN" : s.group.ageCategory}
                            </span>
                          )}
                          <span className="text-sm font-medium text-af-text truncate">{s.group.name}</span>
                        </div>
                        {/* Session type */}
                        <span className={`text-[0.65rem] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md shrink-0 ${typeMeta.text} ${typeMeta.bg}`}>
                          {typeMeta.label}
                        </span>
                        {/* Date */}
                        <span className="text-xs text-af-dim">{timeAgo(s.date)}</span>
                        <div className="flex-1" />
                        {/* Athlete count */}
                        <div className="flex items-center gap-1.5 text-af-muted text-xs shrink-0">
                          <IconUsers size={12} />
                          <span>{s.athleteCount}</span>
                        </div>
                        <IconChevronRight size={13} className="text-af-border group-hover/row:text-af-accent transition-colors shrink-0" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <CoachChatbot />
    </main>
  );
}
