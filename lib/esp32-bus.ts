// In-process pub/sub for ESP32 ingest → SSE fan-out.
// Keyed by athleteId. Dev-mode HMR safe via globalThis pin.

import { touch } from '@/lib/presence';

export type Esp32Reading = {
  athleteId: number;
  hr?: number;
  temp?: number;
  steps?: number;
  dist?: number;
  speed?: number;
  cad?: number;
  sprints?: number;
  gx?: number;
  gy?: number;
  gz?: number;
  receivedAt: number;
};

type Listener = (r: Esp32Reading) => void;

type Bus = {
  latest: Map<number, Esp32Reading>;
  listeners: Map<number, Set<Listener>>;
};

const g = globalThis as unknown as { __esp32Bus?: Bus };
const bus: Bus = g.__esp32Bus ?? { latest: new Map(), listeners: new Map() };
if (!g.__esp32Bus) g.__esp32Bus = bus;

export function publish(reading: Esp32Reading) {
  bus.latest.set(reading.athleteId, reading);
  const subs = bus.listeners.get(reading.athleteId);
  if (subs) for (const fn of subs) fn(reading);
  // Keep training presence fresh as long as the device is streaming.
  touch(reading.athleteId);
}

export function subscribe(athleteId: number, fn: Listener): () => void {
  let set = bus.listeners.get(athleteId);
  if (!set) {
    set = new Set();
    bus.listeners.set(athleteId, set);
  }
  set.add(fn);
  return () => {
    set!.delete(fn);
    if (set!.size === 0) bus.listeners.delete(athleteId);
  };
}

export function getLatest(athleteId: number): Esp32Reading | undefined {
  return bus.latest.get(athleteId);
}
