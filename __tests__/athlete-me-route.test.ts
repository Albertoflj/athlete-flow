import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  default: {
    athlete: { findUnique: vi.fn() },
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
import { GET } from '@/app/api/athlete/me/route';

const mockPrisma = prisma as any;
const mockAuth = auth as any;

beforeEach(() => vi.clearAllMocks());

describe('GET /api/athlete/me', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('returns 404 when athlete profile not found', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findUnique.mockResolvedValue(null);

    const res = await GET();
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'Athlete not found' });
  });

  it('returns athlete data when found', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    const fakeAthlete = {
      id: 1,
      userId: 'user-1',
      measurements: [],
      sessionData: [],
    };
    mockPrisma.athlete.findUnique.mockResolvedValue(fakeAthlete);

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.athlete.id).toBe(1);
  });

  it('queries by the authenticated user id', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'specific-user' } });
    mockPrisma.athlete.findUnique.mockResolvedValue({ id: 5, measurements: [], sessionData: [] });

    await GET();

    expect(mockPrisma.athlete.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'specific-user' } }),
    );
  });
});
