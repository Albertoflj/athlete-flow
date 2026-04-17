import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  default: {
    coach: { findUnique: vi.fn() },
    group: { findMany: vi.fn() },
    athlete: { findMany: vi.fn().mockResolvedValue([]) },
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
import { GET } from '@/app/api/groups/route';

const mockPrisma = prisma as any;
const mockAuth = auth as any;

beforeEach(() => vi.clearAllMocks());

describe('GET /api/groups', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'Unauthorized' });
  });

  it('returns empty groups when user is not a coach', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ groups: [] });
  });

  it('returns groups for authenticated coach', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-user-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 1 });
    const fakeGroups = [
      { id: 1, name: 'U17', ageCategory: 'U17', _count: { athletes: 10 }, sessions: [] },
      { id: 2, name: 'U19', ageCategory: 'U19', _count: { athletes: 8 }, sessions: [] },
    ];
    mockPrisma.group.findMany.mockResolvedValue(fakeGroups);

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.groups).toHaveLength(2);
    expect(body.groups[0].name).toBe('U17');
  });

  it('queries groups filtered by coachId', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-user-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 42 });
    mockPrisma.group.findMany.mockResolvedValue([]);

    await GET();

    expect(mockPrisma.group.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { coachId: 42 } }),
    );
  });
});
