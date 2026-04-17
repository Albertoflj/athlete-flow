import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock prisma before importing alert-computation (which calls prisma at module level)
vi.mock('@/lib/prisma', () => ({
  default: {
    athleteSessionData: { findMany: vi.fn() },
  },
}));

import prisma from '@/lib/prisma';
import { computeAlertLevel } from '@/lib/alert-computation';

const mockPrisma = prisma as any;

function daysAgo(n: number): Date {
  return new Date(Date.now() - n * 24 * 60 * 60 * 1000);
}

function makeRow(daysBack: number, cardioLoad: number | null, hrAvg: number | null = null) {
  return {
    cardioLoad,
    hrAvg,
    session: { date: daysAgo(daysBack) },
  };
}

beforeEach(() => vi.clearAllMocks());

describe('computeAlertLevel', () => {
  it('returns NORMAL when no sessions', async () => {
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([]);
    expect(await computeAlertLevel(1)).toBe('NORMAL');
  });

  it('returns CRITICAL for a spike session (cardioLoad > 500 in last 7 days)', async () => {
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(2, 520),
    ]);
    expect(await computeAlertLevel(1)).toBe('CRITICAL');
  });

  it('does NOT trigger spike detection for load > 500 older than 7 days', async () => {
    // Load > 500 but 10 days ago — should compute via ACWR instead
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(10, 520),
    ]);
    // acuteLoad = 0/7 = 0, chronicLoad = 520/28 ≈ 18.6 → ACWR = 0 → NORMAL
    expect(await computeAlertLevel(1)).toBe('NORMAL');
  });

  it('returns NORMAL when ACWR < 1.3 (balanced load spread over 28 days)', async () => {
    // 2 recent sessions (days 3,6) + 3 older (days 12,18,25), all load=100
    // acute = (100+100)/7 = 28.57; chronic = 500/28 = 17.86; ACWR = 1.6 → SYSTEMIC
    // Need ACWR < 1.3: make older sessions heavier to raise chronic baseline
    // 2 recent of 50 + 3 old of 200: acute=100/7≈14.3; chronic=700/28=25; ACWR≈0.57 → NORMAL
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(3,  50),
      makeRow(6,  50),
      makeRow(12, 200),
      makeRow(18, 200),
      makeRow(25, 200),
    ]);
    expect(await computeAlertLevel(1)).toBe('NORMAL');
  });

  it('returns ACCUMULATION when ACWR is between 1.3 and 1.5', async () => {
    // We need acute/chronic ∈ (1.3, 1.5)
    // 3 old sessions of 200 each: chronic = 600/28 ≈ 21.43
    // acute target: 21.43 * 1.4 = 30 → need 30*7 = 210 of load in last 7 days
    // Use one session 3 days ago with load 210
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(12, 200),
      makeRow(18, 200),
      makeRow(25, 200),
      makeRow(3,  210),
    ]);
    // chronic = 810/28 ≈ 28.93; acute = 210/7 = 30; ACWR ≈ 1.037 → NORMAL? Let me recalc:
    // chronic includes ALL sessions in 28 days including the recent one: (200+200+200+210)/28 = 810/28 ≈ 28.93
    // acute = 210/7 = 30; ACWR = 30/28.93 ≈ 1.037 → NORMAL, not ACCUMULATION
    // For ACCUMULATION, need acute > chronic * 1.3 but < 1.5
    // Fix: fewer old sessions → lower chronic
    // 2 old of 100 each: chronic = (100+100+X)/28 where X is recent
    // Let recent = 140: chronic = 340/28 ≈ 12.14; acute = 140/7 = 20; ACWR ≈ 1.65 → SYSTEMIC
    // Let recent = 120: chronic = 320/28 ≈ 11.43; acute = 120/7 ≈ 17.14; ACWR ≈ 1.5 → boundary
    // Let recent = 110: chronic = 310/28 ≈ 11.07; acute = 110/7 ≈ 15.71; ACWR ≈ 1.42 → ACCUMULATION ✓
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(15, 100),
      makeRow(22, 100),
      makeRow(4,  110),
    ]);
    expect(await computeAlertLevel(1)).toBe('ACCUMULATION');
  });

  it('returns SYSTEMIC_ALERT when ACWR is between 1.5 and 2.0', async () => {
    // 2 old sessions of 100: chronic includes recent
    // recent = 140: chronic = 340/28 ≈ 12.14; acute = 140/7 = 20; ACWR ≈ 1.65 → SYSTEMIC ✓
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(15, 100),
      makeRow(22, 100),
      makeRow(4,  140),
    ]);
    expect(await computeAlertLevel(1)).toBe('SYSTEMIC_ALERT');
  });

  it('returns CRITICAL when ACWR > 2.0', async () => {
    // 2 old of 50: chronic = (50+50+recent)/28
    // recent = 300: chronic = 400/28 ≈ 14.3; acute = 300/7 ≈ 42.9; ACWR ≈ 3.0 → CRITICAL ✓
    // But 300 < 500 so no spike. Good.
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(15, 50),
      makeRow(22, 50),
      makeRow(4,  300),
    ]);
    expect(await computeAlertLevel(1)).toBe('CRITICAL');
  });

  it('falls back to hrAvg/2 as load proxy when cardioLoad is null', async () => {
    // Same CRITICAL scenario but via hrAvg: hrAvg=600 → proxy=300
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(15, null, 100), // proxy=50
      makeRow(22, null, 100), // proxy=50
      makeRow(4,  null, 600), // proxy=300
    ]);
    expect(await computeAlertLevel(1)).toBe('CRITICAL');
  });

  it('returns NORMAL when sessions have no load and no hrAvg', async () => {
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(3, null, null),
      makeRow(10, null, null),
    ]);
    expect(await computeAlertLevel(1)).toBe('NORMAL');
  });

  it('returns CRITICAL when single recent session has acuteLoad >> chronicLoad', async () => {
    // Single session 2 days ago with load 300 (< 500 so no spike)
    // chronic = 300/28 ≈ 10.7; acute = 300/7 ≈ 42.9; ACWR ≈ 4 → CRITICAL
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([
      makeRow(2, 300),
    ]);
    expect(await computeAlertLevel(1)).toBe('CRITICAL');
  });

  it('queries the last 28 days of sessions', async () => {
    mockPrisma.athleteSessionData.findMany.mockResolvedValue([]);
    await computeAlertLevel(42);
    const call = mockPrisma.athleteSessionData.findMany.mock.calls[0][0];
    expect(call.where.athleteId).toBe(42);
    expect(call.where.session.date.gte).toBeInstanceOf(Date);
  });
});
