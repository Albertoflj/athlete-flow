import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AgeCategory } from "@/generated/prisma/enums";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import AthleteCharts, { type ChartPoint } from "@/components/athletes/athlete-charts";
import LiveTrainingPanel from "@/components/sensors/LiveTrainingPanel";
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

function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(date));
}

function formatShortDate(date: Date | string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(date));
}

function stat(value: number | null, unit = "", dec = 0): string {
  if (value == null) return "—";
  return `${value.toFixed(dec)}${unit}`;
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-xs font-semibold text-af-dim uppercase tracking-widest mb-3">{children}</h2>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default async function AthleteDetailPage({
  params,
}: {
  params: Promise<{ slug: string; athleteId: string }>;
}) {
  const { slug, athleteId } = await params;

  const ageCategory = slug.toUpperCase() as AgeCategory;
  if (!Object.values(AgeCategory).includes(ageCategory)) notFound();
  if (isNaN(Number(athleteId))) notFound();

  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });
  if (!session?.user) redirect("/sign-in");

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) redirect("/dashboard");

  const [athlete, sessionData] = await Promise.all([
    prisma.athlete.findFirst({
      where: { id: Number(athleteId), group: { coachId: coach.id, ageCategory } },
      include: {
        user: { select: { name: true, firstName: true, lastName: true, dateOfBirth: true, gender: true } },
        measurements: { orderBy: { date: "asc" } },
      },
    }),
    prisma.athleteSessionData.findMany({
      where: { athleteId: Number(athleteId) },
      include: { session: { select: { date: true, type: true, duration: true } } },
      orderBy: { session: { date: "asc" } },
    }),
  ]);

  if (!athlete) notFound();

  const latestMeasurement = athlete.measurements.at(-1);
  const latest = sessionData.at(-1);
  const meta = categoryMeta[ageCategory];
  const latestAlert = latest?.alertLevel ? alertMeta[latest.alertLevel] : null;

  const chartData: ChartPoint[] = sessionData.map((d) => ({
    date:        d.session.date.toISOString(),
    sessionType: d.session.type,
    hrAvg:       d.hrAvg,
    hrMax:       d.hrMax,
    cardioLoad:  d.cardioLoad,
    muscleLoad:  d.muscleLoad,
    distance:    d.distance != null ? d.distance / 1000 : null,
    sprintCount: d.sprintCount,
    vo2max:      d.vo2max,
    alertLevel:  d.alertLevel,
    duration:    d.session.duration,
    maxSpeed:    d.maxSpeed,
  }));

  const tableRows = [...sessionData].reverse();

  return (
    <main className="min-h-screen bg-af-base font-body text-af-text">
      <DashboardHeader athleteName={athlete.user.name ?? undefined} />

      <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8 space-y-6">

        {/* ── Hero: athlete profile ── */}
        <div className="relative bg-af-surface border border-af-border rounded-2xl overflow-hidden">
          {meta && (
            <div className={`absolute top-0 left-0 right-0 h-0.5 bg-linear-to-r ${meta.bar} to-transparent`} />
          )}
          <div className="px-8 py-6 flex flex-wrap items-center justify-between gap-6">

            {/* Identity */}
            <div className="flex items-center gap-4">
              {/* Avatar */}
              <div className={`w-14 h-14 rounded-2xl flex items-center justify-center font-display font-bold text-2xl shrink-0 ${meta ? `${meta.bg} ${meta.border} ${meta.text} border` : "bg-af-border text-af-muted"}`}>
                {(athlete.user.name ?? "?").charAt(0).toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2.5 mb-1">
                  <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">
                    {athlete.user.name}
                  </h1>
                  {meta && (
                    <span className={`font-display font-bold text-xs tracking-widest uppercase px-2.5 py-1 rounded-lg border ${meta.text} ${meta.bg} ${meta.border}`}>
                      {ageCategory === "SENIOR" ? "Senior" : ageCategory}
                    </span>
                  )}
                  {latestAlert && (
                    <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border ${latestAlert.text} ${latestAlert.bg} ${latestAlert.border}`}>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${latestAlert.dot}`} />
                      {latestAlert.label}
                    </span>
                  )}
                </div>
                <p className="text-sm text-af-muted">
                  {getAge(athlete.user.dateOfBirth)} y/o
                  {athlete.user.dateOfBirth ? ` · Born ${formatDate(athlete.user.dateOfBirth)}` : ""}
                  {athlete.user.gender ? ` · ${athlete.user.gender.charAt(0) + athlete.user.gender.slice(1).toLowerCase()}` : ""}
                </p>
              </div>
            </div>

            {/* Quick stats */}
            <div className="flex items-center gap-8 divide-x divide-af-border">
              {[
                { label: "Height",   value: latestMeasurement?.height != null ? `${latestMeasurement.height} cm` : "—" },
                { label: "Weight",   value: latestMeasurement?.weight != null ? `${latestMeasurement.weight} kg` : "—" },
                { label: "Sessions", value: String(sessionData.length) },
                { label: "HR Avg",   value: stat(latest?.hrAvg, " bpm", 0) },
                { label: "VO2max",   value: stat(latest?.vo2max, "", 1) },
              ].map(({ label, value }, i) => (
                <div key={label} className={i > 0 ? "pl-8" : ""}>
                  <p className="text-xs text-af-dim uppercase tracking-widest mb-1">{label}</p>
                  <p className="font-display font-bold text-2xl tracking-tight text-af-text leading-none">{value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Main layout ── */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-6">

          {/* Left: charts + session table */}
          <div className="space-y-6 min-w-0">
            <section>
              <SectionHeading>Performance</SectionHeading>
              <AthleteCharts data={chartData} />
            </section>

            <section>
              <SectionHeading>Session History</SectionHeading>
              {tableRows.length === 0 ? (
                <p className="text-af-dim text-sm">No sessions yet.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-af-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-af-border bg-af-surface text-left">
                        {["Date", "Type", "HR Avg", "HR Max", "Temp", "Distance", "Sprints", "Load", "VO2max", "Alert"].map((h) => (
                          <th key={h} className="px-4 py-3 text-xs font-semibold text-af-dim uppercase tracking-widest whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((row, i) => {
                        const typeMeta = sessionTypeMeta[row.session.type];
                        const alertM = row.alertLevel ? alertMeta[row.alertLevel] : null;
                        return (
                          <tr key={row.id} className={`border-b border-af-border/40 transition-colors hover:bg-af-elevated ${i % 2 === 0 ? "bg-af-surface" : "bg-af-base"}`}>
                            <td className="px-4 py-3 text-af-muted whitespace-nowrap text-sm">{formatShortDate(row.session.date)}</td>
                            <td className="px-4 py-3">
                              {typeMeta && (
                                <span className={`font-display font-bold text-[0.6rem] tracking-widest uppercase px-2 py-0.5 rounded-md ${typeMeta.text} ${typeMeta.bg}`}>
                                  {row.session.type}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-af-muted">{stat(row.hrAvg,  " bpm", 0)}</td>
                            <td className="px-4 py-3 text-af-muted">{stat(row.hrMax,  " bpm", 0)}</td>
                            <td className="px-4 py-3 text-amber-400">{stat(row.avgBodyTemp, " °C", 1)}</td>
                            <td className="px-4 py-3 text-af-muted">{row.distance != null ? stat(row.distance / 1000, " km", 2) : "—"}</td>
                            <td className="px-4 py-3 text-af-muted">{row.sprintCount ?? "—"}</td>
                            <td className="px-4 py-3 text-af-muted">{stat(row.cardioLoad, "", 0)}</td>
                            <td className="px-4 py-3 text-af-muted">{stat(row.vo2max, "", 1)}</td>
                            <td className="px-4 py-3">
                              {alertM ? (
                                <span className={`inline-flex items-center gap-1 text-[0.65rem] font-medium px-2 py-0.5 rounded-md border ${alertM.text} ${alertM.bg} ${alertM.border}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${alertM.dot}`} />
                                  {alertM.label}
                                </span>
                              ) : (
                                <span className="text-af-border-strong">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          {/* Right sidebar: live training */}
          <div className="space-y-6">
            <section>
              <SectionHeading>Live Training</SectionHeading>
              <LiveTrainingPanel athleteId={athlete.id} />
            </section>
          </div>

        </div>
      </div>
    </main>
  );
}
