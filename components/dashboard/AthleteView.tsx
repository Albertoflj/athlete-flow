"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Spinner } from "@/components/ui/spinner";
import AthleteCharts, { type ChartPoint } from "@/components/athletes/athlete-charts";
import { DashboardHeader } from "./DashboardHeader";
import LiveTrainingPanel from "@/components/sensors/LiveTrainingPanel";
import ConditionCheckIn from "@/components/athletes/ConditionCheckIn";

// ─── Types ────────────────────────────────────────────────────────────────────

type SessionData = {
  id: number;
  sessionId: number;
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

type SessionUser = { name: string | null; email: string };
interface AthleteViewProps { user: SessionUser; }

// ─── Design maps ──────────────────────────────────────────────────────────────

const categoryMeta: Record<string, { text: string; bg: string; border: string }> = {
  U13:    { text: "text-violet-400",  bg: "bg-violet-400/10",  border: "border-violet-400/20" },
  U15:    { text: "text-sky-400",     bg: "bg-sky-400/10",     border: "border-sky-400/20" },
  U17:    { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20" },
  U19:    { text: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20" },
  SENIOR: { text: "text-rose-400",    bg: "bg-rose-400/10",    border: "border-rose-400/20" },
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

const statAccent: Record<string, string> = {
  "HR Avg":   "text-rose-400",
  "HR Max":   "text-orange-400",
  "VO2max":   "text-emerald-400",
  "Sessions": "text-af-accent",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmt(v: number | null | undefined, unit = "", dec = 0): string {
  if (v == null) return "—";
  return `${v.toFixed(dec)}${unit}`;
}

function fmtDate(dateStr: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short" }).format(new Date(dateStr));
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="font-body text-[0.65rem] font-semibold text-af-dim uppercase tracking-widest mb-3">
      {children}
    </h2>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  const accent = statAccent[label] ?? "text-af-text";
  return (
    <div className="bg-af-surface border border-af-border rounded-xl px-4 py-4">
      <p className="text-[0.65rem] text-af-dim uppercase tracking-widest mb-1.5">{label}</p>
      <p className={`font-display font-bold text-2xl tracking-tight leading-none ${accent}`}>{value}</p>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function AthleteView({ user }: AthleteViewProps) {
  const [athlete, setAthlete]           = useState<AthleteData | null>(null);
  const [loading, setLoading]           = useState(true);
  const [showCondition, setShowCondition] = useState(false);

  useEffect(() => {
    fetch("/api/athlete/me")
      .then((r) => r.json())
      .then((d) => setAthlete(d.athlete ?? null))
      .finally(() => setLoading(false));
  }, []);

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

  const recentSessions = [...(athlete?.sessionData ?? [])].reverse().slice(0, 8);

  return (
    <main className="min-h-screen bg-af-base font-body">
      <DashboardHeader />

      <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8 space-y-8">

        {/* Name + badges */}
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="font-display font-bold text-3xl tracking-tight text-af-text leading-none">
            {user.name ?? user.email}
          </h1>
          <Link
            href="/dashboard/profile"
            className="text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-3 py-1.5 rounded-lg transition-colors"
          >
            Edit profile
          </Link>
          {athlete?.ageCategory && categoryMeta[athlete.ageCategory] && (() => {
            const m = categoryMeta[athlete.ageCategory!]!;
            return (
              <span className={`font-display font-bold text-[0.65rem] tracking-widest uppercase px-2 py-0.5 rounded-md border ${m.text} ${m.bg} ${m.border}`}>
                {athlete.ageCategory}
              </span>
            );
          })()}
          {latest?.alertLevel && alertMeta[latest.alertLevel] && (() => {
            const a = alertMeta[latest.alertLevel!]!;
            return (
              <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-md border ${a.text} ${a.bg} ${a.border}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${a.dot}`} />
                {a.label}
              </span>
            );
          })()}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-24">
            <Spinner size="lg" className="text-af-border" />
          </div>
        ) : !athlete ? (
          <p className="text-af-dim text-sm">No athlete profile found.</p>
        ) : (
          <>
            <section>
              <div className="flex items-center justify-between mb-3">
                <SectionHeading>Pre-session Check-in</SectionHeading>
                <button
                  onClick={() => setShowCondition((v) => !v)}
                  className="text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-3 py-1.5 rounded-lg transition-colors"
                >
                  {showCondition ? "Hide" : "Report condition"}
                </button>
              </div>
              {showCondition && (
                <div className="bg-af-surface border border-af-border rounded-2xl p-6">
                  <ConditionCheckIn
                    athleteId={athlete.id}
                    onSubmitted={() => setShowCondition(false)}
                  />
                </div>
              )}
            </section>

            <section>
              <SectionHeading>Live Training</SectionHeading>
              <LiveTrainingPanel athleteId={athlete.id} />
            </section>

            <section>
              <SectionHeading>Latest Session Stats</SectionHeading>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <StatCard label="HR Avg"   value={fmt(latest?.hrAvg,       " bpm")} />
                <StatCard label="HR Max"   value={fmt(latest?.hrMax,       " bpm")} />
                <StatCard label="Distance" value={fmt(latest?.distance != null ? latest.distance / 1000 : null, " km", 1)} />
                <StatCard label="Load"     value={fmt(latest?.cardioLoad,  "",    0)} />
                <StatCard label="VO2max"   value={fmt(latest?.vo2max,      "",    1)} />
                <StatCard label="Height"   value={fmt(measurement?.height, " cm")} />
                <StatCard label="Weight"   value={fmt(measurement?.weight, " kg", 1)} />
                <StatCard label="Sessions" value={String(athlete.sessionData.length)} />
              </div>
            </section>

            <section>
              <SectionHeading>Performance</SectionHeading>
              <AthleteCharts data={chartData} />
            </section>

            <section>
              <SectionHeading>Recent Sessions</SectionHeading>
              {recentSessions.length === 0 ? (
                <p className="text-af-dim text-sm">No sessions yet.</p>
              ) : (
                <div className="space-y-2">
                  {recentSessions.map((sd) => {
                    const typeMeta = sessionTypeMeta[sd.session.type];
                    const alert = sd.alertLevel ? alertMeta[sd.alertLevel] : null;
                    return (
                      <Link key={sd.id} href={`/dashboard/sessions/${sd.sessionId}`} className="flex items-center justify-between gap-4 bg-af-surface border border-af-border rounded-xl px-4 py-3 hover:border-af-accent/30 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          {typeMeta && (
                            <span className={`font-display font-bold text-[0.6rem] tracking-widest uppercase px-2 py-0.5 rounded shrink-0 ${typeMeta.text} ${typeMeta.bg}`}>
                              {sd.session.type}
                            </span>
                          )}
                          <span className="text-sm font-medium text-af-text">{fmtDate(sd.session.date)}</span>
                          <span className="text-xs text-af-dim">{sd.session.duration} min</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {sd.hrAvg       != null && <span className="text-xs text-af-muted">{sd.hrAvg.toFixed(0)} bpm</span>}
                          {sd.distance    != null && <span className="text-xs text-af-muted">{sd.distance.toFixed(1)} km</span>}
                          {sd.avgBodyTemp != null && <span className="text-xs text-amber-400">{sd.avgBodyTemp.toFixed(1)} °C</span>}
                          {alert && (
                            <span className={`text-[0.65rem] font-medium px-2 py-0.5 rounded border ${alert.text} ${alert.bg} ${alert.border}`}>
                              {alert.label}
                            </span>
                          )}
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
