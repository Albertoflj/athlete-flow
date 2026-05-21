"use client";

import { useEffect, useState, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { Spinner } from "@/components/ui/spinner";
import {
  IconCalendar, IconClock, IconCloudRain, IconSnowflake,
  IconWind, IconSun, IconCloud, IconFlame, IconTemperature,
  IconUsers, IconChevronRight, IconDeviceFloppy, IconDownload,
} from "@tabler/icons-react";

// ─── Types ────────────────────────────────────────────────────────────────────

type AthleteRow = {
  id: number;
  athleteId: number;
  athleteName: string | null;
  ageCategory: string | null;
  groupSlug: string | null;
  hrAvg: number | null;
  hrMax: number | null;
  distance: number | null;
  sprintCount: number | null;
  maxSpeed: number | null;
  cardioLoad: number | null;
  muscleLoad: number | null;
  vo2max: number | null;
  avgBodyTemp: number | null;
  alertLevel: string | null;
  conclusion: string | null;
};

type SessionDetail = {
  id: number;
  type: string;
  date: string;
  duration: number;
  temperature: number | null;
  weatherCondition: string | null;
  notes: string | null;
  context: string | null;
  staffConclusions: string | null;
  avgCardioLoad: number | null;
  avgMuscleLoad: number | null;
  avgHrPercent: number | null;
  avgDistance: number | null;
  group: { name: string; ageCategory: string; id: number };
  athleteData: AthleteRow[];
};

// ─── Design maps ─────────────────────────────────────────────────────────────

const alertMeta: Record<string, { text: string; bg: string; border: string; dot: string; label: string; order: number }> = {
  CRITICAL:       { text: "text-rose-400",    bg: "bg-rose-400/10",    border: "border-rose-400/20",    dot: "bg-rose-400",    label: "Critical",       order: 0 },
  SYSTEMIC_ALERT: { text: "text-orange-400",  bg: "bg-orange-400/10",  border: "border-orange-400/20",  dot: "bg-orange-400",  label: "Systemic Alert", order: 1 },
  ACCUMULATION:   { text: "text-amber-400",   bg: "bg-amber-400/10",   border: "border-amber-400/20",   dot: "bg-amber-400",   label: "Accumulation",   order: 2 },
  NORMAL:         { text: "text-emerald-400", bg: "bg-emerald-400/10", border: "border-emerald-400/20", dot: "bg-emerald-400", label: "Normal",         order: 3 },
};

const sessionTypeMeta: Record<string, { text: string; bg: string }> = {
  TRAINING: { text: "text-blue-400",   bg: "bg-blue-400/10" },
  MATCH:    { text: "text-violet-400", bg: "bg-violet-400/10" },
  TEST:     { text: "text-cyan-400",   bg: "bg-cyan-400/10" },
};

const categorySlug: Record<string, string> = {
  U15: "u15", U17: "u17", U19: "u19", SENIOR: "senior",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(v: number | null | undefined, unit = "", dec = 0): string {
  if (v == null) return "—";
  return `${v.toFixed(dec)}${unit}`;
}

function formatDate(d: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(d));
}

function WeatherIcon({ condition }: { condition: string | null }) {
  const cls = "text-af-muted";
  switch (condition) {
    case "RAIN":         return <IconCloudRain size={15} className={cls} />;
    case "SNOW":         return <IconSnowflake size={15} className={cls} />;
    case "WIND":         return <IconWind size={15} className={cls} />;
    case "CLOUDY":       return <IconCloud size={15} className={cls} />;
    case "EXTREME_HEAT": return <IconFlame size={15} className="text-orange-400" />;
    case "EXTREME_COLD": return <IconSnowflake size={15} className="text-sky-400" />;
    default:             return <IconSun size={15} className={cls} />;
  }
}

function weatherLabel(w: string | null): string {
  if (!w) return "";
  return w.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// ─── Staff Conclusions editor ─────────────────────────────────────────────────

function ConclusionsEditor({ sessionId, initial }: { sessionId: number; initial: string | null }) {
  const [value, setValue] = useState(initial ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function save() {
    setSaving(true);
    setSaved(false);
    await fetch(`/api/coach/sessions/${sessionId}/conclusions`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ staffConclusions: value }),
    });
    setSaving(false);
    setSaved(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setSaved(false), 2500);
  }

  return (
    <div className="space-y-3">
      <textarea
        className="w-full min-h-[100px] bg-af-elevated border border-af-border rounded-xl px-4 py-3 text-sm text-af-text placeholder:text-af-dim focus:outline-none focus:border-af-accent/50 focus:ring-1 focus:ring-af-accent/20 transition-colors resize-y"
        placeholder="Add staff conclusions, observations, or notes about this session…"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="flex items-center gap-3">
        <button
          onClick={save}
          disabled={saving}
          className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-4 py-2 rounded-lg hover:bg-af-accent/90 transition-colors disabled:opacity-50"
        >
          <IconDeviceFloppy size={14} />
          {saving ? "Saving…" : "Save"}
        </button>
        {saved && <span className="text-xs text-emerald-400 font-medium">Saved</span>}
      </div>
    </div>
  );
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function SessionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/coach/sessions/${id}`)
      .then(async (r) => {
        if (!r.ok) {
          const d = await r.json().catch(() => ({}));
          throw new Error(d.error ?? "Failed to load session");
        }
        return r.json();
      })
      .then((d) => setSession(d.session))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  const typeMeta = session ? sessionTypeMeta[session.type] : null;
  const groupSlug = session ? categorySlug[session.group.ageCategory] : null;

  // Sort athletes: CRITICAL → SYSTEMIC_ALERT → ACCUMULATION → NORMAL → null
  const sortedAthletes = session
    ? [...session.athleteData].sort((a, b) => {
        const oa = a.alertLevel ? (alertMeta[a.alertLevel]?.order ?? 99) : 99;
        const ob = b.alertLevel ? (alertMeta[b.alertLevel]?.order ?? 99) : 99;
        return oa - ob;
      })
    : [];

  return (
    <main className="min-h-screen bg-af-base font-body text-af-text">
      <DashboardHeader />

      <div className="max-w-screen-2xl mx-auto px-6 lg:px-10 py-8 space-y-6">

        {loading && (
          <div className="flex items-center justify-center py-32">
            <Spinner size="lg" className="text-af-border" />
          </div>
        )}

        {error && (
          <div className="bg-rose-400/10 border border-rose-400/20 rounded-2xl px-6 py-5 text-rose-400 text-sm">
            {error}
          </div>
        )}

        {session && (
          <>
            {/* ── Hero card ── */}
            <div className="relative bg-af-surface border border-af-border rounded-2xl overflow-hidden">
              {/* Accent top stripe keyed to session type */}
              <div className={`absolute top-0 left-0 right-0 h-0.5 ${
                session.type === "MATCH" ? "bg-linear-to-r from-violet-400/80 to-transparent" :
                session.type === "TEST"  ? "bg-linear-to-r from-cyan-400/80 to-transparent"   :
                                           "bg-linear-to-r from-blue-400/80 to-transparent"
              }`} />
              <div className="px-8 py-6">
                {/* Breadcrumb */}
                <div className="flex items-center gap-1.5 text-xs text-af-dim mb-5">
                  <Link href="/dashboard" className="hover:text-af-text transition-colors">Dashboard</Link>
                  <IconChevronRight size={12} />
                  {groupSlug && (
                    <>
                      <Link href={`/dashboard/groups/${groupSlug}`} className="hover:text-af-text transition-colors">
                        {session.group.name}
                      </Link>
                      <IconChevronRight size={12} />
                    </>
                  )}
                  <span className="text-af-muted">Session #{session.id}</span>
                </div>

                <div className="flex flex-wrap items-start justify-between gap-6">
                  {/* Left: type + date */}
                  <div>
                    <div className="flex items-center gap-3 mb-3">
                      {typeMeta && (
                        <span className={`font-display font-bold text-xs tracking-widest uppercase px-2.5 py-1 rounded-lg ${typeMeta.text} ${typeMeta.bg}`}>
                          {session.type}
                        </span>
                      )}
                      <h1 className="font-display font-bold text-4xl tracking-tight leading-none">
                        {formatDate(session.date)}
                      </h1>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-af-muted">
                      <span className="flex items-center gap-1.5 bg-af-elevated border border-af-border rounded-lg px-2.5 py-1">
                        <IconClock size={13} />
                        {session.duration} min
                      </span>
                      <span className="flex items-center gap-1.5 bg-af-elevated border border-af-border rounded-lg px-2.5 py-1">
                        <IconUsers size={13} />
                        {session.athleteData.length} athletes
                      </span>
                      {session.weatherCondition && (
                        <span className="flex items-center gap-1.5 bg-af-elevated border border-af-border rounded-lg px-2.5 py-1">
                          <WeatherIcon condition={session.weatherCondition} />
                          {weatherLabel(session.weatherCondition)}
                        </span>
                      )}
                      {session.temperature != null && (
                        <span className="flex items-center gap-1.5 bg-af-elevated border border-af-border rounded-lg px-2.5 py-1">
                          <IconTemperature size={13} />
                          {session.temperature}°C
                        </span>
                      )}
                    </div>
                    {(session.context || session.notes) && (
                      <p className="text-sm text-af-muted mt-3 max-w-xl leading-relaxed">
                        {session.context ?? session.notes}
                      </p>
                    )}
                  </div>

                  {/* Right: aggregate stats + export */}
                  <div className="flex flex-col items-end gap-5">
                    <div className="flex items-center gap-2">
                      <a
                        href={`/api/coach/sessions/${session.id}/export-pdf`}
                        download
                        className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-4 py-2 rounded-xl transition-colors"
                      >
                        <IconDownload size={13} />
                        PDF
                      </a>
                      <a
                        href={`/api/coach/sessions/${session.id}/export`}
                        download
                        className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest border border-af-border hover:border-af-accent/40 text-af-muted hover:text-af-accent px-4 py-2 rounded-xl transition-colors"
                      >
                        <IconDownload size={13} />
                        Excel
                      </a>
                    </div>
                    <div className="flex items-center gap-0 divide-x divide-af-border">
                      {[
                        { label: "HR %",     value: fmt(session.avgHrPercent, "%", 0) },
                        { label: "Distance", value: session.avgDistance != null ? fmt(session.avgDistance / 1000, " km", 1) : "—" },
                        { label: "C.Load",   value: fmt(session.avgCardioLoad, "",  0) },
                        { label: "M.Load",   value: fmt(session.avgMuscleLoad, "",  0) },
                      ].map(({ label, value }, i) => (
                        <div key={label} className={`${i > 0 ? "pl-8" : ""} ${i < 3 ? "pr-8" : ""}`}>
                          <div className="text-[0.6rem] text-af-dim uppercase tracking-widest mb-1">{label}</div>
                          <div className="font-display font-bold text-2xl tracking-tight leading-none">{value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Athletes table ── */}
            <section>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-semibold text-af-dim uppercase tracking-widest flex items-center gap-2">
                  <IconUsers size={13} /> Athletes
                  <span className="text-af-border font-normal">({sortedAthletes.length})</span>
                </h2>
                {/* Alert summary pills */}
                <div className="flex items-center gap-2">
                  {(["CRITICAL", "SYSTEMIC_ALERT", "ACCUMULATION"] as const).map((level) => {
                    const count = sortedAthletes.filter((a) => a.alertLevel === level).length;
                    if (!count) return null;
                    const m = alertMeta[level];
                    return (
                      <span key={level} className={`inline-flex items-center gap-1 text-[0.6rem] font-bold uppercase tracking-widest px-2 py-0.5 rounded-md border ${m.text} ${m.bg} ${m.border}`}>
                        <span className={`w-1 h-1 rounded-full ${m.dot}`} />
                        {count} {m.label}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="bg-af-surface border border-af-border rounded-2xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-af-border bg-af-elevated/50">
                        {["Athlete", "HR Avg", "HR Max", "Distance", "Sprints", "Max Speed", "Cardio Load", "Muscle Load", "VO2max", "Body Temp", "Alert"].map((h) => (
                          <th key={h} className="px-4 py-3 text-left text-[0.6rem] font-semibold text-af-dim uppercase tracking-widest whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-af-border/60">
                      {sortedAthletes.map((row) => {
                        const alert = row.alertLevel ? alertMeta[row.alertLevel] : null;
                        const slug = row.ageCategory ? categorySlug[row.ageCategory] : null;
                        const isCritical = row.alertLevel === "CRITICAL";
                        return (
                          <tr key={row.id} className={`hover:bg-af-elevated transition-colors ${isCritical ? "bg-rose-400/3" : ""}`}>
                            <td className="px-4 py-3.5 font-medium whitespace-nowrap">
                              {slug ? (
                                <Link
                                  href={`/dashboard/groups/${slug}/athletes/${row.athleteId}`}
                                  className="text-af-text hover:text-af-accent transition-colors flex items-center gap-1.5 group"
                                >
                                  {row.athleteName ?? "—"}
                                  <IconChevronRight size={11} className="text-af-dim opacity-0 group-hover:opacity-100 transition-opacity" />
                                </Link>
                              ) : (
                                <span>{row.athleteName ?? "—"}</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-af-muted tabular-nums">{fmt(row.hrAvg, " bpm")}</td>
                            <td className="px-4 py-3.5 text-af-muted tabular-nums">{fmt(row.hrMax, " bpm")}</td>
                            <td className="px-4 py-3.5 text-af-muted tabular-nums">{row.distance != null ? fmt(row.distance / 1000, " km", 2) : "—"}</td>
                            <td className="px-4 py-3.5 text-af-muted tabular-nums">{fmt(row.sprintCount)}</td>
                            <td className="px-4 py-3.5 text-af-muted tabular-nums">{fmt(row.maxSpeed, " m/s", 1)}</td>
                            <td className="px-4 py-3.5">
                              {row.cardioLoad != null ? (
                                <span className="font-medium text-emerald-400 tabular-nums">{row.cardioLoad.toFixed(0)}</span>
                              ) : <span className="text-af-dim">—</span>}
                            </td>
                            <td className="px-4 py-3.5">
                              {row.muscleLoad != null ? (
                                <span className="font-medium text-amber-400 tabular-nums">{row.muscleLoad.toFixed(0)}</span>
                              ) : <span className="text-af-dim">—</span>}
                            </td>
                            <td className="px-4 py-3.5 text-af-muted tabular-nums">{fmt(row.vo2max, "", 1)}</td>
                            <td className="px-4 py-3.5 text-amber-300 tabular-nums">{row.avgBodyTemp != null ? `${row.avgBodyTemp.toFixed(1)} °C` : "—"}</td>
                            <td className="px-4 py-3.5">
                              {alert ? (
                                <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded border whitespace-nowrap ${alert.text} ${alert.bg} ${alert.border}`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${alert.dot}`} />
                                  {alert.label}
                                </span>
                              ) : (
                                <span className="text-af-dim text-xs">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>

            {/* ── Staff conclusions ── */}
            <section>
              <h2 className="text-xs font-semibold text-af-dim uppercase tracking-widest mb-4 flex items-center gap-2">
                <IconCalendar size={13} /> Staff Conclusions
              </h2>
              <div className="bg-af-surface border border-af-border rounded-2xl p-6 space-y-1">
                <p className="text-xs text-af-dim mb-4">Internal coaching notes — not visible to athletes.</p>
                <ConclusionsEditor sessionId={session.id} initial={session.staffConclusions} />
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
