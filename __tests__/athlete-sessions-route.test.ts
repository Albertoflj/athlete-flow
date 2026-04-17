import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  default: {
    athlete: { findFirst: vi.fn() },
    trainingSession: { create: vi.fn() },
    athleteSessionData: {
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue({}),
    },
  },
}));

vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: vi.fn() } },
}));

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
}));

import prisma from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { POST } from '@/app/api/athlete/sessions/route';
import { NextRequest } from 'next/server';

const mockPrisma = prisma as any;
const mockAuth = auth as any;

function makeRequest(body: object) {
  return new NextRequest('http://localhost/api/athlete/sessions', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

const baseBody = {
  athleteId: 1,
  hrReadings: [{ time: 0, value: 140 }, { time: 1, value: 160 }],
  tempReadings: [{ time: 0, value: 37.0 }],
  startTime: 0,
  endTime: 300_000, // 5 min
};

beforeEach(() => vi.clearAllMocks());

describe('POST /api/athlete/sessions', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const res = await POST(makeRequest(baseBody));
    expect(res.status).toBe(401);
  });

  it('returns 403 when athlete not found or not owned by caller', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findFirst.mockResolvedValue(null);
    const res = await POST(makeRequest(baseBody));
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'Athlete not found or access denied' });
  });

  it('returns 400 when athlete has no group', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findFirst.mockResolvedValue({ id: 1, groupId: null });
    const res = await POST(makeRequest(baseBody));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'Athlete has no group assigned' });
  });

  it('creates session and returns sessionId', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findFirst.mockResolvedValue({ id: 1, groupId: 5 });
    mockPrisma.trainingSession.create.mockResolvedValue({ id: 42, athleteData: [{ id: 1 }] });

    const res = await POST(makeRequest(baseBody));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ sessionId: 42 });
  });

  it('creates session with correct computed metrics', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findFirst.mockResolvedValue({ id: 1, groupId: 5 });
    mockPrisma.trainingSession.create.mockResolvedValue({ id: 1, athleteData: [{ id: 10 }] });

    await POST(makeRequest(baseBody));

    expect(mockPrisma.trainingSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          duration: 5,
          groupId: 5,
          type: 'TRAINING',
          athleteData: {
            create: expect.objectContaining({
              hrAvg: 150,
              hrMax: 160,
              avgBodyTemp: 37.0,
            }),
          },
        }),
      }),
    );
  });

  it('handles empty HR readings gracefully (null hrAvg, null hrMax)', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findFirst.mockResolvedValue({ id: 1, groupId: 5 });
    mockPrisma.trainingSession.create.mockResolvedValue({ id: 2, athleteData: [{ id: 20 }] });

    await POST(makeRequest({ ...baseBody, hrReadings: [] }));

    expect(mockPrisma.trainingSession.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          athleteData: {
            create: expect.objectContaining({ hrAvg: null, hrMax: null }),
          },
        }),
      }),
    );
  });

  it('verifies caller is the athlete or coach via findFirst OR clause', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-99' } });
    mockPrisma.athlete.findFirst.mockResolvedValue({ id: 1, groupId: 5 });
    mockPrisma.trainingSession.create.mockResolvedValue({ id: 3, athleteData: [{ id: 30 }] });

    await POST(makeRequest(baseBody));

    expect(mockPrisma.athlete.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 1,
          OR: expect.arrayContaining([
            { userId: 'coach-99' },
            { coach: { userId: 'coach-99' } },
          ]),
        }),
      }),
    );
  });
});
