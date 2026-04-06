import { describe, it, expect } from 'vitest';
import { mean, computeSessionMetrics } from '@/lib/session-utils';

describe('mean', () => {
  it('returns null for empty array', () => {
    expect(mean([])).toBeNull();
  });

  it('returns value itself for single element', () => {
    expect(mean([42])).toBe(42);
  });

  it('computes average correctly', () => {
    expect(mean([60, 80, 100])).toBe(80);
  });

  it('handles decimals', () => {
    expect(mean([1, 2])).toBeCloseTo(1.5);
  });
});

describe('computeSessionMetrics', () => {
  const start = 0;
  const oneMinute = 60_000;

  it('computes hrAvg and hrMax from readings', () => {
    const hr = [
      { time: 0, value: 60 },
      { time: 1, value: 80 },
      { time: 2, value: 100 },
    ];
    const { hrAvg, hrMax } = computeSessionMetrics(hr, [], start, start + oneMinute);
    expect(hrAvg).toBe(80);
    expect(hrMax).toBe(100);
  });

  it('returns null hrAvg and hrMax when no HR readings', () => {
    const { hrAvg, hrMax } = computeSessionMetrics([], [], start, start + oneMinute);
    expect(hrAvg).toBeNull();
    expect(hrMax).toBeNull();
  });

  it('computes avgBodyTemp from temp readings', () => {
    const temp = [
      { time: 0, value: 36.5 },
      { time: 1, value: 37.5 },
    ];
    const { avgBodyTemp } = computeSessionMetrics([], temp, start, start + oneMinute);
    expect(avgBodyTemp).toBe(37);
  });

  it('returns null avgBodyTemp when no temp readings', () => {
    const { avgBodyTemp } = computeSessionMetrics([], [], start, start + oneMinute);
    expect(avgBodyTemp).toBeNull();
  });

  it('rounds duration to nearest minute', () => {
    // 90 seconds → rounds to 2 minutes
    const { durationMinutes } = computeSessionMetrics([], [], start, start + 90_000);
    expect(durationMinutes).toBe(2);
  });

  it('clamps duration to minimum 1 minute', () => {
    // 10 seconds → rounds to 0 → clamped to 1
    const { durationMinutes } = computeSessionMetrics([], [], start, start + 10_000);
    expect(durationMinutes).toBe(1);
  });

  it('computes duration for exact 5 minutes', () => {
    const { durationMinutes } = computeSessionMetrics([], [], start, start + 5 * oneMinute);
    expect(durationMinutes).toBe(5);
  });

  it('handles 30-second session (rounds to 1 min, not 0)', () => {
    const { durationMinutes } = computeSessionMetrics([], [], start, start + 30_000);
    expect(durationMinutes).toBe(1);
  });
});
