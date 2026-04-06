type Reading = { time: number; value: number };

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function computeSessionMetrics(
  hrReadings: Reading[],
  tempReadings: Reading[],
  startTime: number,
  endTime: number,
) {
  const durationMs = endTime - startTime;
  const durationMinutes = Math.max(1, Math.round(durationMs / 60_000));

  const hrValues = hrReadings.map((r) => r.value);
  const hrAvg = mean(hrValues);
  const hrMax = hrValues.length > 0 ? Math.max(...hrValues) : null;
  const avgBodyTemp = mean(tempReadings.map((r) => r.value));

  return { durationMinutes, hrAvg, hrMax, avgBodyTemp };
}
