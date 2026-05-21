import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AgeCategory } from "@/generated/prisma/enums";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { IconUsers, IconCalendar, IconActivity, IconAlertTriangle, IconDownload } from "@tabler/icons-react";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import AthleteRoster from "@/components/athletes/AthleteRoster";
import NewSessionButton from "@/components/sessions/NewSessionButton";

// ─── Design maps ──────────────────────────────────────────────────────────────

const categoryMeta: Record<string, { text: string; bg: string; border: string; bar: string }> = {
  U13:    { text: "text-violet-400",  bg: "bg-violet-400/10",  border: "border-violet-400/20",  bar: "from-violet-400/50" },
  U15:    { text: "text-sky-400",     bg: "bg-sky-400/10",     border: "border-sky-400/20",     bar: "from-sky-400/50" },
  U17:    { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", bar: "from-emerald-400/50" },
  U19:    { text: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20",   bar: "from-amber-400/50" },
  SENIOR: { text: "text-rose-400",    bg: "bg-rose-400/10",    border: "border-rose-400/20",    bar: "from-rose-400/50" },
};

const sessionTypeMeta: Record<string, { text: string; bg: string }> = {
  TRAINING: { text: "text-blue-400",   bg: "bg-blue-400/10" },
  MATCH:    { text: "text-violet-400", bg: "bg-violet-400/10" },
  TEST:     { text: "text-cyan-400",   bg: "bg-cyan-400/10" },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(date));
}

function timeAgo(date: Date): string {
  const days = Math.floor((Date.now() - new Date(date).getTime()) / 86_400_000);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 7) return `${days}d ago`;
  return formatDate(date);
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function GroupDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ageCategory = slug.toUpperCase() as AgeCategory;
  if (!Object.values(AgeCategory).includes(ageCategory)) notFound();

  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });
  if (!session?.user) redirect("/sign-in");

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) redirect("/dashboard");

  const group = await prisma.group.findFirst({ where: { ageCategory, coachId: coach.id } });
  if (!group) notFound();

  const [athletes, sessions] = await Promise.all([
    prisma.athlete.findMany({
      where: { groupId: group.id },
      include: {
        user: { select: { name: true, dateOfBirth: true } },
        sessionData: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { alertLevel: true, hrAvg: true, distance: true },
        },
        conditions: {
          where: { seenByCoach: false },
          select: { id: true },
          take: 1,
        },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.trainingSession.findMany({
      where: { groupId: group.id },
      orderBy: { date: "desc" },
      take: 8,
      select: {
        id: true, type: true, date: true, duration: true,
        avgCardioLoad: true, avgHrPercent: true, avgDistance: true,
        _count: { select: { athleteData: true } },
      },
    }),
  ]);

  const meta = categoryMeta[ageCategory];
  const lastSession = sessions[0];

  // Alert heatmap buckets
  const alertBuckets: Record<string, { name: string; color: string; dot: string; athletes: string[] }> = {
    CRITICAL:       { name: "Critical",       color: "text-rose-400",    dot: "bg-rose-400",    athletes: [] },
    SYSTEMIC_ALERT: { name: "Systemic Alert", color: "text-orange-400",  dot: "bg-orange-400",  athletes: [] },
    ACCUMULATION:   { name: "Accumulation",   color: "text-amber-400",   dot: "bg-amber-400",   athletes: [] },
    NORMAL:         { name: "Normal",         color: "text-emerald-400", dot: "bg-emerald-400", athletes: [] },
  };
  for (const a of athletes) {
    const level = a.sessionData[0]?.alertLevel ?? "NORMAL";
    const name = a.user.name ?? "—";
    alertBuckets[level]?.athletes.push(name);
  }
  const criticalOrAlert = alertBuckets["CRITICAL"].athletes.length + alertBuckets["SYSTEMIC_ALERT"].athletes.length;

  return (
    <main className="min-h-screen bg-af-base font-body text-af-text">
      <DashboardHeader />

      <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8 space-y-8">

        {/* ── Hero section ── */}
        <div className="relative bg-af-surface border border-af-border rounded-2xl overflow-hidden">
          {/* Accent top bar */}
          {meta && (
            <div className={`absolute top-0 left-0 right-0 h-0.5 bg-linear-to-r ${meta.bar} to-transparent`} />
          )}
          <div className="px-8 py-6 flex flex-wrap items-center justify-between gap-6">
            {/* Group identity */}
            <div className="flex items-center gap-4">
              <div>
                <div className="flex items-center gap-3 mb-1">
                  <h1 className="font-display font-bold text-4xl tracking-tight text-af-text leading-none">
                    {group.name}
                  </h1>
                  {meta && (
                    <span className={`font-display font-bold text-xs tracking-widest uppercase px-2.5 py-1 rounded-lg border ${meta.text} ${meta.bg} ${meta.border}`}>
                      {ageCategory === "SENIOR" ? "Senior" : ageCategory}
                    </span>
                  )}
                </div>
                <p className="text-af-muted text-sm mt-1">{group.sport}</p>
              </div>
            </div>

            {/* Quick stats + action */}
            <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <NewSessionButton groupId={group.id} />
              <a
                href={`/api/coach/groups/${slug}/export-pdf`}
                download
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-4 py-2 rounded-xl transition-colors"
              >
                <IconDownload size={13} />
                PDF
              </a>
              <a
                href={`/api/coach/groups/${slug}/export`}
                download
                className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-4 py-2 rounded-xl transition-colors"
              >
                <IconDownload size={13} />
                Excel
              </a>
            </div>
            <div className="flex items-center gap-8 divide-x divide-af-border">
              {[
                { icon: <IconUsers size={16} />, label: "Athletes", value: String(athletes.length) },
                { icon: <IconCalendar size={16} />, label: "Sessions", value: String(sessions.length) },
                { icon: <IconActivity size={16} />, label: "Last session", value: lastSession ? timeAgo(lastSession.date) : "—" },
                ...(criticalOrAlert > 0 ? [{ icon: <IconActivity size={16} />, label: "Alerts", value: String(criticalOrAlert) }] : []),
              ].map(({ icon, label, value }, i) => (
                <div key={label} className={`${i > 0 ? "pl-8" : ""}`}>
                  <div className="flex items-center gap-1.5 text-af-dim text-xs uppercase tracking-widest mb-1">
                    {icon} {label}
                  </div>
                  <div className={`font-display font-bold text-3xl tracking-tight leading-none ${label === "Alerts" ? "text-rose-400" : "text-af-text"}`}>
                    {value}
                  </div>
                </div>
              ))}
            </div>
            </div>
          </div>
        </div>

        {/* ── Team Readiness Heatmap ── */}
        <div className="bg-af-surface border border-af-border rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-af-border flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-xs font-semibold text-af-dim uppercase tracking-widest">
              <IconAlertTriangle size={13} /> Team Readiness
            </h2>
            <span className="text-xs text-af-dim">{athletes.length} athletes</span>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-af-border">
            {Object.entries(alertBuckets).map(([level, bucket]) => {
              const pct = athletes.length > 0 ? Math.round((bucket.athletes.length / athletes.length) * 100) : 0;
              return (
                <div key={level} className="px-5 py-4 space-y-3">
                  {/* Label + count */}
                  <div className="flex items-center justify-between">
                    <div className={`flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-widest ${bucket.color}`}>
                      <span className={`w-2 h-2 rounded-full ${bucket.dot}`} />
                      {bucket.name}
                    </div>
                    <span className="font-display font-bold text-xl leading-none text-af-text">{bucket.athletes.length}</span>
                  </div>
                  {/* Progress bar */}
                  <div className="h-1 bg-af-elevated rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${bucket.dot} transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                  {/* Athlete names */}
                  <div className="space-y-1 min-h-10">
                    {bucket.athletes.length === 0 ? (
                      <p className="text-[0.7rem] text-af-dim italic">None</p>
                    ) : (
                      bucket.athletes.slice(0, 5).map((name) => (
                        <p key={name} className="text-xs text-af-muted truncate">{name}</p>
                      ))
                    )}
                    {bucket.athletes.length > 5 && (
                      <p className="text-[0.65rem] text-af-dim">+{bucket.athletes.length - 5} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* ── Main layout: roster (wide) + sessions sidebar ── */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6">

          {/* ── Athlete roster ── */}
          <AthleteRoster athletes={athletes} slug={slug} meta={meta} />

          {/* ── Sessions sidebar ── */}
          <section>
            <h2 className="flex items-center gap-2 text-xs font-semibold text-af-dim uppercase tracking-widest mb-4">
              <IconCalendar size={13} /> Recent Sessions
            </h2>

            {sessions.length === 0 ? (
              <p className="text-af-dim text-sm">No sessions yet.</p>
            ) : (
              <div className="space-y-2">
                {sessions.map((s) => {
                  const typeMeta = sessionTypeMeta[s.type];
                  return (
                    <Link key={s.id} href={`/dashboard/sessions/${s.id}`} className="block bg-af-surface border border-af-border rounded-xl px-4 py-3.5 hover:border-af-accent/30 transition-colors">
                      {/* Top row */}
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="flex items-center gap-2">
                          {typeMeta && (
                            <span className={`font-display font-bold text-[0.6rem] tracking-widest uppercase px-2 py-0.5 rounded-md ${typeMeta.text} ${typeMeta.bg}`}>
                              {s.type}
                            </span>
                          )}
                          <span className="text-sm font-medium text-af-text">{formatDate(s.date)}</span>
                        </div>
                        <span className="text-xs text-af-dim">{s.duration} min</span>
                      </div>
                      {/* Stats row */}
                      <div className="flex flex-wrap gap-3">
                        {s.avgHrPercent  != null && (
                          <span className="text-xs text-af-muted">HR {s.avgHrPercent.toFixed(0)}%</span>
                        )}
                        {s.avgDistance   != null && (
                          <span className="text-xs text-af-muted">{(s.avgDistance / 1000).toFixed(1)} km</span>
                        )}
                        {s.avgCardioLoad != null && (
                          <span className="text-xs text-af-muted">Load {s.avgCardioLoad.toFixed(0)}</span>
                        )}
                        <span className="text-xs text-af-dim ml-auto">{s._count.athleteData} athletes</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

        </div>
      </div>
    </main>
  );
}
