"use client";

import { useEffect, useState } from "react";

// ─── Types ────────────────────────────────────────────────────────────────────

export type LiveEntry = {
  athleteId: number;
  sessionId: string | null;
  updatedAt: number;
  hr: number | null;
  temp: number | null;
  steps: number | null;
  speed: number | null;
};

type CoachLive = {
  liveById: Map<number, LiveEntry>;
  liveList: LiveEntry[];
};

const EMPTY: CoachLive = { liveById: new Map(), liveList: [] };

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Opens a single SSE connection to `/api/coach/live` and exposes the set of the
 * coach's athletes currently training. Relies on the browser's built-in
 * EventSource auto-reconnect; simply closes the stream on unmount.
 */
export function useCoachLive(): CoachLive {
  const [state, setState] = useState<CoachLive>(EMPTY);

  useEffect(() => {
    // Guard against SSR / environments without EventSource.
    if (typeof window === "undefined" || typeof EventSource === "undefined") {
      return;
    }

    const source = new EventSource("/api/coach/live");

    source.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data) as { live?: unknown };
        const raw = Array.isArray(parsed.live) ? parsed.live : [];

        const liveList = raw.filter(
          (e): e is LiveEntry =>
            !!e && typeof e === "object" && typeof (e as LiveEntry).athleteId === "number",
        );

        const liveById = new Map<number, LiveEntry>();
        for (const entry of liveList) liveById.set(entry.athleteId, entry);

        setState({ liveById, liveList });
      } catch {
        // Ignore malformed payloads; keep the last known good state.
      }
    };

    return () => {
      source.close();
    };
  }, []);

  return state;
}
