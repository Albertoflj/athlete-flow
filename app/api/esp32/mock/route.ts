// Dev-only mock generator. Publishes synthetic readings to the esp32-bus
// at 500 ms intervals, mimicking the real wristband JSON payload, so the
// LiveTrainingPanel can be demoed/screenshotted without hardware.
//
//   POST   /api/esp32/mock?athleteId=N[&seconds=300]   → start
//   DELETE /api/esp32/mock?athleteId=N                 → stop
//   GET    /api/esp32/mock                             → list active mocks

import { NextRequest, NextResponse } from "next/server";
import { publish } from "@/lib/esp32-bus";

type MockState = {
  timer: ReturnType<typeof setInterval>;
  stopAt: number;
  startedAt: number;
  steps: number;
  dist: number;
};

// HMR-safe registry pinned on globalThis (dev hot-reload destroys module state).
const g = globalThis as unknown as { __esp32MockRegistry?: Map<number, MockState> };
const registry: Map<number, MockState> = g.__esp32MockRegistry ?? new Map();
if (!g.__esp32MockRegistry) g.__esp32MockRegistry = registry;

const TICK_MS = 500;

function stopMock(athleteId: number): boolean {
  const m = registry.get(athleteId);
  if (!m) return false;
  clearInterval(m.timer);
  registry.delete(athleteId);
  return true;
}

function startMock(athleteId: number, seconds: number): MockState {
  stopMock(athleteId);  // replace any existing

  // Profile picked to look like a runner mid-session.
  const HR_BASE   = 142;        // bpm
  const HR_AMP    = 14;         // ± around base
  const TEMP_BASE = 36.7;       // °C — what wristband actually reports
  const SPEED_BASE = 3.2;       // m/s ≈ ~11.5 km/h

  let t = 0;                    // tick counter (each tick = 500 ms)
  const state: MockState = {
    timer: null as unknown as ReturnType<typeof setInterval>,
    startedAt: Date.now(),
    stopAt: Date.now() + seconds * 1000,
    steps: 0,
    dist: 0,
  };

  state.timer = setInterval(() => {
    if (Date.now() >= state.stopAt) {
      stopMock(athleteId);
      return;
    }

    // Slow sinusoidal HR drift + tiny per-tick noise.
    const hr = HR_BASE
      + HR_AMP * Math.sin(t * 0.05)
      + (Math.random() - 0.5) * 3;

    // Temperature rises slightly over time (warm-up effect), bounded.
    const tempRise = Math.min(0.7, (t / 240) * 0.7);  // up to +0.7°C over 2 min
    const temp = TEMP_BASE + tempRise + (Math.random() - 0.5) * 0.08;

    // Speed bobs around base with random sprints/slowdowns.
    const speedNoise = Math.sin(t * 0.08) * 0.6 + (Math.random() - 0.5) * 0.4;
    const speed = Math.max(0, SPEED_BASE + speedNoise);

    // Steps: roughly 2 per second when moving ⇒ ~1 per tick.
    if (speed > 0.5) {
      state.steps += 1;
      state.dist  += speed * (TICK_MS / 1000);
    }

    publish({
      athleteId,
      hr:    Math.round(hr),
      temp:  parseFloat(temp.toFixed(2)),
      steps: state.steps,
      dist:  parseFloat(state.dist.toFixed(1)),
      speed: parseFloat(speed.toFixed(2)),
      receivedAt: Date.now(),
    });

    t++;
  }, TICK_MS);

  registry.set(athleteId, state);
  return state;
}

export async function POST(req: NextRequest) {
  const athleteIdRaw = req.nextUrl.searchParams.get("athleteId");
  const athleteId = Number(athleteIdRaw);
  if (!Number.isFinite(athleteId)) {
    return NextResponse.json({ error: "athleteId required" }, { status: 400 });
  }

  const secondsRaw = req.nextUrl.searchParams.get("seconds");
  const seconds = Math.min(Math.max(Number(secondsRaw) || 300, 5), 1800);

  startMock(athleteId, seconds);
  return NextResponse.json({
    started: true,
    athleteId,
    seconds,
    tickMs: TICK_MS,
    stopAt: new Date(Date.now() + seconds * 1000).toISOString(),
  });
}

export async function DELETE(req: NextRequest) {
  const athleteIdRaw = req.nextUrl.searchParams.get("athleteId");
  const athleteId = Number(athleteIdRaw);
  if (!Number.isFinite(athleteId)) {
    return NextResponse.json({ error: "athleteId required" }, { status: 400 });
  }
  const stopped = stopMock(athleteId);
  return NextResponse.json({ stopped, athleteId });
}

export async function GET() {
  const active = Array.from(registry.entries()).map(([athleteId, s]) => ({
    athleteId,
    startedAt: new Date(s.startedAt).toISOString(),
    stopAt:    new Date(s.stopAt).toISOString(),
    steps:     s.steps,
    distMeters: parseFloat(s.dist.toFixed(1)),
  }));
  return NextResponse.json({ active });
}
