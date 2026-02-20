import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { AgeCategory } from "@/generated/prisma/enums";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";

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

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(date));
}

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
          select: { alertLevel: true },
        },
      },
      orderBy: { user: { name: "asc" } },
    }),
    prisma.trainingSession.findMany({
      where: { groupId: group.id },
      orderBy: { date: "desc" },
      take: 6,
      select: {
        id: true, type: true, date: true, duration: true,
        avgCardioLoad: true, avgHrPercent: true, avgDistance: true,
        _count: { select: { athleteData: true } },
      },
    }),
  ]);

  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <header className="border-b border-neutral-800 px-8 py-4">
        <div className="max-w-7xl mx-auto flex items-center gap-4">
          <Link href="/dashboard" className="text-neutral-400 hover:text-white transition-colors text-sm">
            ← My Groups
          </Link>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-8 py-8">
        <div className="flex items-center gap-3 mb-8">
          <h1 className="text-2xl font-bold">{group.name}</h1>
          <span className={`text-xs font-semibold px-2 py-1 rounded-md border ${categoryColors[group.ageCategory] ?? ""}`}>
            {group.ageCategory}
          </span>
          <span className="text-neutral-500 text-sm">· {group.sport}</span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

          {/* Athletes */}
          <section>
            <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">
              Athletes · {athletes.length}
            </h2>
            <div className="space-y-2">
              {athletes.map((a) => {
                const alert = a.sessionData[0]?.alertLevel;
                return (
                  <Link key={a.id} href={`/dashboard/groups/${slug}/athletes/${a.id}`} className="flex items-center justify-between bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-3 hover:border-neutral-600 transition-colors">
                    <div>
                      <p className="text-sm font-medium">{a.user.name}</p>
                      <p className="text-xs text-neutral-500">{getAge(a.user.dateOfBirth)} y/o</p>
                    </div>
                    {alert ? (
                      <span className={`text-xs font-medium px-2 py-1 rounded-md ${alertColors[alert] ?? ""}`}>
                        {alert.replace("_", " ")}
                      </span>
                    ) : (
                      <span className="text-xs text-neutral-600">No data</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Sessions */}
          <section>
            <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">
              Recent Sessions
            </h2>
            {sessions.length === 0 ? (
              <p className="text-neutral-500 text-sm">No sessions yet.</p>
            ) : (
              <div className="space-y-2">
                {sessions.map((s) => (
                  <div key={s.id} className="bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-3">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${sessionTypeColors[s.type] ?? ""}`}>
                          {s.type}
                        </span>
                        <span className="text-sm font-medium">{formatDate(s.date)}</span>
                      </div>
                      <span className="text-xs text-neutral-500">{s.duration} min</span>
                    </div>
                    <div className="flex gap-4 text-xs text-neutral-500">
                      {s.avgHrPercent  != null && <span>HR {s.avgHrPercent.toFixed(0)}%</span>}
                      {s.avgDistance   != null && <span>{s.avgDistance.toFixed(1)} km</span>}
                      {s.avgCardioLoad != null && <span>Load {s.avgCardioLoad.toFixed(0)}</span>}
                      <span>{s._count.athleteData} athletes</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

        </div>
      </div>
    </main>
  );
}
