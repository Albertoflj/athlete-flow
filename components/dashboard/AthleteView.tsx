"use client";

import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/spinner";
import AthleteCharts, { type ChartPoint } from "@/components/athletes/athlete-charts";
import { DashboardHeader } from "./DashboardHeader";
import LiveTrainingPanel from "@/components/sensors/LiveTrainingPanel";

// ─── Types ────────────────────────────────────────────────────────────────────

type SessionData = {
  id: number;
  alertLevel: string | null;
  hrAvg: number | null;
  hrMax: number | null;
  distance: number | null;
  sprintCount: number | null;
  maxSpeed: number | null;
  cardioLoad: number | null;
  muscleLoad: number | null;
  vo2max: number | null;
  avgBodyTemp: number | null;
  session: { date: string; type: string; duration: number };
};

type AthleteData = {
  id: number;
  ageCategory: string | null;
  measurements: { height: number | null; weight: number | null }[];
  sessionData: SessionData[];
};

type SessionUser = {
  name: string | null;
  email: string;
};

interface AthleteViewProps {
  user: SessionUser;
}

// ─── Color maps ───────────────────────────────────────────────────────────────

const categoryColors: Record<string, string> = {
  U15:    "text-sky-400 bg-sky-400/10 border-sky-400/20",
  U17:    "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  U19:    "text-amber-400 bg-amber-400/10 border-amber-400/20",
  SENIOR: "text-rose-400 bg-rose-400/10 border-rose-400/20",
};

const alertColors: Record<string, string> = {
  NORMAL:         "text-green-400 bg-green-400/10 border-green-400/20",
  ACCUMULATION:   "text-amber-400 bg-amber-400/10 border-amber-400/20",
  SYSTEMIC_ALERT: "text-orange-400 bg-orange-400/10 border-orange-400/20",
  CRITICAL:       "text-red-400 bg-red-400/10 border-red-400/20",
};

const sessionTypeColors: Record<string, string> = {
  TRAINING: "text-blue-400 bg-blue-400/10",
  MATCH:    "text-purple-400 bg-purple-400/10",
  TEST:     "text-cyan-400 bg-cyan-400/10",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(v: number | null | undefined, unit = "", dec = 0): string {
  if (v == null) return "—";
  return `${v.toFixed(dec)}${unit}`;
}

function fmtDate(dateStr: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(dateStr));
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AthleteView({ user }: AthleteViewProps) {
  const [athlete, setAthlete] = useState<AthleteData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/athlete/me")
      .then((r) => r.json())
      .then((d) => setAthlete(d.athlete ?? null))
      .finally(() => setLoading(false));
  }, []);

  // Sessions are returned in ascending order (oldest first) — ideal for charts.
  // For the stats summary we want the most recent session.
  const latest = athlete?.sessionData.at(-1);
  const measurement = athlete?.measurements[0];

  const chartData: ChartPoint[] = (athlete?.sessionData ?? []).map((sd) => ({
    date:        sd.session.date,
    sessionType: sd.session.type,
    hrAvg:       sd.hrAvg,
    hrMax:       sd.hrMax,
    cardioLoad:  sd.cardioLoad,
    muscleLoad:  sd.muscleLoad,
    distance:    sd.distance,
    sprintCount: sd.sprintCount,
    vo2max:      sd.vo2max,
    alertLevel:  sd.alertLevel,
    duration:    sd.session.duration,
    maxSpeed:    sd.maxSpeed,
  }));

  // Most recent sessions for the table (descending)
  const recentSessions = [...(athlete?.sessionData ?? [])].reverse().slice(0, 8);

  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <DashboardHeader />

      <div className="max-w-7xl mx-auto px-8 py-8 space-y-8">

        {/* Name + category */}
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold">{user.name ?? user.email}</h1>
          {athlete?.ageCategory && (
            <span className={`text-xs font-semibold px-2 py-1 rounded-md border ${categoryColors[athlete.ageCategory] ?? ""}`}>
              {athlete.ageCategory}
            </span>
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Spinner size="lg" className="text-neutral-600" />
          </div>
        ) : !athlete ? (
          <p className="text-neutral-500">No athlete profile found.</p>
        ) : (
          <>
            {/* Live Training */}
            <section>
              <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">Live Training</h2>
              <LiveTrainingPanel athleteId={athlete.id} />
            </section>

            {/* Current alert status */}
            {latest?.alertLevel && (
              <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium ${alertColors[latest.alertLevel] ?? ""}`}>
                <span className="w-2 h-2 rounded-full bg-current" />
                Current status: {latest.alertLevel.replace("_", " ")}
              </div>
            )}

            {/* Stats grid */}
            <section>
              <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">Stats</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "HR Avg",   value: fmt(latest?.hrAvg,       " bpm") },
                  { label: "HR Max",   value: fmt(latest?.hrMax,       " bpm") },
                  { label: "Distance", value: fmt(latest?.distance,    " km", 1) },
                  { label: "Load",     value: fmt(latest?.cardioLoad,  "",    0) },
                  { label: "VO2max",   value: fmt(latest?.vo2max,      "",    1) },
                  { label: "Height",   value: fmt(measurement?.height, " cm") },
                  { label: "Weight",   value: fmt(measurement?.weight, " kg", 1) },
                  { label: "Sessions", value: String(athlete.sessionData.length) },
                ].map((s) => (
                  <div key={s.label} className="bg-neutral-900 border border-neutral-800 rounded-xl px-4 py-4">
                    <p className="text-xs text-neutral-500 mb-1">{s.label}</p>
                    <p className="text-lg font-semibold">{s.value}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* Performance charts */}
            <section>
              <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-4">Performance</h2>
              <AthleteCharts data={chartData} />
            </section>

            {/* Recent sessions */}
            <section>
              <h2 className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">Recent Sessions</h2>
              {recentSessions.length === 0 ? (
                <p className="text-neutral-500 text-sm">No sessions yet.</p>
              ) : (
                <div className="space-y-2">
                  {recentSessions.map((sd) => (
                    <div key={sd.id} className="bg-neutral-900 border border-neutral-800 rounded-lg px-4 py-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className={`text-xs font-medium px-2 py-0.5 rounded ${sessionTypeColors[sd.session.type] ?? ""}`}>
                          {sd.session.type}
                        </span>
                        <span className="text-sm font-medium">{fmtDate(sd.session.date)}</span>
                        <span className="text-xs text-neutral-500">{sd.session.duration} min</span>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-neutral-500">
                        {sd.hrAvg        != null && <span>HR {sd.hrAvg.toFixed(0)} bpm</span>}
                        {sd.distance     != null && <span>{sd.distance.toFixed(1)} km</span>}
                        {sd.avgBodyTemp  != null && <span className="text-amber-400">{sd.avgBodyTemp.toFixed(1)} °C</span>}
                        {sd.alertLevel && (
                          <span className={`px-2 py-0.5 rounded font-medium border ${alertColors[sd.alertLevel] ?? ""}`}>
                            {sd.alertLevel.replace("_", " ")}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
