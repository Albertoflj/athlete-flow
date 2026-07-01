"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { IconChevronRight, IconArrowLeft, IconArrowUp, IconArrowDown, IconMinus, IconRefresh, IconSalad, IconDroplet, IconFlame, IconMeat } from "@tabler/icons-react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  LineChart, Line, ResponsiveContainer, Tooltip,
} from "recharts";
import AthleteCharts, { type ChartPoint } from "@/components/athletes/athlete-charts";
import BodyCompositionCharts, { type SerializedMeasurement } from "@/components/athletes/body-composition-charts";
import LiveTrainingPanel from "@/components/sensors/LiveTrainingPanel";
import BodyMap, { type MuscleData } from "@/components/athletes/BodyMap";

// ─── Types ────────────────────────────────────────────────────────────────────

type SessionRow = {
  id: number;
  hrAvg: number | null;
  hrMax: number | null;
  avgBodyTemp: number | null;
  distance: number | null;
  sprintCount: number | null;
  cardioLoad: number | null;
  muscleLoad: number | null;
  vo2max: number | null;
  alertLevel: string | null;
  maxSpeed: number | null;
  session: {
    date: string;
    type: string;
    duration: number;
    weatherCondition: string | null;
    temperature: number | null;
  };
};

type Props = {
  athleteId: number;
  chartData: ChartPoint[];
  measurements: SerializedMeasurement[];
  actualAge?: number;
  sessionRows: SessionRow[];
  latestSession: SessionRow | null;
  spectator?: boolean;
};

// ─── Design maps ─────────────────────────────────────────────────────────────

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

const weatherIcon: Record<string, string> = {
  CLEAR: "☀️", CLOUDY: "☁️", RAIN: "🌧️", SNOW: "❄️",
  WIND: "💨", EXTREME_HEAT: "🔥", EXTREME_COLD: "🥶",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function stat(value: number | null, unit = "", dec = 0): string {
  if (value == null) return "—";
  return `${value.toFixed(dec)}${unit}`;
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso));
}

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso));
}

// ─── Session Detail View ──────────────────────────────────────────────────────

function avg(rows: SessionRow[], fn: (r: SessionRow) => number | null): number | null {
  const vals = rows.map(fn).filter((v): v is number => v != null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

function Delta({ value, avgVal, unit = "", dec = 0, higherIsBetter = true }: {
  value: number | null; avgVal: number | null; unit?: string; dec?: number; higherIsBetter?: boolean;
}) {
  if (value == null || avgVal == null) return null;
  const diff = value - avgVal;
  if (Math.abs(diff) < 0.5) return <span className="flex items-center gap-0.5 text-xs text-af-dim"><IconMinus size={10} />avg</span>;
  const positive = diff > 0;
  const good = positive === higherIsBetter;
  return (
    <span className={`flex items-center gap-0.5 text-xs font-medium ${good ? "text-emerald-400" : "text-rose-400"}`}>
      {positive ? <IconArrowUp size={10} /> : <IconArrowDown size={10} />}
      {Math.abs(diff).toFixed(dec)}{unit}
    </span>
  );
}

function Sparkline({ data, dataKey, color }: { data: SessionRow[]; dataKey: keyof SessionRow; color: string }) {
  const pts = data.map((r, i) => ({ i, v: r[dataKey] as number | null })).filter(p => p.v != null);
  if (pts.length < 2) return <span className="text-xs text-af-dim">—</span>;
  return (
    <ResponsiveContainer width="100%" height={36}>
      <LineChart data={pts}>
        <Line type="monotone" dataKey="v" stroke={color} dot={false} strokeWidth={1.5} />
        <Tooltip
          contentStyle={{ background: "var(--color-af-elevated)", border: "1px solid var(--color-af-border)", color: "var(--color-af-text)", fontSize: 11 }}
          formatter={(v: number) => [v.toFixed(1), ""]}
          labelFormatter={() => ""}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function LoadBar({ label, value, avg: avgVal, max = 600, color }: {
  label: string; value: number | null; avg?: number | null; max?: number; color: string;
}) {
  const pct    = value  != null ? Math.min((value  / max) * 100, 100) : 0;
  const avgPct = avgVal != null ? Math.min((avgVal / max) * 100, 100) : null;
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-xs text-af-dim uppercase tracking-widest">{label}</span>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-af-text">{value != null ? value.toFixed(0) : "—"}</span>
          {avgVal != null && value != null && (
            <Delta value={value} avgVal={avgVal} dec={0} higherIsBetter={false} />
          )}
        </div>
      </div>
      <div className="relative h-2.5 bg-af-elevated rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
        {avgPct != null && (
          <div className="absolute top-0 bottom-0 w-0.5 bg-af-text/40" style={{ left: `${avgPct}%` }} />
        )}
      </div>
      {avgVal != null && (
        <p className="text-[10px] text-af-dim mt-1">avg {avgVal.toFixed(0)}</p>
      )}
    </div>
  );
}

function SessionDetailView({ session, allSessions, onBack }: {
  session: SessionRow;
  allSessions: SessionRow[];
  onBack: () => void;
}) {
  const alertM   = session.alertLevel ? alertMeta[session.alertLevel] : null;
  const typeMeta = sessionTypeMeta[session.session.type];
  const weather  = session.session.weatherCondition;

  // averages across all sessions
  const avgHrAvg     = avg(allSessions, r => r.hrAvg);
  const avgHrMax     = avg(allSessions, r => r.hrMax);
  const avgDist      = avg(allSessions, r => r.distance);
  const avgSprints   = avg(allSessions, r => r.sprintCount);
  const avgVo2       = avg(allSessions, r => r.vo2max);
  const avgSpeed     = avg(allSessions, r => r.maxSpeed);
  const avgTemp      = avg(allSessions, r => r.avgBodyTemp);
  const avgCardio    = avg(allSessions, r => r.cardioLoad);
  const avgMuscle    = avg(allSessions, r => r.muscleLoad);

  // Radar data — normalize each metric 0–100 relative to plausible max
  const normalize = (v: number | null, min: number, max: number) =>
    v != null ? Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100)) : 0;

  const radarData = [
    { metric: "HR",       value: normalize(session.hrAvg,       130, 185), avg: normalize(avgHrAvg,     130, 185) },
    { metric: "Distance", value: normalize(session.distance,    3000, 13000), avg: normalize(avgDist,    3000, 13000) },
    { metric: "Load",     value: normalize(session.cardioLoad,  100, 600), avg: normalize(avgCardio,    100, 600) },
    { metric: "Speed",    value: normalize(session.maxSpeed,    18, 36),   avg: normalize(avgSpeed,     18, 36) },
    { metric: "VO2max",   value: normalize(session.vo2max,      40, 65),   avg: normalize(avgVo2,       40, 65) },
    { metric: "Sprints",  value: normalize(session.sprintCount, 0, 30),    avg: normalize(avgSprints,   0, 30) },
  ];

  const statCards = [
    { label: "HR Avg",    value: session.hrAvg,      avgVal: avgHrAvg,   unit: " bpm", dec: 0, color: "text-red-400",    sparkColor: "#f87171", higherIsBetter: false, sparkKey: "hrAvg" as keyof SessionRow },
    { label: "HR Max",    value: session.hrMax,      avgVal: avgHrMax,   unit: " bpm", dec: 0, color: "text-red-300",    sparkColor: "#fca5a5", higherIsBetter: false, sparkKey: "hrMax" as keyof SessionRow },
    { label: "Distance",  value: session.distance != null ? session.distance / 1000 : null,
                          avgVal: avgDist != null ? avgDist / 1000 : null,
                          unit: " km", dec: 2, color: "text-sky-400", sparkColor: "#38bdf8", higherIsBetter: true, sparkKey: "distance" as keyof SessionRow },
    { label: "Sprints",   value: session.sprintCount, avgVal: avgSprints, unit: "",     dec: 0, color: "text-sky-300",    sparkColor: "#7dd3fc", higherIsBetter: true,  sparkKey: "sprintCount" as keyof SessionRow },
    { label: "VO2max",    value: session.vo2max,      avgVal: avgVo2,     unit: "",     dec: 1, color: "text-cyan-400",   sparkColor: "#22d3ee", higherIsBetter: true,  sparkKey: "vo2max" as keyof SessionRow },
    { label: "Max Speed", value: session.maxSpeed,    avgVal: avgSpeed,   unit: " km/h",dec: 1, color: "text-violet-400", sparkColor: "#a78bfa", higherIsBetter: true,  sparkKey: "maxSpeed" as keyof SessionRow },
    { label: "Body Temp", value: session.avgBodyTemp, avgVal: avgTemp,    unit: " °C",  dec: 1, color: "text-amber-400",  sparkColor: "#fbbf24", higherIsBetter: false, sparkKey: "avgBodyTemp" as keyof SessionRow },
    { label: "Duration",  value: session.session.duration, avgVal: null,  unit: " min", dec: 0, color: "text-af-text",    sparkColor: "#F0F4FF", higherIsBetter: true,  sparkKey: null },
  ];

  return (
    <div className="space-y-5">

      {/* ── Header card ── */}
      <div className="bg-af-surface border border-af-border rounded-2xl overflow-hidden">
        {typeMeta && (
          <div className={`h-0.5 ${
            session.session.type === "MATCH" ? "bg-violet-400" :
            session.session.type === "TEST"  ? "bg-cyan-400" : "bg-blue-400"
          }`} />
        )}
        <div className="px-6 py-5 flex items-center justify-between gap-4 flex-wrap">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 text-sm text-af-muted hover:text-af-text transition-colors"
          >
            <IconArrowLeft size={15} />
            Back to sessions
          </button>
          <div className="flex items-center gap-3 flex-wrap">
            {typeMeta && (
              <span className={`font-display font-bold text-xs tracking-widest uppercase px-2.5 py-1 rounded-lg ${typeMeta.text} ${typeMeta.bg}`}>
                {session.session.type}
              </span>
            )}
            <span className="text-sm font-medium text-af-text">{formatDate(session.session.date)}</span>
            <span className="text-af-border">·</span>
            <span className="text-sm text-af-muted">{session.session.duration} min</span>
            {weather && (
              <>
                <span className="text-af-border">·</span>
                <span className="text-sm text-af-muted">
                  {weatherIcon[weather] ?? ""} {weather.replace(/_/g, " ").toLowerCase()}
                  {session.session.temperature != null ? ` ${session.session.temperature}°C` : ""}
                </span>
              </>
            )}
            {alertM && (
              <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border ${alertM.text} ${alertM.bg} ${alertM.border}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${alertM.dot}`} />
                {alertM.label}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* ── Main grid: stats + radar ── */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5">

        {/* Stat cards with sparklines + deltas */}
        <div className="bg-af-surface border border-af-border rounded-2xl p-6">
          <p className="text-xs font-semibold text-af-dim uppercase tracking-widest mb-5">Metrics</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {statCards.map(({ label, value, avgVal, unit, dec, color, sparkColor, higherIsBetter, sparkKey }) => (
              <div key={label} className="bg-af-elevated rounded-xl px-4 py-3 space-y-2">
                <p className="text-xs text-af-dim uppercase tracking-widest">{label}</p>
                <p className={`font-display font-bold text-2xl tracking-tight leading-none ${color}`}>
                  {value != null ? `${value.toFixed(dec)}${unit}` : "—"}
                </p>
                <Delta value={value} avgVal={avgVal} unit={unit} dec={dec} higherIsBetter={higherIsBetter} />
                {sparkKey && (
                  <div className="pt-1">
                    <Sparkline data={allSessions} dataKey={sparkKey} color={sparkColor} />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Radar chart */}
        <div className="bg-af-surface border border-af-border rounded-2xl p-6 flex flex-col">
          <p className="text-xs font-semibold text-af-dim uppercase tracking-widest mb-4">Session Profile</p>
          <div className="flex-1 flex items-center justify-center min-h-70">
            <ResponsiveContainer width="100%" height={280}>
              <RadarChart data={radarData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
                <PolarGrid stroke="var(--color-af-border)" />
                <PolarAngleAxis dataKey="metric" tick={{ fill: "var(--color-af-dim)", fontSize: 11 }} />
                <Radar name="This session" dataKey="value" stroke="#60a5fa" fill="#60a5fa" fillOpacity={0.25} strokeWidth={2} />
                <Radar name="Your average" dataKey="avg"   stroke="#4A5568" fill="#4A5568" fillOpacity={0.1}  strokeWidth={1.5} strokeDasharray="4 2" />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center gap-4 mt-2 justify-center">
            <span className="flex items-center gap-1.5 text-xs text-af-muted"><span className="w-3 h-0.5 bg-sky-400 inline-block rounded" /> This session</span>
            <span className="flex items-center gap-1.5 text-xs text-af-muted"><span className="w-3 h-0.5 bg-af-dim inline-block rounded" /> Your average</span>
          </div>
        </div>
      </div>

      {/* ── Load bars ── */}
      <div className="bg-af-surface border border-af-border rounded-2xl p-6">
        <p className="text-xs font-semibold text-af-dim uppercase tracking-widest mb-5">Training Load</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
          <LoadBar label="Cardio Load" value={session.cardioLoad} avg={avgCardio} max={600} color="bg-emerald-400" />
          <LoadBar label="Muscle Load" value={session.muscleLoad} avg={avgMuscle} max={600} color="bg-amber-400" />
        </div>
      </div>

    </div>
  );
}

// ─── Sessions list ─────────────────────────────────────────────────────────────

function SessionsTab({ sessionRows, selectedId, onSelect }: {
  sessionRows: SessionRow[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  if (sessionRows.length === 0) {
    return <p className="text-af-dim text-sm">No sessions yet.</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-af-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-af-border bg-af-surface text-left">
            {["Date", "Type", "HR Avg", "HR Max", "Temp", "Distance", "Sprints", "Load", "VO2max", "Alert", ""].map((h) => (
              <th key={h} className="px-4 py-3 text-xs font-semibold text-af-dim uppercase tracking-widest whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sessionRows.map((row, i) => {
            const typeMeta = sessionTypeMeta[row.session.type];
            const alertM   = row.alertLevel ? alertMeta[row.alertLevel] : null;
            const isSelected = row.id === selectedId;
            return (
              <tr
                key={row.id}
                onClick={() => onSelect(row.id)}
                className={`border-b border-af-border/40 transition-colors cursor-pointer hover:bg-af-elevated
                  ${isSelected ? "bg-af-elevated" : i % 2 === 0 ? "bg-af-surface" : "bg-af-base"}`}
              >
                <td className="px-4 py-3 text-af-muted whitespace-nowrap">{formatShortDate(row.session.date)}</td>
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
                <td className="px-3 py-3 text-af-dim">
                  <IconChevronRight size={14} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Overview tab ─────────────────────────────────────────────────────────────

function OverviewTab({ latestSession, sessionRows, measurements, onViewSession }: {
  latestSession: SessionRow | null;
  sessionRows: SessionRow[];
  measurements: SerializedMeasurement[];
  onViewSession: (id: number) => void;
}) {
  const latest = latestSession;
  const alertM = latest?.alertLevel ? alertMeta[latest.alertLevel] : null;
  const latestM = measurements[measurements.length - 1] ?? null;

  const overviewStats = [
    { label: "HR Avg",        value: stat(latest?.hrAvg ?? null,      " bpm", 0), color: "text-red-400" },
    { label: "HR Max",        value: stat(latest?.hrMax ?? null,      " bpm", 0), color: "text-red-300" },
    { label: "Distance",      value: latest?.distance != null ? stat(latest.distance / 1000, " km", 2) : "—", color: "text-sky-400" },
    { label: "VO2max",        value: stat(latest?.vo2max ?? null,     "", 1),      color: "text-cyan-400" },
    { label: "Cardio Load",   value: stat(latest?.cardioLoad ?? null, "", 0),      color: "text-emerald-400" },
    { label: "Muscle Load",   value: stat(latest?.muscleLoad ?? null, "", 0),      color: "text-amber-400" },
    { label: "Total Sessions",value: String(sessionRows.length),                   color: "text-af-text" },
    { label: "Body Temp",     value: stat(latest?.avgBodyTemp ?? null," °C", 1),   color: "text-amber-300" },
  ];

  const bodyStats = latestM ? [
    { label: "Weight",      value: stat(latestM.weight,     " kg", 1) },
    { label: "BMI",         value: stat(latestM.bmi,        "", 1) },
    { label: "Fat %",       value: stat(latestM.fatPercent, "%", 1) },
    { label: "Muscle Mass", value: stat(latestM.muscleMass, " kg", 1) },
  ] : [];

  return (
    <div className="space-y-6">
      {/* Last session summary — clickable */}
      <div
        className={`bg-af-surface border border-af-border rounded-2xl p-6 ${latest ? "cursor-pointer hover:border-af-border-strong transition-colors" : ""}`}
        onClick={latest ? () => onViewSession(latest.id) : undefined}
      >
        <div className="flex items-center justify-between mb-5">
          <p className="text-xs font-semibold text-af-dim uppercase tracking-widest">Last Session</p>
          {latest && (
            <div className="flex items-center gap-2">
              {sessionTypeMeta[latest.session.type] && (
                <span className={`font-display font-bold text-[0.6rem] tracking-widest uppercase px-2 py-0.5 rounded-md ${sessionTypeMeta[latest.session.type].text} ${sessionTypeMeta[latest.session.type].bg}`}>
                  {latest.session.type}
                </span>
              )}
              <span className="text-xs text-af-muted">{formatShortDate(latest.session.date)}</span>
              {alertM && (
                <span className={`inline-flex items-center gap-1 text-[0.65rem] font-medium px-2 py-0.5 rounded-md border ${alertM.text} ${alertM.bg} ${alertM.border}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${alertM.dot}`} />
                  {alertM.label}
                </span>
              )}
              <IconChevronRight size={14} className="text-af-dim ml-1" />
            </div>
          )}
        </div>
        {latest ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {overviewStats.map(({ label, value, color }) => (
              <div key={label} className="bg-af-elevated rounded-xl px-4 py-3">
                <p className="text-xs text-af-dim uppercase tracking-widest mb-1">{label}</p>
                <p className={`font-display font-bold text-xl tracking-tight ${color}`}>{value}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-af-dim text-sm">No sessions recorded yet.</p>
        )}
      </div>

      {/* Latest body composition snapshot */}
      {latestM && (
        <div className="bg-af-surface border border-af-border rounded-2xl p-6">
          <p className="text-xs font-semibold text-af-dim uppercase tracking-widest mb-5">Latest Body Composition</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {bodyStats.map(({ label, value }) => (
              <div key={label} className="bg-af-elevated rounded-xl px-4 py-3">
                <p className="text-xs text-af-dim uppercase tracking-widest mb-1">{label}</p>
                <p className="font-display font-bold text-xl tracking-tight text-af-text">{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Root component ───────────────────────────────────────────────────────────

export default function AthleteDetailTabs({
  athleteId,
  chartData,
  measurements,
  actualAge,
  sessionRows,
  latestSession,
  spectator = false,
}: Props) {
  // Tab state is derived from the URL (?tab=...) so it survives refresh and
  // can be linked directly. "overview" is the default and is omitted from the URL.
  const TAB_VALUES = ["overview", "performance", "composition", "sessions", "condition", "season", "nutrition", "live"] as const;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get("tab");
  const activeTab = (TAB_VALUES as readonly string[]).includes(tabParam ?? "") ? tabParam! : "overview";

  function setActiveTab(v: string) {
    const params = new URLSearchParams(searchParams);
    if (v === "overview") params.delete("tab");
    else params.set("tab", v);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null);

  function openSession(id: number) {
    setSelectedSessionId(id);
    setActiveTab("sessions");
  }

  function closeSession() {
    setSelectedSessionId(null);
  }

  const selectedSession = selectedSessionId != null
    ? sessionRows.find((r) => r.id === selectedSessionId) ?? null
    : null;

  return (
    <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); setSelectedSessionId(null); }} className="space-y-5">
      <TabsList className="bg-af-elevated border border-af-border h-10 p-1 gap-1">
        <TabsTrigger value="overview"    className="text-xs font-semibold uppercase tracking-wide data-[state=active]:bg-af-surface data-[state=active]:text-af-text text-af-muted">Overview</TabsTrigger>
        <TabsTrigger value="performance" className="text-xs font-semibold uppercase tracking-wide data-[state=active]:bg-af-surface data-[state=active]:text-af-text text-af-muted">Performance</TabsTrigger>
        <TabsTrigger value="composition" className="text-xs font-semibold uppercase tracking-wide data-[state=active]:bg-af-surface data-[state=active]:text-af-text text-af-muted">Body Composition</TabsTrigger>
        <TabsTrigger value="sessions"    className="text-xs font-semibold uppercase tracking-wide data-[state=active]:bg-af-surface data-[state=active]:text-af-text text-af-muted">Sessions</TabsTrigger>
        <TabsTrigger value="condition"   className="text-xs font-semibold uppercase tracking-wide data-[state=active]:bg-af-surface data-[state=active]:text-af-text text-af-muted">Condition</TabsTrigger>
        <TabsTrigger value="season"      className="text-xs font-semibold uppercase tracking-wide data-[state=active]:bg-af-surface data-[state=active]:text-af-text text-af-muted">Season</TabsTrigger>
        <TabsTrigger value="nutrition"   className="text-xs font-semibold uppercase tracking-wide data-[state=active]:bg-af-surface data-[state=active]:text-af-text text-af-muted">Nutrition</TabsTrigger>
        <TabsTrigger value="live"        className="text-xs font-semibold uppercase tracking-wide data-[state=active]:bg-af-surface data-[state=active]:text-af-text text-af-muted">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse mr-1.5 inline-block" />
          Live
        </TabsTrigger>
      </TabsList>

      <TabsContent value="overview">
        <OverviewTab
          latestSession={latestSession}
          sessionRows={sessionRows}
          measurements={measurements}
          onViewSession={openSession}
        />
      </TabsContent>

      <TabsContent value="performance">
        <AthleteCharts data={chartData} />
      </TabsContent>

      <TabsContent value="composition">
        <BodyCompositionCharts measurements={measurements} actualAge={actualAge} />
      </TabsContent>

      <TabsContent value="sessions">
        {selectedSession ? (
          <SessionDetailView session={selectedSession} allSessions={sessionRows} onBack={closeSession} />
        ) : (
          <SessionsTab
            sessionRows={sessionRows}
            selectedId={selectedSessionId}
            onSelect={setSelectedSessionId}
          />
        )}
      </TabsContent>

      <TabsContent value="condition">
        <ConditionTab athleteId={athleteId} />
      </TabsContent>

      <TabsContent value="season">
        <SeasonTab sessionRows={sessionRows} athleteId={athleteId} />
      </TabsContent>

      <TabsContent value="nutrition">
        <NutritionTab athleteId={athleteId} />
      </TabsContent>

      {/* forceMount keeps the live panel (SSE + in-progress training) alive
          across tab switches; Radix sets `hidden` when inactive. */}
      <TabsContent value="live" forceMount className="data-[state=inactive]:hidden">
        <LiveTrainingPanel athleteId={athleteId} spectator={spectator} />
      </TabsContent>
    </Tabs>
  );
}

// ─── Season Tab ───────────────────────────────────────────────────────────────

function getSeasonYear(date: Date): number {
  // Season runs Aug 1 → Jul 31. A session in Jan 2026 belongs to season 2025 (2025/26).
  const m = date.getMonth(); // 0=Jan
  return m >= 7 ? date.getFullYear() : date.getFullYear() - 1;
}

function SeasonTab({ sessionRows, athleteId }: { sessionRows: SessionRow[]; athleteId: number }) {
  const seasons = Array.from(
    new Set(sessionRows.map((r) => getSeasonYear(new Date(r.session.date))))
  ).sort((a, b) => b - a);

  const [selectedSeason, setSelectedSeason] = useState<number>(seasons[0] ?? new Date().getFullYear());

  const start = new Date(`${selectedSeason}-08-01`);
  const end   = new Date(`${selectedSeason + 1}-07-31T23:59:59`);
  const rows  = sessionRows.filter((r) => {
    const d = new Date(r.session.date);
    return d >= start && d <= end;
  });

  const typeCounts = rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.session.type] = (acc[r.session.type] ?? 0) + 1;
    return acc;
  }, {});

  const alertCounts = rows.reduce<Record<string, number>>((acc, r) => {
    const l = r.alertLevel ?? "NORMAL";
    acc[l] = (acc[l] ?? 0) + 1;
    return acc;
  }, {});

  const vals = (fn: (r: SessionRow) => number | null) =>
    rows.map(fn).filter((v): v is number => v != null);

  const mean = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const max  = (arr: number[]) => arr.length ? Math.max(...arr) : null;
  const sum  = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

  const totalDist     = sum(vals((r) => r.distance));
  const avgCardio     = mean(vals((r) => r.cardioLoad));
  const avgHr         = mean(vals((r) => r.hrAvg));
  const peakVo2       = max(vals((r) => r.vo2max));
  const totalSprints  = sum(vals((r) => r.sprintCount));

  const best  = rows.filter((r) => r.cardioLoad != null).sort((a, b) => (b.cardioLoad ?? 0) - (a.cardioLoad ?? 0))[0] ?? null;
  const worst = rows.filter((r) => r.cardioLoad != null).sort((a, b) => (a.cardioLoad ?? 0) - (b.cardioLoad ?? 0))[0] ?? null;

  const alertColors: Record<string, string> = {
    CRITICAL: "bg-rose-400", SYSTEMIC_ALERT: "bg-orange-400",
    ACCUMULATION: "bg-amber-400", NORMAL: "bg-emerald-400",
  };

  const typeColors: Record<string, string> = {
    TRAINING: "bg-blue-400", MATCH: "bg-violet-400", TEST: "bg-cyan-400",
  };

  const exportXlsx = `/api/coach/athletes/${athleteId}/export?season=${selectedSeason}`;
  const exportPdf = `/api/coach/athletes/${athleteId}/export-pdf?season=${selectedSeason}`;

  return (
    <div className="space-y-6">
      {/* Season selector + export */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="text-xs text-af-dim uppercase tracking-widest font-semibold">Season</span>
          <select
            className="bg-af-elevated border border-af-border rounded-xl px-3 py-1.5 text-sm text-af-text focus:outline-none focus:border-af-accent/50 transition-colors"
            value={selectedSeason}
            onChange={(e) => setSelectedSeason(Number(e.target.value))}
          >
            {seasons.map((y) => (
              <option key={y} value={y}>{y}/{String(y + 1).slice(2)}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={exportPdf}
            download
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-4 py-2 rounded-xl transition-colors"
          >
            Export PDF
          </a>
          <a
            href={exportXlsx}
            download
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-4 py-2 rounded-xl transition-colors"
          >
            Export Excel
          </a>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-af-dim text-sm">No sessions in this season.</p>
      ) : (
        <>
          {/* Summary stat cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Sessions",    value: String(rows.length) },
              { label: "Distance",    value: totalDist > 0 ? `${(totalDist / 1000).toFixed(1)} km` : "—" },
              { label: "Avg Load",    value: avgCardio != null ? avgCardio.toFixed(0) : "—" },
              { label: "Avg HR",      value: avgHr != null ? `${avgHr.toFixed(0)} bpm` : "—" },
              { label: "Peak VO2max", value: peakVo2 != null ? peakVo2.toFixed(1) : "—" },
              { label: "Sprints",     value: totalSprints > 0 ? String(totalSprints) : "—" },
            ].map(({ label, value }) => (
              <div key={label} className="bg-af-elevated border border-af-border rounded-xl px-4 py-4">
                <p className="text-[0.65rem] text-af-dim uppercase tracking-widest mb-1.5">{label}</p>
                <p className="font-display font-bold text-xl tracking-tight leading-none text-af-text">{value}</p>
              </div>
            ))}
          </div>

          {/* Session type breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-af-surface border border-af-border rounded-2xl p-5">
              <p className="text-xs text-af-dim uppercase tracking-widest font-semibold mb-3">Session Types</p>
              <div className="space-y-2.5">
                {Object.entries(typeCounts).map(([type, count]) => (
                  <div key={type} className="flex items-center gap-3">
                    <span className="text-xs text-af-muted w-20">{type}</span>
                    <div className="flex-1 h-2 bg-af-base rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${typeColors[type] ?? "bg-af-border"}`}
                        style={{ width: `${(count / rows.length) * 100}%` }}
                      />
                    </div>
                    <span className="text-xs text-af-dim w-6 text-right">{count}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Alert level distribution */}
            <div className="bg-af-surface border border-af-border rounded-2xl p-5">
              <p className="text-xs text-af-dim uppercase tracking-widest font-semibold mb-3">Alert Distribution</p>
              <div className="space-y-2.5">
                {(["NORMAL", "ACCUMULATION", "SYSTEMIC_ALERT", "CRITICAL"] as const).map((level) => {
                  const count = alertCounts[level] ?? 0;
                  return (
                    <div key={level} className="flex items-center gap-3">
                      <span className="text-xs text-af-muted w-28 truncate">{alertMeta[level]?.label ?? level}</span>
                      <div className="flex-1 h-2 bg-af-base rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${alertColors[level]}`}
                          style={{ width: rows.length > 0 ? `${(count / rows.length) * 100}%` : "0%" }}
                        />
                      </div>
                      <span className="text-xs text-af-dim w-6 text-right">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Best / worst sessions */}
          {(best || worst) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: "Highest Load Session", row: best,  accent: "text-emerald-400" },
                { label: "Lowest Load Session",  row: worst, accent: "text-rose-400" },
              ].filter(({ row }) => row != null).map(({ label, row, accent }) => (
                <div key={label} className="bg-af-surface border border-af-border rounded-2xl p-5">
                  <p className="text-xs text-af-dim uppercase tracking-widest font-semibold mb-2">{label}</p>
                  <p className="text-sm font-medium text-af-text">{formatDate(row!.session.date)}</p>
                  <p className={`font-display font-bold text-2xl mt-1 ${accent}`}>
                    {stat(row!.cardioLoad, " load")}
                  </p>
                  <p className="text-xs text-af-muted mt-1">
                    {stat(row!.distance != null ? row!.distance / 1000 : null, " km", 1)} · {stat(row!.hrAvg, " bpm avg HR")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Condition Tab ─────────────────────────────────────────────────────────────

type ConditionRecord = {
  id: number;
  muscleData: MuscleData;
  fatigueLevel: number | null;
  notes: string | null;
  seenByCoach: boolean;
  createdAt: string;
};

const fatigueLabels = ["", "Fresh", "Good", "Moderate", "Tired", "Exhausted"];
const fatigueColors = ["", "text-af-accent", "text-emerald-400", "text-amber-400", "text-orange-400", "text-rose-400"];

function ConditionTab({ athleteId }: { athleteId: number }) {
  const [conditions, setConditions] = useState<ConditionRecord[]>([]);
  const [loading, setLoading]       = useState(true);
  const [marking, setMarking]       = useState<number | null>(null);
  const [selected, setSelected]     = useState<ConditionRecord | null>(null);

  const load = () => {
    setLoading(true);
    fetch(`/api/athlete/condition?athleteId=${athleteId}`)
      .then((r) => r.json())
      .then((d) => {
        setConditions(d.conditions ?? []);
        setSelected(d.conditions?.[0] ?? null);
      })
      .finally(() => setLoading(false));
  };

  useState(() => { load(); });

  const markSeen = async (id: number) => {
    setMarking(id);
    await fetch(`/api/coach/condition/${id}/seen`, { method: "PUT" });
    setMarking(null);
    load();
  };

  if (loading) return <div className="py-16 text-center text-af-dim text-sm">Loading condition history…</div>;

  if (conditions.length === 0) {
    return (
      <div className="py-16 text-center">
        <p className="text-af-muted text-sm">No condition reports submitted yet.</p>
        <p className="text-af-dim text-xs mt-1">The athlete will appear here once they submit a pre-session check-in.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6">
      {/* Sidebar: history list */}
      <div className="flex flex-col gap-2">
        <p className="text-[0.65rem] font-semibold uppercase tracking-widest text-af-dim mb-1">History</p>
        {conditions.map((c) => {
          const date = new Date(c.createdAt);
          const isSelected = selected?.id === c.id;
          const muscleCount = Object.keys(c.muscleData).length;
          return (
            <button
              key={c.id}
              onClick={() => setSelected(c)}
              className={`text-left rounded-xl border px-4 py-3 transition-colors ${
                isSelected
                  ? "bg-af-surface border-af-accent/40"
                  : "bg-af-surface border-af-border hover:border-af-border-strong"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-af-text">
                  {date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}
                </span>
                {!c.seenByCoach && (
                  <span className="w-1.5 h-1.5 rounded-full bg-af-accent shrink-0" />
                )}
              </div>
              <p className="text-[0.65rem] text-af-dim mt-0.5">
                {muscleCount} muscle{muscleCount !== 1 ? "s" : ""} flagged
                {c.fatigueLevel ? ` · fatigue ${c.fatigueLevel}/5` : ""}
              </p>
            </button>
          );
        })}
      </div>

      {/* Detail panel */}
      {selected && (
        <div className="bg-af-surface border border-af-border rounded-2xl p-6 flex flex-col gap-6">
          {/* Header */}
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <p className="text-xs text-af-dim uppercase tracking-widest font-semibold">
                {new Date(selected.createdAt).toLocaleDateString("en-GB", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
              </p>
              {selected.fatigueLevel && (
                <p className={`text-sm font-bold mt-0.5 ${fatigueColors[selected.fatigueLevel]}`}>
                  Fatigue: {selected.fatigueLevel}/5 — {fatigueLabels[selected.fatigueLevel]}
                </p>
              )}
            </div>
            {!selected.seenByCoach && (
              <button
                onClick={() => markSeen(selected.id)}
                disabled={marking === selected.id}
                className="text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-4 py-2 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {marking === selected.id ? "Marking…" : "Mark as seen"}
              </button>
            )}
            {selected.seenByCoach && (
              <span className="text-xs text-af-accent font-semibold uppercase tracking-widest">✓ Seen</span>
            )}
          </div>

          {/* Body map read-only */}
          <BodyMap value={selected.muscleData} readOnly />

          {/* Muscle chips */}
          {Object.keys(selected.muscleData).length > 0 && (
            <div className="flex flex-wrap gap-2">
              {Object.entries(selected.muscleData).map(([id, state]) => (
                <span key={id} className={`text-[0.65rem] font-bold uppercase tracking-widest px-2.5 py-1 rounded-md border ${
                  state === "sore" ? "text-amber-400 bg-amber-400/10 border-amber-400/20" : "text-rose-400 bg-rose-400/10 border-rose-400/20"
                }`}>
                  {id.replace(/-/g, " ")} — {state}
                </span>
              ))}
            </div>
          )}

          {/* Notes */}
          {selected.notes && (
            <div className="bg-af-elevated border border-af-border rounded-xl px-4 py-3">
              <p className="text-[0.65rem] uppercase tracking-widest text-af-dim font-semibold mb-1">Notes</p>
              <p className="text-sm text-af-muted">{selected.notes}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Nutrition Tab ─────────────────────────────────────────────────────────────

type NutritionRec = {
  id: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  hydration: number;
  focus: string;
  preMeal: string;
  postMeal: string;
  notes: string;
  basedOnLoad: number | null;
  alertLevel: string | null;
  generatedAt: string;
};

const focusMeta: Record<string, { label: string; color: string; bg: string; border: string; desc: string }> = {
  RECOVERY:    { label: "Recovery",    color: "text-sky-400",     bg: "bg-sky-400/10",     border: "border-sky-400/20",     desc: "Focus on replenishing glycogen stores and reducing inflammation." },
  PERFORMANCE: { label: "Performance", color: "text-violet-400",  bg: "bg-violet-400/10",  border: "border-violet-400/20",  desc: "Optimise energy availability for high-intensity output." },
  MAINTENANCE: { label: "Maintenance", color: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", desc: "Sustain current body composition and energy balance." },
  WEIGHT_LOSS: { label: "Body Comp",   color: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20",   desc: "Reduce fat mass while preserving lean muscle." },
};

function MacroBar({ label, grams, total, color, icon }: {
  label: string; grams: number; total: number; color: string; icon: React.ReactNode;
}) {
  const pct = total > 0 ? Math.round((grams / total) * 100) : 0;
  const kcal = label === "Fat" ? grams * 9 : grams * 4;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`${color}`}>{icon}</span>
          <span className="text-xs font-semibold text-af-text">{label}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-display font-bold text-lg leading-none text-af-text">{grams}g</span>
          <span className="text-xs text-af-dim">{kcal} kcal</span>
        </div>
      </div>
      <div className="h-2 bg-af-elevated rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${color.replace("text-", "bg-")} transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[0.65rem] text-af-dim">{pct}% of total macros</p>
    </div>
  );
}

function NutritionTab({ athleteId }: { athleteId: number }) {
  const [rec, setRec] = useState<NutritionRec | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const load = () => {
    setLoading(true);
    fetch(`/api/athlete/nutrition?athleteId=${athleteId}`)
      .then((r) => r.json())
      .then((d) => setRec(d.recommendation ?? null))
      .finally(() => setLoading(false));
  };

  useState(() => { load(); });

  const generate = async () => {
    setGenerating(true);
    const res = await fetch("/api/athlete/nutrition", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ athleteId }),
    });
    const d = await res.json();
    setRec(d.recommendation ?? null);
    setGenerating(false);
  };

  const focusM = rec ? (focusMeta[rec.focus] ?? focusMeta.MAINTENANCE) : null;
  const totalGrams = rec ? rec.protein + rec.carbs + rec.fat : 0;

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-af-accent/30 border-t-af-accent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header: focus badge + generate button + timestamp */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-af-dim uppercase tracking-widest">
            <IconSalad size={13} /> Nutrition Plan
          </div>
          {focusM && (
            <span className={`inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest px-2.5 py-1 rounded-lg border ${focusM.color} ${focusM.bg} ${focusM.border}`}>
              {focusM.label}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {rec && (
            <span className="text-xs text-af-dim">
              Generated {new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(rec.generatedAt))}
            </span>
          )}
          <button
            onClick={generate}
            disabled={generating}
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-4 py-2 rounded-xl hover:bg-af-accent/90 transition-colors disabled:opacity-50"
          >
            <IconRefresh size={13} className={generating ? "animate-spin" : ""} />
            {generating ? "Generating…" : rec ? "Regenerate" : "Generate Plan"}
          </button>
        </div>
      </div>

      {!rec ? (
        /* Empty state */
        <div className="bg-af-surface border border-af-border rounded-2xl px-8 py-16 flex flex-col items-center text-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-af-elevated border border-af-border flex items-center justify-center">
            <IconSalad size={22} className="text-af-muted" />
          </div>
          <div>
            <p className="text-sm font-medium text-af-text mb-1">No nutrition plan yet</p>
            <p className="text-xs text-af-dim max-w-xs">Generate a personalised plan based on this athlete&apos;s recent training load, body composition, and alert status.</p>
          </div>
          <button
            onClick={generate}
            disabled={generating}
            className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-5 py-2.5 rounded-xl hover:bg-af-accent/90 transition-colors disabled:opacity-50 mt-2"
          >
            <IconRefresh size={13} className={generating ? "animate-spin" : ""} />
            {generating ? "Generating…" : "Generate Plan"}
          </button>
        </div>
      ) : (
        <>
          {/* Focus description */}
          {focusM && (
            <div className={`rounded-xl border px-4 py-3 text-sm ${focusM.color} ${focusM.bg} ${focusM.border}`}>
              {focusM.desc}
              {rec.basedOnLoad != null && (
                <span className="ml-2 text-xs opacity-70">Avg load: {rec.basedOnLoad.toFixed(0)}</span>
              )}
            </div>
          )}

          {/* Top row: calories + hydration */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-af-surface border border-af-border rounded-2xl p-6 flex items-center gap-5">
              <div className="w-12 h-12 rounded-xl bg-orange-400/10 border border-orange-400/20 flex items-center justify-center shrink-0">
                <IconFlame size={22} className="text-orange-400" />
              </div>
              <div>
                <p className="text-[0.65rem] text-af-dim uppercase tracking-widest mb-1">Daily Calories</p>
                <p className="font-display font-bold text-3xl tracking-tight leading-none text-af-text">{rec.calories.toLocaleString()}</p>
                <p className="text-xs text-af-dim mt-1">kcal / day</p>
              </div>
            </div>
            <div className="bg-af-surface border border-af-border rounded-2xl p-6 flex items-center gap-5">
              <div className="w-12 h-12 rounded-xl bg-sky-400/10 border border-sky-400/20 flex items-center justify-center shrink-0">
                <IconDroplet size={22} className="text-sky-400" />
              </div>
              <div>
                <p className="text-[0.65rem] text-af-dim uppercase tracking-widest mb-1">Hydration</p>
                <p className="font-display font-bold text-3xl tracking-tight leading-none text-af-text">{rec.hydration.toFixed(1)}</p>
                <p className="text-xs text-af-dim mt-1">litres / day</p>
              </div>
            </div>
          </div>

          {/* Macros breakdown */}
          <div className="bg-af-surface border border-af-border rounded-2xl p-6 space-y-5">
            <p className="text-xs font-semibold text-af-dim uppercase tracking-widest">Macro Split</p>
            <MacroBar label="Protein" grams={rec.protein} total={totalGrams} color="text-rose-400"    icon={<IconMeat size={14} />} />
            <MacroBar label="Carbs"   grams={rec.carbs}   total={totalGrams} color="text-amber-400"   icon={<IconFlame size={14} />} />
            <MacroBar label="Fat"     grams={rec.fat}     total={totalGrams} color="text-violet-400"  icon={<IconDroplet size={14} />} />
          </div>

          {/* Pre / post meal */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-af-surface border border-af-border rounded-2xl p-5 space-y-2">
              <p className="text-[0.65rem] font-semibold text-af-dim uppercase tracking-widest">Pre-Training Meal</p>
              <p className="text-sm text-af-muted leading-relaxed">{rec.preMeal}</p>
            </div>
            <div className="bg-af-surface border border-af-border rounded-2xl p-5 space-y-2">
              <p className="text-[0.65rem] font-semibold text-af-dim uppercase tracking-widest">Post-Training Meal</p>
              <p className="text-sm text-af-muted leading-relaxed">{rec.postMeal}</p>
            </div>
          </div>

          {/* Notes */}
          <div className="bg-af-surface border border-af-border rounded-2xl p-5 space-y-3">
            <p className="text-[0.65rem] font-semibold text-af-dim uppercase tracking-widest">Coach Notes</p>
            <ul className="space-y-2">
              {rec.notes.split(/(?<=\.)\s+/).filter(Boolean).map((sentence: string, i: number) => (
                <li key={i} className="flex gap-2 text-sm text-af-muted leading-relaxed">
                  <span className="text-af-accent mt-1 shrink-0">&#8226;</span>
                  <span>{sentence.trim()}</span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
