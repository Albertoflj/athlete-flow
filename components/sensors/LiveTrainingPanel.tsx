"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────

type Phase = "connecting" | "online" | "training" | "saving" | "done";

type Reading = { time: number; value: number };

type SavedStats = {
  hrAvg: number | null;
  hrMax: number | null;
  avgBodyTemp: number | null;
  durationMin: number;
};

type Ingest = {
  athleteId: number;
  hr?: number;
  temp?: number;
  steps?: number;
  dist?: number;
  speed?: number;
  receivedAt: number;
};

const WINDOW_MS = 30_000;            // rolling window for live charts
const OFFLINE_GRACE_MS = 10_000;     // auto-stop recording if device silent this long
const OFFLINE_WARN_MS = 3_000;       // banner turns amber when this many ms silent
const BODY_TEMP_OFFSET = 2;          // MLX reads skin; body-core estimate

// ─── Helpers ──────────────────────────────────────────────────────────────────

function mean(readings: Reading[]): number | null {
  if (readings.length === 0) return null;
  return readings.reduce((s, r) => s + r.value, 0) / readings.length;
}

function fmt(v: number | null, unit = "", dec = 0): string {
  if (v == null) return "—";
  return `${v.toFixed(dec)}${unit}`;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function LiveChart({
  readings,
  startTime,
  color,
  unit,
  label,
}: {
  readings: Reading[];
  startTime: number;
  color: string;
  unit: string;
  label: string;
}) {
  const data = readings.map((r) => ({ t: r.time, v: r.value }));

  const adaptiveDomain: [number | string, number | string] = (() => {
    if (data.length === 0) return ["auto", "auto"];
    const vals = data.map((d) => d.v);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const pad = Math.max((hi - lo) * 0.15, 0.3);
    return [
      parseFloat((lo - pad).toFixed(1)),
      parseFloat((hi + pad).toFixed(1)),
    ];
  })();

  return (
    <div className="bg-af-surface border border-af-border rounded-xl px-4 pt-4 pb-2">
      <p className="text-xs text-af-dim font-medium mb-3">{label}</p>
      {data.length === 0 ? (
        <div className="h-28 flex items-center justify-center text-af-dim text-xs">
          Waiting for data…
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={112}>
          <LineChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 0 }}>
            <XAxis
              dataKey="t"
              type="number"
              domain={["dataMin", "dataMax"]}
              tickCount={5}
              tickFormatter={(t) => `${Math.round((t - startTime) / 1000)}s`}
              tick={{ fontSize: 10, fill: "var(--color-af-dim)" }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              domain={adaptiveDomain}
              tick={{ fontSize: 10, fill: "var(--color-af-dim)" }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${v}${unit}`}
              width={40}
            />
            <Tooltip
              contentStyle={{
                background: "var(--color-af-elevated)",
                border: "1px solid var(--color-af-border)",
                borderRadius: 8,
                fontSize: 12,
                color: "var(--color-af-text)",
              }}
              formatter={(v: number) => [`${v.toFixed(1)}${unit}`, label]}
              labelFormatter={(l) => `T+${l}`}
            />
            <Line
              type="monotone"
              dataKey="v"
              stroke={color}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function LiveTrainingPanel({ athleteId }: { athleteId: number }) {
  const [phase, setPhase] = useState<Phase>("connecting");

  // Live training data
  const [hrReadings, setHrReadings] = useState<Reading[]>([]);
  const [tempReadings, setTempReadings] = useState<Reading[]>([]);
  const [steps, setSteps] = useState(0);
  const [dist, setDist] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [savedStats, setSavedStats] = useState<SavedStats | null>(null);

  // Device connection state
  const [lastSeen, setLastSeen] = useState<number | null>(null);
  const [deviceOnline, setDeviceOnline] = useState(false);
  const [nowTick, setNowTick] = useState(Date.now());

  const esRef = useRef<EventSource | null>(null);
  const phaseRef = useRef<Phase>("connecting");
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const allHrRef = useRef<Reading[]>([]);
  const allTempRef = useRef<Reading[]>([]);
  const allSpeedRef = useRef<number[]>([]);
  const lastSeenRef = useRef<number | null>(null);
  const startTimeRef = useRef(0);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { startTimeRef.current = startTime; }, [startTime]);

  // ── Append a reading to the rolling window + full-session accumulator ────

  const pushReading = useCallback(
    (
      setter: React.Dispatch<React.SetStateAction<Reading[]>>,
      allRef: React.MutableRefObject<Reading[]>,
      value: number,
      time: number,
    ) => {
      const reading = { time, value };
      if (phaseRef.current === "training") allRef.current.push(reading);
      setter((prev) =>
        [...prev, reading].filter((r) => r.time >= time - WINDOW_MS),
      );
    },
    [],
  );

  // ── Handle one ingest payload ────────────────────────────────────────────

  const handleIngest = useCallback(
    (data: Ingest) => {
      const now = Date.now();
      lastSeenRef.current = now;
      setLastSeen(now);
      setDeviceOnline(true);

      if (typeof data.hr === "number") {
        pushReading(setHrReadings, allHrRef, data.hr, now);
      }
      if (typeof data.temp === "number") {
        pushReading(setTempReadings, allTempRef, data.temp + BODY_TEMP_OFFSET, now);
      }
      if (typeof data.steps === "number") setSteps(data.steps);
      if (typeof data.dist === "number") setDist(data.dist);
      if (typeof data.speed === "number" && data.speed > 0 && phaseRef.current === "training") {
        allSpeedRef.current.push(data.speed);
      }
    },
    [pushReading],
  );

  // ── SSE lifecycle — open once on mount, stay open forever ───────────────

  useEffect(() => {
    const es = new EventSource(`/api/esp32/live?athleteId=${athleteId}`);
    esRef.current = es;

    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as Ingest;
        handleIngest(data);
      } catch {
        // ignore malformed
      }
    };
    es.onerror = () => {
      // Let the offline watchdog handle state; EventSource auto-reconnects.
    };

    return () => {
      es.close();
      esRef.current = null;
    };
  }, [athleteId, handleIngest]);

  // ── Offline watchdog ─────────────────────────────────────────────────────

  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      setNowTick(now);

      const last = lastSeenRef.current;
      const online = last != null && now - last < OFFLINE_WARN_MS;
      setDeviceOnline(online);

      // Phase transitions driven by device presence
      if (phaseRef.current === "connecting" && last != null) {
        setPhase("online");
      }
      if (phaseRef.current === "training" && last != null && now - last > OFFLINE_GRACE_MS) {
        // Auto-stop: device silent for too long. Inline because we can't call the
        // `stopTraining` callback before it's defined below.
        autoStopTrainingRef.current?.();
      }
    }, 1_000);

    return () => clearInterval(id);
  }, []);

  // ── Stop & save ──────────────────────────────────────────────────────────

  const stopTraining = useCallback(async () => {
    if (phaseRef.current !== "training") return;
    if (elapsedRef.current) {
      clearInterval(elapsedRef.current);
      elapsedRef.current = null;
    }

    const endTime = Date.now();
    setPhase("saving");

    const hr = allHrRef.current;
    const temp = allTempRef.current;

    const durationMin = Math.max(1, Math.round((endTime - startTimeRef.current) / 60_000));
    const hrVals = hr.map((r) => r.value);
    const stats: SavedStats = {
      hrAvg: hrVals.length ? hrVals.reduce((a, b) => a + b, 0) / hrVals.length : null,
      hrMax: hrVals.length ? Math.max(...hrVals) : null,
      avgBodyTemp: mean(temp),
      durationMin,
    };

    try {
      await fetch("/api/athlete/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athleteId,
          hrReadings: hr,
          tempReadings: temp,
          startTime: startTimeRef.current,
          endTime,
        }),
      });
    } catch {
      // Save failed silently — still show stats
    }

    setSavedStats(stats);
    setPhase("done");
  }, [athleteId]);

  const dismissDone = useCallback(() => {
    setSavedStats(null);
    const live = lastSeenRef.current != null && Date.now() - lastSeenRef.current < OFFLINE_WARN_MS;
    setPhase(live ? "online" : "connecting");
  }, []);

  // Bridge for the offline watchdog (defined before stopTraining exists)
  const autoStopTrainingRef = useRef<() => void>(() => {});
  useEffect(() => { autoStopTrainingRef.current = stopTraining; }, [stopTraining]);

  // ── Start training ───────────────────────────────────────────────────────

  const startTraining = useCallback(() => {
    if (!deviceOnline) return;

    const now = Date.now();
    setStartTime(now);
    setHrReadings([]);
    setTempReadings([]);
    setSteps(0);
    setDist(0);
    setElapsed(0);
    allHrRef.current = [];
    allTempRef.current = [];
    allSpeedRef.current = [];
    setPhase("training");

    elapsedRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - now) / 1000));
    }, 1000);
  }, [deviceOnline]);

  // Cleanup on unmount
  useEffect(() => () => {
    if (elapsedRef.current) clearInterval(elapsedRef.current);
  }, []);

  // ── Derived values ───────────────────────────────────────────────────────

  const elapsedFmt = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const silentFor = lastSeen == null ? null : nowTick - lastSeen;

  // ── Render ───────────────────────────────────────────────────────────────

  if (phase === "connecting") {
    return (
      <div className="bg-af-surface border border-af-border rounded-xl px-6 py-5 flex items-center gap-3">
        <div className="w-5 h-5 border-2 border-af-border border-t-af-muted rounded-full animate-spin" />
        <div className="space-y-0.5">
          <p className="text-sm text-af-text">Waiting for wristband…</p>
          <p className="text-xs text-af-dim">
            Make sure the device is powered on and connected to Wi-Fi.
          </p>
        </div>
      </div>
    );
  }

  if (phase === "online") {
    const warn = silentFor != null && silentFor > OFFLINE_WARN_MS;
    return (
      <div className="bg-af-surface border border-af-border rounded-xl px-6 py-5 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${warn ? "bg-amber-400" : "bg-green-400 animate-pulse"}`} />
            <p className="text-sm text-af-text">
              {warn ? "Wristband signal lost" : "Wristband connected"}
            </p>
          </div>
          <p className="text-xs text-af-dim">
            {warn
              ? `No readings for ${Math.floor((silentFor ?? 0) / 1000)}s — check the device.`
              : "Ready to record."}
          </p>
        </div>
        <button
          onClick={startTraining}
          disabled={!deviceOnline}
          className="px-5 py-2.5 rounded-lg bg-af-accent text-af-base text-sm font-semibold hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
        >
          Start Training
        </button>
      </div>
    );
  }

  if (phase === "training") {
    const currentHr = hrReadings.at(-1)?.value ?? null;
    const currentTemp = tempReadings.at(-1)?.value ?? null;

    const hrVals = hrReadings.map((r) => r.value);
    const sessionHrAvg = hrVals.length ? hrVals.reduce((a, b) => a + b, 0) / hrVals.length : null;
    const sessionHrMax = hrVals.length ? Math.max(...hrVals) : null;
    const sessionTempAvg = mean(tempReadings);
    const sessionTempMin = tempReadings.length ? Math.min(...tempReadings.map((r) => r.value)) : null;
    const sessionTempMax = tempReadings.length ? Math.max(...tempReadings.map((r) => r.value)) : null;
    const speedVals = allSpeedRef.current;
    const avgSpeed = speedVals.length ? speedVals.reduce((a, b) => a + b, 0) / speedVals.length : null;

    const warn = silentFor != null && silentFor > OFFLINE_WARN_MS;

    return (
      <div className="space-y-3">
        <div className="bg-af-surface border border-af-border rounded-xl px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <span className={`w-2 h-2 rounded-full ${warn ? "bg-amber-400" : "bg-green-400 animate-pulse"}`} />
            <span className="text-sm font-semibold text-af-text">Live · {elapsedFmt}</span>
            {warn && (
              <span className="text-xs text-amber-400">
                Signal lost — auto-stop in {Math.max(0, Math.ceil((OFFLINE_GRACE_MS - (silentFor ?? 0)) / 1000))}s
              </span>
            )}
          </div>
          <div className="flex items-center gap-6 text-sm">
            {currentHr != null && (
              <span className="text-red-400 font-semibold">{currentHr.toFixed(0)} bpm</span>
            )}
            {currentTemp != null && (
              <span className="text-amber-400 font-semibold">{currentTemp.toFixed(1)} °C</span>
            )}
            {steps > 0 && (
              <span className="text-sky-400 font-semibold">{steps} steps</span>
            )}
            {dist > 0 && (
              <span className="text-sky-300 font-semibold">{(dist / 1000).toFixed(2)} km</span>
            )}
            <button
              onClick={stopTraining}
              className="px-4 py-2 rounded-lg bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-semibold hover:bg-red-500/30 transition-colors"
            >
              Stop & Save
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <LiveChart
            readings={hrReadings}
            startTime={startTime}
            color="#f87171"
            unit=" bpm"
            label="Heart Rate (bpm) — last 30 s"
          />
          <LiveChart
            readings={tempReadings}
            startTime={startTime}
            color="#fbbf24"
            unit="°C"
            label="Body Temperature (°C) — last 30 s"
          />
        </div>

        <div className="bg-af-surface border border-af-border rounded-xl px-5 py-3">
          <p className="text-xs text-af-dim uppercase tracking-wider mb-2">Session stats</p>
          <div className="grid grid-cols-2 sm:grid-cols-8 gap-x-6 gap-y-2 text-xs">
            {[
              { label: "HR avg",    value: fmt(sessionHrAvg,   " bpm", 0), color: "text-red-400" },
              { label: "HR max",    value: fmt(sessionHrMax,   " bpm", 0), color: "text-red-300" },
              { label: "Temp avg",  value: fmt(sessionTempAvg, " °C",  1), color: "text-amber-400" },
              { label: "Temp min",  value: fmt(sessionTempMin, " °C",  1), color: "text-amber-300" },
              { label: "Temp max",  value: fmt(sessionTempMax, " °C",  1), color: "text-amber-500" },
              { label: "Steps",     value: steps > 0 ? String(steps) : "—", color: "text-sky-400" },
              { label: "Distance",  value: dist  > 0 ? `${(dist / 1000).toFixed(2)} km` : "—", color: "text-sky-300" },
              { label: "Avg speed", value: fmt(avgSpeed, " m/s", 1), color: "text-sky-200" },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-af-dim">{s.label}</p>
                <p className={`font-semibold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (phase === "saving") {
    return (
      <div className="bg-af-surface border border-af-border rounded-xl px-6 py-8 flex items-center justify-center gap-3">
        <div className="w-5 h-5 border-2 border-af-border border-t-af-muted rounded-full animate-spin" />
        <span className="text-sm text-af-muted">Saving session…</span>
      </div>
    );
  }

  if (phase === "done" && savedStats) {
    return (
      <div className="bg-af-surface border border-green-500/20 rounded-xl px-6 py-5 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            <p className="text-sm font-semibold text-green-400">Session saved</p>
          </div>
          <button
            onClick={dismissDone}
            className="px-4 py-2 rounded-lg bg-af-accent text-af-base text-xs font-semibold hover:brightness-110 transition-all"
          >
            Record another
          </button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Duration",    value: `${savedStats.durationMin} min` },
            { label: "HR Avg",      value: fmt(savedStats.hrAvg, " bpm", 0) },
            { label: "HR Max",      value: fmt(savedStats.hrMax, " bpm", 0) },
            { label: "Avg Temp",    value: fmt(savedStats.avgBodyTemp, " °C", 1) },
          ].map((s) => (
            <div key={s.label} className="bg-af-elevated rounded-lg px-4 py-3">
              <p className="text-xs text-af-dim mb-1">{s.label}</p>
              <p className="text-sm font-semibold text-af-text">{s.value}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
