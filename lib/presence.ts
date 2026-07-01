// In-process "training presence" tracker.
// Keyed by athleteId. Dev-mode HMR safe via globalThis pin.
// Kept independent of esp32-bus to avoid circular imports.

export const PRESENCE_TTL_MS = 12_000;

export type PresenceEntry = {
  athleteId: number;
  sessionId: string | null;
  updatedAt: number;
};

type Presence = {
  training: Map<number, PresenceEntry>;
};

const g = globalThis as unknown as { __presence?: Presence };
const presence: Presence = g.__presence ?? { training: new Map() };
if (!g.__presence) g.__presence = presence;

export function setTraining(athleteId: number, sessionId?: string | null): void {
  if (!Number.isFinite(athleteId)) return;
  presence.training.set(athleteId, {
    athleteId,
    sessionId: sessionId ?? null,
    updatedAt: Date.now(),
  });
}

export function clearTraining(athleteId: number): void {
  presence.training.delete(athleteId);
}

export function touch(athleteId: number): void {
  const entry = presence.training.get(athleteId);
  if (entry) entry.updatedAt = Date.now();
}

export function isTraining(athleteId: number): boolean {
  const entry = presence.training.get(athleteId);
  if (!entry) return false;
  return Date.now() - entry.updatedAt < PRESENCE_TTL_MS;
}

export function getTrainingAthletes(): PresenceEntry[] {
  const now = Date.now();
  const out: PresenceEntry[] = [];
  for (const [athleteId, entry] of presence.training) {
    if (now - entry.updatedAt < PRESENCE_TTL_MS) {
      out.push(entry);
    } else {
      presence.training.delete(athleteId);
    }
  }
  return out;
}
