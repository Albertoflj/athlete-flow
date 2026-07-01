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

// Persisted in-progress training, survives refresh / remount / accidental close.
type Checkpoint = {
  version: number;
  athleteId: number;
  startTime: number;
  sessionId: string | null;   // idempotency key reused across refresh / resume / beacon
  allHr: number[];
  allTemp: number[];
  allSpeed: number[];
  updatedAt: number;
};

const WINDOW_MS = 30_000;            // rolling window for live charts
const OFFLINE_GRACE_MS = 10_000;     // auto-stop recording if device silent this long
const OFFLINE_WARN_MS = 3_000;       // banner turns amber when this many ms silent
const BODY_TEMP_OFFSET = 2;          // MLX reads skin; body-core estimate

const CHECKPOINT_VERSION = 1;
const CHECKPOINT_THROTTLE_MS = 2_000;                  // write at most this often while training
const CHECKPOINT_MAX_AGE_MS = 6 * 60 * 60 * 1000;      // discard checkpoints older than 6h

const checkpointKey = (athleteId: number) => `live-session-${athleteId}`;

function loadCheckpoint(athleteId: number): Checkpoint | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(checkpointKey(athleteId));
    if (!raw) return null;
    const cp = JSON.parse(raw) as Checkpoint;
    if (cp.version !== CHECKPOINT_VERSION || cp.athleteId !== athleteId) return null;
    return cp;
  } catch {
    return null;
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Idempotency key for a save. The same key may be POSTed several times (retry,
// beacon + resume) — the server upserts on it, so duplicates collapse to one row.
function newSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sess-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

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

export default function LiveTrainingPanel({
  athleteId,
  spectator = false,
}: {
  athleteId: number;
  spectator?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>("connecting");

  // Live training data
  const [hrReadings, setHrReadings] = useState<Reading[]>([]);
  const [tempReadings, setTempReadings] = useState<Reading[]>([]);
  const [steps, setSteps] = useState(0);
  const [dist, setDist] = useState(0);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [startTime, setStartTime] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [savedStats, setSavedStats] = useState<SavedStats | null>(null);
  const [resumed, setResumed] = useState(false);   // session rehydrated from a checkpoint
  const [saveError, setSaveError] = useState(false); // last save attempt failed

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
  const sessionIdRef = useRef<string | null>(null);   // idempotency key for the current session
  const lastCheckpointAtRef = useRef(0);
  const pendingSaveRef = useRef<{ startTime: number; endTime: number; stats: SavedStats } | null>(null);

  useEffect(() => { phaseRef.current = phase; }, [phase]);
  useEffect(() => { startTimeRef.current = startTime; }, [startTime]);

  // ── localStorage checkpoint — persist in-progress training ───────────────

  const saveCheckpoint = useCallback(() => {
    if (typeof window === "undefined") return;
    if (phaseRef.current !== "training") return;
    try {
      const cp: Checkpoint = {
        version: CHECKPOINT_VERSION,
        athleteId,
        startTime: startTimeRef.current,
        sessionId: sessionIdRef.current,
        allHr: allHrRef.current.map((r) => r.value),
        allTemp: allTempRef.current.map((r) => r.value),
        allSpeed: allSpeedRef.current.slice(),
        updatedAt: Date.now(),
      };
      window.localStorage.setItem(checkpointKey(athleteId), JSON.stringify(cp));
      lastCheckpointAtRef.current = Date.now();
    } catch {
      // storage full / unavailable — best effort, ignore
    }
  }, [athleteId]);

  // Throttled variant for the hot ingest path.
  const maybeCheckpoint = useCallback(() => {
    if (Date.now() - lastCheckpointAtRef.current >= CHECKPOINT_THROTTLE_MS) {
      saveCheckpoint();
    }
  }, [saveCheckpoint]);

  const clearCheckpoint = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(checkpointKey(athleteId));
    } catch {
      // ignore
    }
    lastCheckpointAtRef.current = 0;
  }, [athleteId]);

  // ── Training-presence broadcast (athlete recorder only) ──────────────────
  // Lets a coach spectating this athlete's detail page see a live "training"
  // badge. Fire-and-forget; never blocks or breaks the save path.
  const broadcastPresence = useCallback(
    (status: "training" | "idle") => {
      if (spectator || typeof window === "undefined") return;
      const body =
        status === "training"
          ? { athleteId, status, sessionId: sessionIdRef.current }
          : { athleteId, status };
      fetch("/api/esp32/presence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).catch(() => {});
    },
    [athleteId, spectator],
  );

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
      if (typeof data.speed === "number") {
        setCurrentSpeed(data.speed);
        if (data.speed > 0 && phaseRef.current === "training") {
          allSpeedRef.current.push(data.speed);
        }
      }

      // Persist progress (throttled) so a refresh / close can resume.
      if (phaseRef.current === "training") maybeCheckpoint();
    },
    [pushReading, maybeCheckpoint],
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

  // ── Presence heartbeat — keep the coach's "training" badge alive ─────────
  useEffect(() => {
    if (spectator || phase !== "training") return;
    const id = setInterval(() => {
      if (phaseRef.current === "training") broadcastPresence("training");
    }, 5_000);
    return () => clearInterval(id);
  }, [spectator, phase, broadcastPresence]);

  // ── Stop & save ──────────────────────────────────────────────────────────

  // Attempt (or re-attempt) the POST for the currently pending session.
  // On failure it surfaces an error + keeps the checkpoint so the user can retry.
  const attemptSave = useCallback(async () => {
    const pending = pendingSaveRef.current;
    if (!pending) return;

    setSaveError(false);
    setPhase("saving");
    phaseRef.current = "saving";

    try {
      const res = await fetch("/api/athlete/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          athleteId,
          hrReadings: allHrRef.current,
          tempReadings: allTempRef.current,
          startTime: pending.startTime,
          endTime: pending.endTime,
          clientSessionId: sessionIdRef.current,
        }),
      });
      if (!res.ok) throw new Error(`Save failed: ${res.status}`);
    } catch {
      // Don't fake success — keep the checkpoint and let the user retry.
      setSaveError(true);
      return;
    }

    clearCheckpoint();
    pendingSaveRef.current = null;
    setSavedStats(pending.stats);
    setSaveError(false);
    setPhase("done");
  }, [athleteId, clearCheckpoint]);

  const stopTraining = useCallback(async () => {
    if (phaseRef.current !== "training") return;
    if (elapsedRef.current) {
      clearInterval(elapsedRef.current);
      elapsedRef.current = null;
    }

    const endTime = Date.now();
    phaseRef.current = "saving";
    setPhase("saving");

    // Training ended (manual or watchdog auto-stop) — clear the coach's badge.
    broadcastPresence("idle");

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

    pendingSaveRef.current = { startTime: startTimeRef.current, endTime, stats };
    await attemptSave();
  }, [attemptSave, broadcastPresence]);

  const dismissDone = useCallback(() => {
    broadcastPresence("idle");
    setSavedStats(null);
    setResumed(false);
    setSaveError(false);
    pendingSaveRef.current = null;
    sessionIdRef.current = null;
    clearCheckpoint();
    const live = lastSeenRef.current != null && Date.now() - lastSeenRef.current < OFFLINE_WARN_MS;
    setPhase(live ? "online" : "connecting");
  }, [clearCheckpoint, broadcastPresence]);

  // Bridge for the offline watchdog (defined before stopTraining exists)
  const autoStopTrainingRef = useRef<() => void>(() => {});
  useEffect(() => { autoStopTrainingRef.current = stopTraining; }, [stopTraining]);

  // ── Start training ───────────────────────────────────────────────────────

  const startTraining = useCallback(() => {
    if (!deviceOnline) return;

    const now = Date.now();
    setStartTime(now);
    startTimeRef.current = now;
    sessionIdRef.current = newSessionId();
    setHrReadings([]);
    setTempReadings([]);
    setSteps(0);
    setDist(0);
    setElapsed(0);
    allHrRef.current = [];
    allTempRef.current = [];
    allSpeedRef.current = [];
    setResumed(false);
    setSaveError(false);
    pendingSaveRef.current = null;
    phaseRef.current = "training";
    setPhase("training");

    // Immediate checkpoint on entering the training phase.
    lastCheckpointAtRef.current = 0;
    saveCheckpoint();

    // Tell the coach's spectator view this athlete just started training.
    broadcastPresence("training");

    elapsedRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - now) / 1000));
    }, 1000);
  }, [deviceOnline, saveCheckpoint, broadcastPresence]);

  // ── Resume an in-progress session from a checkpoint (mount) ───────────────

  useEffect(() => {
    if (spectator) return;
    const cp = loadCheckpoint(athleteId);
    if (!cp) return;

    const stale = Date.now() - cp.updatedAt > CHECKPOINT_MAX_AGE_MS;
    const hasData = cp.allHr.length > 0 || cp.allTemp.length > 0 || cp.allSpeed.length > 0;
    if (stale || !cp.startTime || !hasData) {
      clearCheckpoint();
      return;
    }

    // Rehydrate the full-session accumulators. The reading times are synthetic
    // (the save endpoint only consumes values + start/end), kept monotonic.
    allHrRef.current = cp.allHr.map((value, i) => ({ time: cp.startTime + i, value }));
    allTempRef.current = cp.allTemp.map((value, i) => ({ time: cp.startTime + i, value }));
    allSpeedRef.current = cp.allSpeed.slice();
    startTimeRef.current = cp.startTime;
    // Reuse the same idempotency key so a resumed save converges on the same row.
    // Legacy checkpoints (pre-key) get a fresh one.
    sessionIdRef.current = cp.sessionId ?? newSessionId();
    phaseRef.current = "training";
    lastCheckpointAtRef.current = Date.now();

    setStartTime(cp.startTime);
    setElapsed(Math.floor((Date.now() - cp.startTime) / 1000));
    setResumed(true);
    setPhase("training");

    // Resumed session re-enters training — re-announce presence to the coach.
    broadcastPresence("training");

    if (elapsedRef.current) clearInterval(elapsedRef.current);
    elapsedRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - cp.startTime) / 1000));
    }, 1000);

    return () => {
      if (elapsedRef.current) {
        clearInterval(elapsedRef.current);
        elapsedRef.current = null;
      }
    };
  }, [athleteId, clearCheckpoint, spectator, broadcastPresence]);

  // ── Save-on-close safety net ──────────────────────────────────────────────
  // Tab-switch / hidden → checkpoint only (the user may return & resume).
  // Real unload → beacon-save the session + clear the checkpoint (no resume).
  useEffect(() => {
    if (spectator || typeof window === "undefined") return;

    const onVisibility = () => {
      if (document.visibilityState === "hidden" && phaseRef.current === "training") {
        saveCheckpoint();
      }
    };

    const onPageHide = (e: PageTransitionEvent) => {
      if (phaseRef.current !== "training") return;
      saveCheckpoint();
      // bfcache restore (persisted) — keep the checkpoint, don't persist server-side.
      if (e.persisted) return;

      // Real unload while training — clear the coach's live badge.
      try {
        navigator.sendBeacon(
          "/api/esp32/presence",
          new Blob([JSON.stringify({ athleteId, status: "idle" })], { type: "application/json" }),
        );
      } catch {
        // best effort
      }

      const hr = allHrRef.current;
      const temp = allTempRef.current;
      if (hr.length === 0 && temp.length === 0) return;

      const payload = {
        athleteId,
        hrReadings: hr,
        tempReadings: temp,
        startTime: startTimeRef.current,
        endTime: Date.now(),
        clientSessionId: sessionIdRef.current,
      };
      try {
        // sendBeacon === true only means "queued", not "persisted" — so we KEEP the
        // checkpoint. The save is idempotent on clientSessionId, so a later resume
        // (or re-fired beacon) re-sends the same key and the server upserts: no
        // duplicate row, no lost data either way.
        navigator.sendBeacon(
          "/api/athlete/sessions",
          new Blob([JSON.stringify(payload)], { type: "application/json" }),
        );
      } catch {
        // keep the checkpoint so a reopen can still resume
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [athleteId, saveCheckpoint, clearCheckpoint, spectator]);

  // Cleanup on unmount — flush a checkpoint if still training (covers SPA nav).
  useEffect(() => {
    if (spectator) return;
    return () => {
      if (elapsedRef.current) clearInterval(elapsedRef.current);
      if (phaseRef.current === "training") saveCheckpoint();
    };
  }, [saveCheckpoint, spectator]);

  // ── Derived values ───────────────────────────────────────────────────────

  const elapsedFmt = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;
  const silentFor = lastSeen == null ? null : nowTick - lastSeen;

  // ── Render ───────────────────────────────────────────────────────────────

  // Coach spectator — read-only live view. No controls, no presence, no save.
  if (spectator) {
    const currentHr = hrReadings.at(-1)?.value ?? null;
    const currentTemp = tempReadings.at(-1)?.value ?? null;
    const spectatorStart = hrReadings[0]?.time ?? tempReadings[0]?.time ?? nowTick;

    return (
      <div className="space-y-3">
        <div className="bg-af-surface border border-af-border rounded-xl px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2">
            {deviceOnline ? (
              <>
                <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-sm font-semibold text-green-400">● LIVE</span>
              </>
            ) : (
              <>
                <span className="w-2 h-2 rounded-full bg-af-border" />
                <span className="text-sm text-af-dim">Fără date live</span>
              </>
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
            {currentSpeed > 0 && (
              <span className="text-sky-200 font-semibold">{currentSpeed.toFixed(1)} m/s</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <LiveChart
            readings={hrReadings}
            startTime={spectatorStart}
            color="#f87171"
            unit=" bpm"
            label="Heart Rate (bpm) — last 30 s"
          />
          <LiveChart
            readings={tempReadings}
            startTime={spectatorStart}
            color="#fbbf24"
            unit="°C"
            label="Body Temperature (°C) — last 30 s"
          />
        </div>
      </div>
    );
  }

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
        {resumed && (
          <div className="bg-af-surface border border-amber-400/20 rounded-xl px-4 py-2 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <p className="text-xs text-af-dim">Sesiune reluată — se continuă înregistrarea</p>
          </div>
        )}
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
    if (saveError) {
      return (
        <div className="bg-af-surface border border-red-500/20 rounded-xl px-6 py-5 space-y-3">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-red-400" />
            <p className="text-sm font-semibold text-red-400">Salvarea a eșuat</p>
          </div>
          <p className="text-xs text-af-dim">
            Datele sesiunii sunt păstrate local și nu s-au pierdut. Reîncearcă salvarea.
          </p>
          <button
            onClick={attemptSave}
            className="px-4 py-2 rounded-lg bg-af-accent text-af-base text-xs font-semibold hover:brightness-110 transition-all"
          >
            Reîncearcă salvarea
          </button>
        </div>
      );
    }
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
