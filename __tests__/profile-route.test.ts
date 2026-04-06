import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  default: {
    user: { findUnique: vi.fn() },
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
import { GET } from '@/app/api/profile/route';

const mockPrisma = prisma as any;
const mockAuth = auth as any;

beforeEach(() => vi.clearAllMocks());

describe('GET /api/profile', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('returns 404 when user not found in DB', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.user.findUnique.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'User not found' });
  });

  it('returns user profile fields', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: 'test@example.com',
      name: 'Ion Pop',
      firstName: 'Ion',
      lastName: 'Pop',
      phone: null,
      dateOfBirth: null,
      gender: 'MALE',
      role: 'ATHLETE',
      athleteProfile: { id: 5 },
      coachProfile: null,
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.email).toBe('test@example.com');
    expect(body.role).toBe('ATHLETE');
    expect(body.athleteProfile).toEqual({ id: 5 });
    expect(body.coachProfile).toBeNull();
  });

  it('queries user by session userId', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'specific-id' } });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'specific-id', email: 'x@x.com', name: null,
      firstName: null, lastName: null, phone: null, dateOfBirth: null,
      gender: null, role: 'COACH', athleteProfile: null, coachProfile: { id: 1 },
    });

    await GET();
    expect(mockPrisma.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'specific-id' } }),
    );
  });

  it('returns 500 when DB throws', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.user.findUnique.mockRejectedValue(new Error('DB connection lost'));

    const res = await GET();
    expect(res.status).toBe(500);
    expect(await res.json()).toMatchObject({ error: 'DB connection lost' });
  });
});
