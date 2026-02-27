"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";

// ─── Types ────────────────────────────────────────────────────────────────────

type Phase = "loading" | "setup" | "idle" | "training" | "saving" | "done";

type Reading = { time: number; value: number };

type Devices = { esp32Port: string | null; polarDeviceId: string | null };

type SavedStats = {
  hrAvg: number | null;
  hrMax: number | null;
  avgBodyTemp: number | null;
  durationMin: number;
};

const WINDOW_MS = 30_000; // 30-second rolling window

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
  domain,
  unit,
  label,
}: {
  readings: Reading[];
  startTime: number;
  color: string;
  domain?: [number, number]; // optional — auto-adapts when omitted
  unit: string;
  label: string;
}) {
  const data = readings.map((r) => ({ t: r.time, v: r.value }));

  // Compute adaptive domain with 0.5-unit padding when not fixed
  const adaptiveDomain: [number | string, number | string] = (() => {
    if (domain) return domain;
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
    <div className="bg-neutral-900 border border-neutral-800 rounded-xl px-4 pt-4 pb-2">
      <p className="text-xs text-neutral-400 font-medium mb-3">{label}</p>
      {data.length === 0 ? (
        <div className="h-28 flex items-center justify-center text-neutral-600 text-xs">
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
              tick={{ fontSize: 10, fill: "#525252" }}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              domain={adaptiveDomain}
              tick={{ fontSize: 10, fill: "#525252" }}
              tickLine={false}
              axisLine={false}
              tickFormatter={(v) => `${v}${unit}`}
              width={40}
            />
            <Tooltip
              contentStyle={{
                background: "#171717",
                border: "1px solid #262626",
                borderRadius: 8,
                fontSize: 12,
                color: "#e5e5e5",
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
  const [phase, setPhase] = useState<Phase>("loading");

  // Device config
  const [devices, setDevices] = useState<Devices>({ esp32Port: null, polarDeviceId: null });
  const [availablePorts, setAvailablePorts] = useState<{ port: string; description: string }[]>([]);
  const [polarDevices, setPolarDevices] = useState<{ address: string; name: string }[]>([]);
  const [setupPort, setSetupPort] = useState("");
  const [setupPolar, setSetupPolar] = useState("");
  const [setupSaving, setSetupSaving] = useState(false);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [loadingPorts, setLoadingPorts] = useState(false);
  const [loadingPolar, setLoadingPolar] = useState(false);

  // Live training data
  const [hrReadings, setHrReadings] = useState<Reading[]>([]);
  const [tempReadings, setTempReadings] = useState<Reading[]>([]);
  const [steps, setSteps] = useState(0);
  const [dist, setDist] = useState(0);       // metres
  const [startTime, setStartTime] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [savedStats, setSavedStats] = useState<SavedStats | null>(null);
  const [polarStatus, setPolarStatus] = useState<"connecting" | "live" | "error">("connecting");
  const [polarError, setPolarError] = useState<string | null>(null);

  const hrSourceRef = useRef<EventSource | null>(null);
  const tempSourceRef = useRef<EventSource | null>(null);
  const elapsedRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Full-session accumulators (not subject to rolling window) — used when saving
  const allHrRef = useRef<Reading[]>([]);
  const allTempRef = useRef<Reading[]>([]);
  // Speed readings (non-zero only) for avg speed computation
  const allSpeedRef = useRef<number[]>([]);

  // ── Load stored devices on mount ─────────────────────────────────────────

  useEffect(() => {
    fetch(`/api/athlete/devices?athleteId=${athleteId}`)
      .then((r) => r.json())
      .then((d: Devices) => {
        if (d.esp32Port && d.polarDeviceId) {
          setDevices(d);
          setPhase("idle");
        } else {
          setDevices(d);
          setSetupPort(d.esp32Port ?? "");
          setSetupPolar(d.polarDeviceId ?? "");
          setPhase("setup");
        }
      })
      .catch(() => setPhase("setup"));
  }, []);

  // ── Helpers ──────────────────────────────────────────────────────────────

  const addReading = useCallback(
    (
      setter: React.Dispatch<React.SetStateAction<Reading[]>>,
      allRef: React.MutableRefObject<Reading[]>,
      value: number,
    ) => {
      const now = Date.now();
      const reading = { time: now, value };
      allRef.current.push(reading);
      setter((prev) =>
        [...prev, reading].filter((r) => r.time >= now - WINDOW_MS),
      );
    },
    [],
  );

  const stopStreams = useCallback(() => {
    hrSourceRef.current?.close();
    hrSourceRef.current = null;
    tempSourceRef.current?.close();
    tempSourceRef.current = null;
    if (elapsedRef.current) {
      clearInterval(elapsedRef.current);
      elapsedRef.current = null;
    }
  }, []);

  // ── Setup flow ───────────────────────────────────────────────────────────

  const scanPorts = useCallback(async () => {
    setLoadingPorts(true);
    setSetupError(null);
    try {
      const res = await fetch("/api/esp32/ports");
      const data = await res.json();
      setAvailablePorts(data.ports ?? []);
      if (data.ports?.length > 0 && !setupPort) setSetupPort(data.ports[0].port);
      if (data.error) setSetupError(data.error);
    } catch {
      setSetupError("Cannot reach Python service. Is it running?");
    } finally {
      setLoadingPorts(false);
    }
  }, [setupPort]);

  const scanPolar = useCallback(async () => {
    setLoadingPolar(true);
    setSetupError(null);
    try {
      const res = await fetch("/api/polar/scan?timeout=8");
      const data = await res.json();
      setPolarDevices(data.devices ?? []);
      if (data.devices?.length > 0 && !setupPolar) setSetupPolar(data.devices[0].address);
      if (data.error) setSetupError(data.error);
    } catch {
      setSetupError("Polar scan failed.");
    } finally {
      setLoadingPolar(false);
    }
  }, [setupPolar]);

  const saveDevices = useCallback(async () => {
    if (!setupPort || !setupPolar) {
      setSetupError("Please select both an ESP32 port and a Polar device.");
      return;
    }
    setSetupSaving(true);
    setSetupError(null);
    try {
      const res = await fetch(`/api/athlete/devices?athleteId=${athleteId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ esp32Port: setupPort, polarDeviceId: setupPolar }),
      });
      if (!res.ok) throw new Error("Save failed");
      setDevices({ esp32Port: setupPort, polarDeviceId: setupPolar });
      setPhase("idle");
    } catch {
      setSetupError("Failed to save device config.");
    } finally {
      setSetupSaving(false);
    }
  }, [setupPort, setupPolar]);

  // ── Training flow ─────────────────────────────────────────────────────────

  const startTraining = useCallback(() => {
    if (!devices.esp32Port || !devices.polarDeviceId) return;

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
    setPolarStatus("connecting");
    setPolarError(null);
    setPhase("training");

    // HR stream (Polar)
    const hrEs = new EventSource(
      `/api/polar/stream?deviceId=${encodeURIComponent(devices.polarDeviceId)}`,
    );
    hrEs.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data);
        if (parsed.type === "hr" && parsed.data?.heartRate != null) {
          setPolarStatus("live");
          addReading(setHrReadings, allHrRef, parsed.data.heartRate);
        } else if (parsed.type === "error" || parsed.error) {
          setPolarStatus("error");
          setPolarError(parsed.error ?? "Polar stream error");
        }
        // "heartbeat" events → still connecting, no action needed
      } catch {
        // ignore malformed events
      }
    };
    hrEs.onerror = () => {
      // Close to stop automatic reconnect loops
      hrEs.close();
      hrSourceRef.current = null;
      // Only show the generic error if a more specific one wasn't already set by onmessage
      setPolarStatus((prev) => {
        if (prev !== "error") setPolarError("Cannot reach Polar stream. Is the Python service running natively?");
        return "error";
      });
    };
    hrSourceRef.current = hrEs;

    // Temp stream (ESP32) — +2 °C offset: DS18B20 reads skin temp, body core is ~2°C higher
    const BODY_TEMP_OFFSET = 2;
    const tempEs = new EventSource(
      `/api/esp32/stream?port=${encodeURIComponent(devices.esp32Port)}`,
    );
    tempEs.onmessage = (e) => {
      try {
        const parsed = JSON.parse(e.data);
        if (parsed.temp != null) {
          addReading(setTempReadings, allTempRef, parsed.temp + BODY_TEMP_OFFSET);
        }
        if (parsed.steps != null) setSteps(parsed.steps);
        if (parsed.dist  != null) setDist(parsed.dist);
        if (parsed.speed != null && parsed.speed > 0) allSpeedRef.current.push(parsed.speed);
      } catch {
        // ignore malformed events
      }
    };
    tempSourceRef.current = tempEs;

    // Elapsed timer
    elapsedRef.current = setInterval(() => {
      setElapsed(Math.floor((Date.now() - now) / 1000));
    }, 1000);
  }, [devices, addReading]);

  const stopTraining = useCallback(async () => {
    stopStreams();

    const endTime = Date.now();
    setPhase("saving");

    // Use full-session accumulators (not the rolling 30-s window) for saving
    const hr = allHrRef.current;
    const temp = allTempRef.current;

    const durationMin = Math.max(1, Math.round((endTime - startTime) / 60_000));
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
          hrReadings: hr.map((r) => ({ time: r.time, value: r.value })),
          tempReadings: temp.map((r) => ({ time: r.time, value: r.value })),
          startTime,
          endTime,
        }),
      });
    } catch {
      // Session save failed silently — still show stats
    }

    setSavedStats(stats);
    setPhase("done");
    setTimeout(() => {
      setSavedStats(null);
      setPhase("idle");
    }, 5000);
  }, [stopStreams, startTime, athleteId]);

  // Cleanup on unmount
  useEffect(() => () => stopStreams(), [stopStreams]);

  // ── Elapsed format ────────────────────────────────────────────────────────

  const elapsedFmt = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  // ── Render ────────────────────────────────────────────────────────────────

  if (phase === "loading") {
    return (
      <div className="h-20 flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-neutral-700 border-t-neutral-400 rounded-full animate-spin" />
      </div>
    );
  }

  if (phase === "setup") {
    return (
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl px-6 py-5 space-y-5">
        <p className="text-sm text-neutral-400">Configure your sensor devices once — they will be remembered for future sessions.</p>

        {/* ESP32 port */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">ESP32 Serial Port</p>
            <button
              onClick={scanPorts}
              disabled={loadingPorts}
              className="text-xs text-sky-400 hover:text-sky-300 disabled:opacity-50 transition-colors"
            >
              {loadingPorts ? "Scanning…" : "Scan ports"}
            </button>
          </div>
          {availablePorts.length > 0 ? (
            <select
              value={setupPort}
              onChange={(e) => setSetupPort(e.target.value)}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-neutral-500"
            >
              {availablePorts.map((p) => (
                <option key={p.port} value={p.port}>
                  {p.port} — {p.description}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              placeholder="/dev/tty.ESP32-Temp"
              value={setupPort}
              onChange={(e) => setSetupPort(e.target.value)}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-neutral-500"
            />
          )}
        </div>

        {/* Polar device */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-neutral-300 uppercase tracking-wider">Polar Device</p>
            <button
              onClick={scanPolar}
              disabled={loadingPolar}
              className="text-xs text-sky-400 hover:text-sky-300 disabled:opacity-50 transition-colors"
            >
              {loadingPolar ? "Scanning…" : "Scan BLE"}
            </button>
          </div>
          {polarDevices.length > 0 ? (
            <select
              value={setupPolar}
              onChange={(e) => setSetupPolar(e.target.value)}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-neutral-500"
            >
              {polarDevices.map((d) => (
                <option key={d.address} value={d.address}>
                  {d.name || "Unknown"} ({d.address})
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              placeholder="Device address e.g. 0870663E"
              value={setupPolar}
              onChange={(e) => setSetupPolar(e.target.value)}
              className="w-full bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-sm text-white placeholder-neutral-600 focus:outline-none focus:border-neutral-500"
            />
          )}
        </div>

        {setupError && <p className="text-xs text-red-400">{setupError}</p>}

        <button
          onClick={saveDevices}
          disabled={setupSaving || !setupPort || !setupPolar}
          className="w-full py-2.5 rounded-lg bg-white text-black text-sm font-semibold hover:bg-neutral-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {setupSaving ? "Saving…" : "Save & Continue"}
        </button>
      </div>
    );
  }

  if (phase === "idle") {
    return (
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl px-6 py-5 flex items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm text-neutral-300">Ready to record</p>
          <p className="text-xs text-neutral-500">
            ESP32: <span className="text-neutral-400">{devices.esp32Port}</span>
            {" · "}
            Polar: <span className="text-neutral-400">{devices.polarDeviceId}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setSetupPort(devices.esp32Port ?? "");
              setSetupPolar(devices.polarDeviceId ?? "");
              setAvailablePorts([]);
              setPolarDevices([]);
              setSetupError(null);
              setPhase("setup");
            }}
            className="text-xs text-neutral-500 hover:text-neutral-300 transition-colors"
          >
            Change devices
          </button>
          <button
            onClick={startTraining}
            className="px-5 py-2.5 rounded-lg bg-green-500 text-black text-sm font-semibold hover:bg-green-400 transition-colors"
          >
            Start Training
          </button>
        </div>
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

    return (
      <div className="space-y-3">
        {/* Header bar */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl px-6 py-4 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
            <span className="text-sm font-semibold text-white">Live · {elapsedFmt}</span>
            {polarStatus === "connecting" && (
              <span className="text-xs text-neutral-500 flex items-center gap-1.5">
                <span className="w-3 h-3 border border-neutral-600 border-t-neutral-400 rounded-full animate-spin inline-block" />
                Connecting to Polar…
              </span>
            )}
            {polarStatus === "error" && polarError && (
              <span className="text-xs text-red-400">{polarError}</span>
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

        {/* Charts — last 30 s */}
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

        {/* Session averages */}
        <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl px-5 py-3">
          <p className="text-xs text-neutral-500 uppercase tracking-wider mb-2">Session stats</p>
          <div className="grid grid-cols-2 sm:grid-cols-8 gap-x-6 gap-y-2 text-xs">
            {[
              { label: "HR avg",    value: fmt(sessionHrAvg,        " bpm", 0), color: "text-red-400" },
              { label: "HR max",    value: fmt(sessionHrMax,        " bpm", 0), color: "text-red-300" },
              { label: "Temp avg",  value: fmt(sessionTempAvg,      " °C",  1), color: "text-amber-400" },
              { label: "Temp min",  value: fmt(sessionTempMin,      " °C",  1), color: "text-amber-300" },
              { label: "Temp max",  value: fmt(sessionTempMax,      " °C",  1), color: "text-amber-500" },
              { label: "Steps",     value: steps > 0 ? String(steps) : "—",    color: "text-sky-400" },
              { label: "Distance",  value: dist  > 0 ? `${(dist / 1000).toFixed(2)} km` : "—", color: "text-sky-300" },
              { label: "Avg speed", value: fmt(avgSpeed,            " m/s", 1), color: "text-sky-200" },
            ].map((s) => (
              <div key={s.label}>
                <p className="text-neutral-600">{s.label}</p>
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
      <div className="bg-neutral-900 border border-neutral-800 rounded-xl px-6 py-8 flex items-center justify-center gap-3">
        <div className="w-5 h-5 border-2 border-neutral-700 border-t-neutral-400 rounded-full animate-spin" />
        <span className="text-sm text-neutral-400">Saving session…</span>
      </div>
    );
  }

  if (phase === "done" && savedStats) {
    return (
      <div className="bg-neutral-900 border border-green-500/20 rounded-xl px-6 py-5 space-y-3">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-green-400" />
          <p className="text-sm font-semibold text-green-400">Session saved</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Duration",    value: `${savedStats.durationMin} min` },
            { label: "HR Avg",      value: fmt(savedStats.hrAvg, " bpm", 0) },
            { label: "HR Max",      value: fmt(savedStats.hrMax, " bpm", 0) },
            { label: "Avg Temp",    value: fmt(savedStats.avgBodyTemp, " °C", 1) },
          ].map((s) => (
            <div key={s.label} className="bg-neutral-800 rounded-lg px-4 py-3">
              <p className="text-xs text-neutral-500 mb-1">{s.label}</p>
              <p className="text-sm font-semibold">{s.value}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
