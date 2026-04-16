"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconX, IconChevronRight, IconChevronLeft, IconPlus,
  IconCloudRain, IconSnowflake, IconWind, IconSun, IconCloud, IconFlame,
} from "@tabler/icons-react";
import { Spinner } from "@/components/ui/spinner";

// ─── Types ────────────────────────────────────────────────────────────────────

type Athlete = { id: number; name: string };

type AthleteRow = {
  athleteId: number;
  name: string;
  cardioLoad: string;
  muscleLoad: string;
  distance: string;
  hrAvg: string;
  hrMax: string;
  sprintCount: string;
};

interface CreateSessionModalProps {
  open: boolean;
  groupId: number;
  onClose: () => void;
  onCreated?: (sessionId: number) => void;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SESSION_TYPES = ["TRAINING", "MATCH", "TEST"] as const;
const WEATHER_OPTIONS = [
  { value: "CLEAR",        label: "Clear",        icon: <IconSun size={14} /> },
  { value: "CLOUDY",       label: "Cloudy",       icon: <IconCloud size={14} /> },
  { value: "RAIN",         label: "Rain",         icon: <IconCloudRain size={14} /> },
  { value: "SNOW",         label: "Snow",         icon: <IconSnowflake size={14} /> },
  { value: "WIND",         label: "Wind",         icon: <IconWind size={14} /> },
  { value: "EXTREME_HEAT", label: "Extreme Heat", icon: <IconFlame size={14} className="text-orange-400" /> },
  { value: "EXTREME_COLD", label: "Extreme Cold", icon: <IconSnowflake size={14} className="text-sky-400" /> },
];

const sessionTypeMeta: Record<string, { text: string; bg: string }> = {
  TRAINING: { text: "text-blue-400",   bg: "bg-blue-400/10" },
  MATCH:    { text: "text-violet-400", bg: "bg-violet-400/10" },
  TEST:     { text: "text-cyan-400",   bg: "bg-cyan-400/10" },
};

const inputCls =
  "w-full bg-af-base border border-af-border rounded-xl px-3 py-2.5 text-sm text-af-text placeholder:text-af-dim focus:outline-none focus:border-af-accent/50 focus:ring-1 focus:ring-af-accent/20 transition-colors";

const labelCls = "block text-[0.65rem] font-semibold text-af-dim uppercase tracking-widest mb-1.5";

// ─── Component ────────────────────────────────────────────────────────────────

export default function CreateSessionModal({
  open,
  groupId,
  onClose,
  onCreated,
}: CreateSessionModalProps) {
  const router = useRouter();

  // Phase 1 state
  const [phase, setPhase] = useState<1 | 2>(1);
  const [sessionType, setSessionType] = useState<string>("TRAINING");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [duration, setDuration] = useState("");
  const [temperature, setTemperature] = useState("");
  const [weather, setWeather] = useState("");
  const [notes, setNotes] = useState("");

  // Phase 2 state
  const [athletes, setAthletes] = useState<Athlete[]>([]);
  const [loadingAthletes, setLoadingAthletes] = useState(false);
  const [rows, setRows] = useState<AthleteRow[]>([]);

  // Submit state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load athletes when entering phase 2
  useEffect(() => {
    if (!open) return;
    setLoadingAthletes(true);
    fetch(`/api/coach/athletes?groupId=${groupId}`)
      .then((r) => r.json())
      .then((d) => {
        const list: Athlete[] = d.athletes ?? [];
        setAthletes(list);
        setRows(list.map((a) => ({
          athleteId: a.id,
          name: a.name,
          cardioLoad: "", muscleLoad: "", distance: "",
          hrAvg: "", hrMax: "", sprintCount: "",
        })));
      })
      .finally(() => setLoadingAthletes(false));
  }, [open, groupId]);

  function handleClose() {
    setPhase(1);
    setError(null);
    onClose();
  }

  function updateRow(idx: number, field: keyof Omit<AthleteRow, "athleteId" | "name">, value: string) {
    setRows((prev) => prev.map((r, i) => i === idx ? { ...r, [field]: value } : r));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    const numOrNull = (s: string) => { const n = parseFloat(s); return isNaN(n) ? null : n; };
    const intOrNull = (s: string) => { const n = parseInt(s, 10); return isNaN(n) ? null : n; };

    try {
      const res = await fetch("/api/coach/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupId,
          type: sessionType,
          date,
          duration: intOrNull(duration) ?? 0,
          temperature: numOrNull(temperature),
          weatherCondition: weather || null,
          notes: notes || null,
          athletes: rows.map((r) => ({
            athleteId:   r.athleteId,
            cardioLoad:  numOrNull(r.cardioLoad),
            muscleLoad:  numOrNull(r.muscleLoad),
            distance:    numOrNull(r.distance),
            hrAvg:       numOrNull(r.hrAvg),
            hrMax:       numOrNull(r.hrMax),
            sprintCount: intOrNull(r.sprintCount),
          })),
        }),
      });

      if (!res.ok) {
        const d = await res.json();
        setError(d.error ?? "Failed to save session.");
        return;
      }

      const { sessionId } = await res.json();
      handleClose();
      if (onCreated) onCreated(sessionId);
      else router.push(`/dashboard/sessions/${sessionId}`);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={handleClose} />

      {/* Modal */}
      <div className="relative w-full max-w-3xl max-h-[90vh] bg-af-surface border border-af-border rounded-2xl shadow-2xl flex flex-col overflow-hidden">

        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-af-border shrink-0">
          <div className="flex items-center gap-4">
            <h2 className="font-display font-bold text-xl tracking-tight text-af-text">New Session</h2>
            {/* Step indicator */}
            <div className="flex items-center gap-2">
              <div className={`flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-widest transition-colors ${phase === 1 ? "text-af-accent" : "text-af-dim"}`}>
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${phase === 1 ? "bg-af-accent text-af-base" : "bg-af-elevated text-af-dim border border-af-border"}`}>1</span>
                Info
              </div>
              <div className="w-6 h-px bg-af-border" />
              <div className={`flex items-center gap-1.5 text-[0.65rem] font-bold uppercase tracking-widest transition-colors ${phase === 2 ? "text-af-accent" : "text-af-dim"}`}>
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${phase === 2 ? "bg-af-accent text-af-base" : "bg-af-elevated text-af-dim border border-af-border"}`}>2</span>
                Metrics
              </div>
            </div>
          </div>
          <button onClick={handleClose} className="text-af-muted hover:text-af-text transition-colors p-1 rounded-lg hover:bg-af-elevated">
            <IconX size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">

          {/* ── Phase 1: Session info ── */}
          {phase === 1 && (
            <div className="space-y-5">
              {/* Session type */}
              <div>
                <label className={labelCls}>Session type</label>
                <div className="flex gap-2">
                  {SESSION_TYPES.map((t) => {
                    const meta = sessionTypeMeta[t];
                    const active = sessionType === t;
                    return (
                      <button
                        key={t}
                        onClick={() => setSessionType(t)}
                        className={`flex-1 font-display font-bold text-xs tracking-widest uppercase px-4 py-2.5 rounded-xl border transition-all ${
                          active
                            ? `${meta.text} ${meta.bg} border-current shadow-sm`
                            : "text-af-muted bg-af-elevated border-af-border hover:border-af-muted/40 hover:text-af-text"
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className={labelCls}>Date</label>
                  <input className={inputCls} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Duration (min)</label>
                  <input className={inputCls} type="number" min={0} value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="90" />
                </div>
                <div>
                  <label className={labelCls}>Weather</label>
                  <select className={inputCls} value={weather} onChange={(e) => setWeather(e.target.value)}>
                    <option value="">— optional —</option>
                    {WEATHER_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>{w.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Temperature (°C)</label>
                  <input className={inputCls} type="number" value={temperature} onChange={(e) => setTemperature(e.target.value)} placeholder="18" />
                </div>
              </div>

              <div>
                <label className={labelCls}>Notes</label>
                <textarea
                  className={`${inputCls} min-h-20 resize-y`}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional session notes or context…"
                />
              </div>
            </div>
          )}

          {/* ── Phase 2: Athlete metrics ── */}
          {phase === 2 && (
            loadingAthletes ? (
              <div className="flex items-center justify-center py-16">
                <Spinner size="lg" className="text-af-border" />
              </div>
            ) : athletes.length === 0 ? (
              <p className="text-af-dim text-sm text-center py-12">No athletes in this group.</p>
            ) : (
              <>
              <div className="overflow-x-auto rounded-xl border border-af-border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-af-border bg-af-elevated/60">
                      {["Athlete", "Cardio Load", "Muscle Load", "Distance (km)", "HR Avg", "HR Max", "Sprints"].map((h) => (
                        <th key={h} className="px-3 py-2.5 text-left text-[0.6rem] font-semibold text-af-dim uppercase tracking-widest whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-af-border/60">
                    {rows.map((row, idx) => (
                      <tr key={row.athleteId} className="hover:bg-af-elevated/40 transition-colors">
                        <td className="px-3 py-2.5 font-medium text-af-text whitespace-nowrap min-w-32">{row.name}</td>
                        {(["cardioLoad", "muscleLoad", "distance", "hrAvg", "hrMax", "sprintCount"] as const).map((field) => (
                          <td key={field} className="px-2 py-2">
                            <input
                              className="w-full min-w-16 bg-af-base border border-af-border rounded-lg px-2.5 py-1.5 text-sm text-af-text placeholder:text-af-dim/40 focus:outline-none focus:border-af-accent/50 focus:ring-1 focus:ring-af-accent/10 transition-colors tabular-nums"
                              type="number"
                              min={0}
                              step={field === "distance" ? "0.1" : "1"}
                              value={row[field]}
                              onChange={(e) => updateRow(idx, field, e.target.value)}
                              placeholder="—"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-af-dim mt-2">All metric fields are optional — leave blank if not available.</p>
              </>
            )
          )}

          {error && (
            <p className="text-rose-400 text-sm mt-4">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-af-border shrink-0">
          {phase === 2 ? (
            <button
              onClick={() => setPhase(1)}
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-af-muted hover:text-af-text border border-af-border hover:border-af-border-strong px-4 py-2 rounded-xl transition-colors"
            >
              <IconChevronLeft size={14} /> Back
            </button>
          ) : (
            <div />
          )}

          {phase === 1 ? (
            <button
              onClick={() => setPhase(2)}
              disabled={!date}
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-5 py-2.5 rounded-xl hover:bg-af-accent/90 transition-colors disabled:opacity-50"
            >
              Next <IconChevronRight size={14} />
            </button>
          ) : (
            <button
              onClick={handleSave}
              disabled={saving || athletes.length === 0}
              className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest bg-af-accent text-af-base px-5 py-2.5 rounded-xl hover:bg-af-accent/90 transition-colors disabled:opacity-50"
            >
              {saving ? <Spinner size="sm" className="text-af-base" /> : <IconPlus size={14} />}
              {saving ? "Saving…" : "Save session"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
