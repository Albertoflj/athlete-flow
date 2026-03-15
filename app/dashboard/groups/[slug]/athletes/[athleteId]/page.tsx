import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AgeCategory } from "@/generated/prisma/enums";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import AthleteCharts, { type ChartPoint } from "@/components/athletes/athlete-charts";
import LiveTrainingPanel from "@/components/sensors/LiveTrainingPanel";

const categoryColors: Record<string, string> = {
  U15:    "text-sky-400 bg-sky-400/10 border-sky-400/20",
  U17:    "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  U19:    "text-amber-400 bg-amber-400/10 border-amber-400/20",
  SENIOR: "text-rose-400 bg-rose-400/10 border-rose-400/20",
};

const alertColors: Record<string, string> = {
  NORMAL:         "text-green-400 bg-green-400/10",
  ACCUMULATION:   "text-amber-400 bg-amber-400/10",
  SYSTEMIC_ALERT: "text-orange-400 bg-orange-400/10",
  CRITICAL:       "text-red-400 bg-red-400/10",
};

const sessionTypeColors: Record<string, string> = {
  TRAINING: "text-blue-400 bg-blue-400/10",
  MATCH:    "text-purple-400 bg-purple-400/10",
  TEST:     "text-cyan-400 bg-cyan-400/10",
};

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
      where: {
        id: Number(athleteId),
        group: { coachId: coach.id, ageCategory },
      },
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

  // Reverse for the session history table (most recent first)
  const tableRows = [...sessionData].reverse();

  return (
    <main className="min-h-screen bg-neutral-950 text-white">

      {/* Header / Breadcrumb */}
      <header className="border-b border-neutral-800 px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center gap-2 text-sm text-neutral-400">
          <Link href="/dashboard" className="hover:text-white transition-colors">My Groups</Link>
          <span>/</span>
          <Link href={`/dashboard/groups/${slug}`} className="hover:text-white transition-colors uppercase">{slug}</Link>
          <span>/</span>
          <span className="text-white">{athlete.user.name}</span>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-8 py-8 space-y-8">

        {/* Personal Info */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl px-6 py-5 flex flex-wrap gap-6 items-center justify-between">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <h1 className="text-xl font-bold">{athlete.user.name}</h1>
              <span className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${categoryColors[ageCategory] ?? ""}`}>
                {ageCategory}
              </span>
            </div>
            <p className="text-sm text-neutral-400">
              {getAge(athlete.user.dateOfBirth)} y/o
              {athlete.user.dateOfBirth ? ` · Born ${formatDate(athlete.user.dateOfBirth)}` : ""}
              {athlete.user.gender ? ` · ${athlete.user.gender.charAt(0) + athlete.user.gender.slice(1).toLowerCase()}` : ""}
            </p>
          </div>
          <div className="flex gap-8 text-sm">
            <div>
              <p className="text-neutral-500 text-xs uppercase tracking-wider mb-0.5">Height</p>
              <p className="font-semibold">{latestMeasurement?.height != null ? `${latestMeasurement.height} cm` : "—"}</p>
            </div>
            <div>
              <p className="text-neutral-500 text-xs uppercase tracking-wider mb-0.5">Weight</p>
              <p className="font-semibold">{latestMeasurement?.weight != null ? `${latestMeasurement.weight} kg` : "—"}</p>
            </div>
            <div>
              <p className="text-neutral-500 text-xs uppercase tracking-wider mb-0.5">Sessions</p>
              <p className="font-semibold">{sessionData.length}</p>
            </div>
          </div>
        </div>

        {/* Live Training */}
        <section>
          <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">Live Training</h2>
          <LiveTrainingPanel athleteId={athlete.id} />
        </section>

        {/* Charts */}
        <section>
          <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">Performance</h2>
          <AthleteCharts data={chartData} />
        </section>

        {/* Session History Table */}
        <section>
          <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">Session History</h2>
          {tableRows.length === 0 ? (
            <p className="text-neutral-500 text-sm">No sessions yet.</p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-neutral-800">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-800 text-left text-xs text-neutral-500 uppercase tracking-wider">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">HR Avg</th>
                    <th className="px-4 py-3">HR Max</th>
                    <th className="px-4 py-3">Temp</th>
                    <th className="px-4 py-3">Distance</th>
                    <th className="px-4 py-3">Sprints</th>
                    <th className="px-4 py-3">Cardio Load</th>
                    <th className="px-4 py-3">VO2max</th>
                    <th className="px-4 py-3">Alert</th>
                  </tr>
                </thead>
                <tbody>
                  {tableRows.map((row, i) => (
                    <tr key={row.id} className={`border-b border-neutral-800/50 ${i % 2 === 0 ? "bg-neutral-900" : "bg-neutral-900/50"}`}>
                      <td className="px-4 py-3 text-neutral-300">{formatShortDate(row.session.date)}</td>
                      <td className="px-4 py-3">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${sessionTypeColors[row.session.type] ?? ""}`}>
                          {row.session.type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-neutral-300">{stat(row.hrAvg, " bpm", 0)}</td>
                      <td className="px-4 py-3 text-neutral-300">{stat(row.hrMax, " bpm", 0)}</td>
                      <td className="px-4 py-3 text-amber-400">{stat(row.avgBodyTemp, " °C", 1)}</td>
                      <td className="px-4 py-3 text-neutral-300">{row.distance != null ? stat(row.distance / 1000, " km", 2) : "—"}</td>
                      <td className="px-4 py-3 text-neutral-300">{row.sprintCount ?? "—"}</td>
                      <td className="px-4 py-3 text-neutral-300">{stat(row.cardioLoad, "", 0)}</td>
                      <td className="px-4 py-3 text-neutral-300">{stat(row.vo2max, "", 1)}</td>
                      <td className="px-4 py-3">
                        {row.alertLevel ? (
                          <span className={`text-xs font-medium px-2 py-0.5 rounded ${alertColors[row.alertLevel] ?? ""}`}>
                            {row.alertLevel.replace("_", " ")}
                          </span>
                        ) : (
                          <span className="text-neutral-600 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </div>
    </main>
  );
}
