'use client';

import { useEffect, useRef, useState } from 'react';

type Reading = {
  athleteId: number;
  hr?: number;
  temp?: number;
  steps?: number;
  dist?: number;
  speed?: number;
  receivedAt: number;
};

export default function Esp32TestPage() {
  const [athleteId, setAthleteId] = useState(1);
  const [connected, setConnected] = useState(false);
  const [reading, setReading] = useState<Reading | null>(null);
  const [count, setCount] = useState(0);
  const esRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const es = new EventSource(`/api/esp32/live?athleteId=${athleteId}`);
    esRef.current = es;

    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    es.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data) as Reading;
        setReading(data);
        setCount((c) => c + 1);
      } catch {}
    };

    return () => {
      es.close();
      esRef.current = null;
      setConnected(false);
    };
  }, [athleteId]);

  const age = reading ? Math.max(0, Date.now() - reading.receivedAt) : null;

  return (
    <div className="mx-auto max-w-xl p-6 font-mono text-sm">
      <h1 className="mb-4 text-xl font-semibold">ESP32 live ingest test</h1>

      <div className="mb-4 flex items-center gap-2">
        <label>athleteId:</label>
        <input
          type="number"
          value={athleteId}
          onChange={(e) => setAthleteId(Number(e.target.value))}
          className="w-24 rounded border px-2 py-1"
        />
        <span className={connected ? 'text-green-600' : 'text-red-600'}>
          {connected ? '● connected' : '○ disconnected'}
        </span>
        <span className="text-gray-500">msgs: {count}</span>
      </div>

      {reading ? (
        <div className="rounded border p-4">
          <div className="text-3xl">
            HR: <span className="font-bold">{reading.hr ?? '—'}</span> bpm
          </div>
          <div className="mt-2 text-gray-600">
            temp: {reading.temp ?? '—'} °C · steps: {reading.steps ?? '—'} · dist:{' '}
            {reading.dist ?? '—'} m · speed: {reading.speed ?? '—'} m/s
          </div>
          <div className="mt-2 text-xs text-gray-500">
            last reading: {age}ms ago
          </div>
        </div>
      ) : (
        <div className="text-gray-500">Waiting for readings…</div>
      )}
    </div>
  );
}
