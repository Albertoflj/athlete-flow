import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  default: {
    coach: { findUnique: vi.fn() },
    athlete: { findMany: vi.fn(), create: vi.fn() },
    group: { findFirst: vi.fn(), create: vi.fn() },
    user: { create: vi.fn() },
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
import { GET, POST } from '@/app/api/coach/athletes/route';
import { NextRequest } from 'next/server';

const mockPrisma = prisma as any;
const mockAuth = auth as any;

function makeRequest(url: string, body?: object) {
  return new NextRequest(url, {
    method: body ? 'POST' : 'GET',
    body: body ? JSON.stringify(body) : undefined,
  });
}

beforeEach(() => vi.clearAllMocks());

describe('GET /api/coach/athletes', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('returns 403 when user is not a coach', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const res = await GET();
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: 'Not a coach' });
  });

  it('returns athletes with display name from firstName + lastName', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.athlete.findMany.mockResolvedValue([
      { id: 1, user: { name: 'Ion Pop', firstName: 'Ion', lastName: 'Pop' } },
      { id: 2, user: { name: 'Maria', firstName: null, lastName: null } },
    ]);

    const req = makeRequest('http://localhost/api/coach/athletes');
    const res = await GET(req);
    expect(res.status).toBe(200);
    const { athletes } = await res.json();
    expect(athletes[0].name).toBe('Ion Pop');
    expect(athletes[1].name).toBe('Maria');
  });
});

describe('POST /api/coach/athletes', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/coach/athletes', { firstName: 'Ion', lastName: 'Pop' });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it('returns 403 when user is not a coach', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/coach/athletes', { firstName: 'Ion', lastName: 'Pop' });
    const res = await POST(req);
    expect(res.status).toBe(403);
  });

  it('returns 400 when firstName or lastName missing', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    const req = makeRequest('http://localhost/api/coach/athletes', { firstName: 'Ion' });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('creates athlete and returns id + name', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.group.findFirst.mockResolvedValue({ id: 5 });
    mockPrisma.user.create.mockResolvedValue({ id: 'new-user' });
    mockPrisma.athlete.create.mockResolvedValue({ id: 99 });

    const req = makeRequest('http://localhost/api/coach/athletes', {
      firstName: 'Ion',
      lastName: 'Pop',
      age: 16,
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.athlete.name).toBe('Ion Pop');
    expect(body.athlete.id).toBe(99);
  });

  it('assigns correct age category based on age', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.group.findFirst.mockResolvedValue({ id: 3 });
    mockPrisma.user.create.mockResolvedValue({ id: 'new-user' });
    mockPrisma.athlete.create.mockResolvedValue({ id: 50 });

    const req = makeRequest('http://localhost/api/coach/athletes', {
      firstName: 'Test',
      lastName: 'Athlete',
      age: 14,
    });
    await POST(req);

    expect(mockPrisma.group.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ ageCategory: 'U15' }) }),
    );
  });

  it('creates group if none exists for age category', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.group.findFirst.mockResolvedValue(null);
    mockPrisma.group.create.mockResolvedValue({ id: 99 });
    mockPrisma.user.create.mockResolvedValue({ id: 'new-user' });
    mockPrisma.athlete.create.mockResolvedValue({ id: 1 });

    const req = makeRequest('http://localhost/api/coach/athletes', {
      firstName: 'New',
      lastName: 'Kid',
      age: 15,
    });
    await POST(req);

    expect(mockPrisma.group.create).toHaveBeenCalled();
  });

  it('does not assign group when age not provided', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.user.create.mockResolvedValue({ id: 'new-user' });
    mockPrisma.athlete.create.mockResolvedValue({ id: 7 });

    const req = makeRequest('http://localhost/api/coach/athletes', {
      firstName: 'No',
      lastName: 'Age',
    });
    await POST(req);

    expect(mockPrisma.group.findFirst).not.toHaveBeenCalled();
    expect(mockPrisma.athlete.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ groupId: null, ageCategory: null }),
      }),
    );
  });
});
