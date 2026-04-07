import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AgeCategory } from "@/generated/prisma/enums";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { IconChevronRight, IconUsers, IconCalendar, IconActivity } from "@tabler/icons-react";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";

// ─── Design maps ──────────────────────────────────────────────────────────────

const categoryMeta: Record<string, { text: string; bg: string; border: string; bar: string }> = {
  U15:    { text: "text-sky-400",     bg: "bg-sky-400/10",     border: "border-sky-400/20",     bar: "from-sky-400/50" },
  U17:    { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", bar: "from-emerald-400/50" },
  U19:    { text: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20",   bar: "from-amber-400/50" },
  SENIOR: { text: "text-rose-400",    bg: "bg-rose-400/10",    border: "border-rose-400/20",    bar: "from-rose-400/50" },
};

const alertMeta: Record<string, { text: string; bg: string; border: string; dot: string; label: string }> = {
  NORMAL:         { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", dot: "bg-emerald-400", label: "Normal" },
  ACCUMULATION:   { text: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20",   dot: "bg-amber-400",   label: "Accumulation" },
  SYSTEMIC_ALERT: { text: "text-orange-400",  bg: "bg-orange-400/10",  border: "border-orange-400/20",  dot: "bg-orange-400",  label: "Systemic Alert" },
  CRITICAL:       { text: "text-rose-400",    bg: "bg-rose-400/10",    border: "border-rose-400/20",    dot: "bg-rose-400",    label: "Critical" },
};

const sessionTypeMeta: Record<string, { text: string; bg: string }> = {
  TRAINING: { text: "text-blue-400",   bg: "bg-blue-400/10" },
  MATCH:    { text: "text-violet-400", bg: "bg-violet-400/10" },
  TEST:     { text: "text-cyan-400",   bg: "bg-cyan-400/10" },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getAge(dob: Date | null): string {
  if (!dob) return "—";
  return Math.floor((Date.now() - new Date(dob).getTime()) / (365.25 * 86_400_000)).toString();
}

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

  // Alert counts for summary
  const alertCounts = athletes.reduce<Record<string, number>>((acc, a) => {
    const level = a.sessionData[0]?.alertLevel;
    if (level) acc[level] = (acc[level] ?? 0) + 1;
    return acc;
  }, {});
  const criticalOrAlert = (alertCounts["CRITICAL"] ?? 0) + (alertCounts["SYSTEMIC_ALERT"] ?? 0);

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

            {/* Quick stats */}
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

        {/* ── Main layout: roster (wide) + sessions sidebar ── */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6">

          {/* ── Athlete roster ── */}
          <section>
            <h2 className="flex items-center gap-2 text-xs font-semibold text-af-dim uppercase tracking-widest mb-4">
              <IconUsers size={13} /> Squad · {athletes.length} athletes
            </h2>

            {/* Roster grid — 2 columns on wide screens */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {athletes.map((a) => {
                const latestData = a.sessionData[0];
                const alertM = latestData?.alertLevel ? alertMeta[latestData.alertLevel] : null;
                return (
                  <Link key={a.id} href={`/dashboard/groups/${slug}/athletes/${a.id}`} className="block group/row">
                    <div className="bg-af-surface border border-af-border rounded-xl px-4 py-3.5 flex items-center justify-between gap-3 transition-colors hover:border-af-border-strong">
                      {/* Avatar + name */}
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-display font-bold text-base shrink-0 ${meta ? `${meta.bg} ${meta.border} ${meta.text} border` : "bg-af-border text-af-muted"}`}>
                          {(a.user.name ?? "?").charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-af-text truncate">{a.user.name}</p>
                          <p className="text-xs text-af-dim">{getAge(a.user.dateOfBirth)} y/o</p>
                        </div>
                      </div>

                      {/* Right: alert + chevron */}
                      <div className="flex items-center gap-2 shrink-0">
                        {alertM ? (
                          <span className={`inline-flex items-center gap-1 text-[0.65rem] font-medium px-2 py-0.5 rounded-md border ${alertM.text} ${alertM.bg} ${alertM.border}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${alertM.dot}`} />
                            {alertM.label}
                          </span>
                        ) : (
                          <span className="text-xs text-af-border-strong">—</span>
                        )}
                        <IconChevronRight size={15} className="text-af-border-strong transition-colors group-hover/row:text-af-accent" />
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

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
                    <div key={s.id} className="bg-af-surface border border-af-border rounded-xl px-4 py-3.5">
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
                          <span className="text-xs text-af-muted">{s.avgDistance.toFixed(1)} km</span>
                        )}
                        {s.avgCardioLoad != null && (
                          <span className="text-xs text-af-muted">Load {s.avgCardioLoad.toFixed(0)}</span>
                        )}
                        <span className="text-xs text-af-dim ml-auto">{s._count.athleteData} athletes</span>
                      </div>
                    </div>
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
