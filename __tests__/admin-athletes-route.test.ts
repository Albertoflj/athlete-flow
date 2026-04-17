import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('bcryptjs', () => ({
  default: { hash: vi.fn().mockResolvedValue('hashed') },
}));

vi.mock('@/lib/prisma', () => ({
  default: {
    athlete: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      delete: vi.fn(),
      update: vi.fn(),
    },
    user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    group: { findUnique: vi.fn() },
    account: { create: vi.fn(), deleteMany: vi.fn() },
    athleteCondition: { deleteMany: vi.fn() },
    athleteMeasurement: { deleteMany: vi.fn() },
    nutritionRecommendation: { deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock('@/lib/admin-auth', () => ({
  requireAdmin: vi.fn(),
}));

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
}));

import prisma from '@/lib/prisma';
import { requireAdmin } from '@/lib/admin-auth';
import { GET, POST } from '@/app/api/admin/athletes/route';
import { PATCH, DELETE } from '@/app/api/admin/athletes/[id]/route';
import { NextRequest } from 'next/server';

const mockPrisma = prisma as any;
const mockRequireAdmin = requireAdmin as any;

function makeRequest(url: string, method: string, body?: object) {
  return new NextRequest(url, { method, body: body ? JSON.stringify(body) : undefined });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireAdmin.mockResolvedValue({ error: null, session: { user: { id: 'admin-1' } } });
});

// ─── GET /api/admin/athletes ──────────────────────────────────────────────────

describe('GET /api/admin/athletes', () => {
  it('returns list of athletes', async () => {
    mockPrisma.athlete.findMany.mockResolvedValue([
      {
        id: 1,
        userId: 'u1',
        ageCategory: 'U17',
        user: { id: 'u1', name: 'Ion Pop', email: 'ion@test.com', createdAt: new Date() },
        coach: { user: { name: 'Coach Name' } },
        group: { id: 2, name: 'U17', ageCategory: 'U17' },
      },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    const { athletes } = await res.json();
    expect(athletes).toHaveLength(1);
    expect(athletes[0].name).toBe('Ion Pop');
    expect(athletes[0].ageCategory).toBe('U17');
    expect(athletes[0].coachName).toBe('Coach Name');
  });

  it('returns null coachName when athlete has no coach', async () => {
    mockPrisma.athlete.findMany.mockResolvedValue([
      {
        id: 2, userId: 'u2', ageCategory: null,
        user: { id: 'u2', name: 'Maria', email: 'm@test.com', createdAt: new Date() },
        coach: null, group: null,
      },
    ]);
    const res = await GET();
    const { athletes } = await res.json();
    expect(athletes[0].coachName).toBeNull();
    expect(athletes[0].group).toBeNull();
  });
});

// ─── POST /api/admin/athletes ─────────────────────────────────────────────────

describe('POST /api/admin/athletes', () => {
  it('returns 400 when required fields missing', async () => {
    const req = makeRequest('http://localhost/api/admin/athletes', 'POST', { firstName: 'Ion' });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 409 when email already in use', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing' });
    const req = makeRequest('http://localhost/api/admin/athletes', 'POST', {
      firstName: 'Ion', lastName: 'Pop', email: 'taken@test.com', password: 'pass',
    });
    const res = await POST(req);
    expect(res.status).toBe(409);
  });

  it('returns 400 when group does not belong to coach', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.group.findUnique.mockResolvedValue({ id: 5, coachId: 99 });
    const req = makeRequest('http://localhost/api/admin/athletes', 'POST', {
      firstName: 'Ion', lastName: 'Pop', email: 'new@test.com', password: 'pass',
      coachId: 1, groupId: 5,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'Group does not belong to this coach' });
  });

  it('creates athlete successfully', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.group.findUnique.mockResolvedValue({ id: 5, coachId: 1 });
    mockPrisma.$transaction.mockResolvedValue({ id: 'new-user', name: 'Ion Pop' });
    const req = makeRequest('http://localhost/api/admin/athletes', 'POST', {
      firstName: 'Ion', lastName: 'Pop', email: 'new@test.com', password: 'Secret123',
      coachId: 1, groupId: 5, ageCategory: 'U17',
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.name).toBe('Ion Pop');
  });
});

// ─── PATCH /api/admin/athletes/[id] ──────────────────────────────────────────

describe('PATCH /api/admin/athletes/[id]', () => {
  it('returns 404 when athlete not found', async () => {
    mockPrisma.athlete.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/admin/athletes/99', 'PATCH', { firstName: 'A' });
    const res = await PATCH(req, makeParams('99') as any);
    expect(res.status).toBe(404);
  });

  it('returns 400 when group does not belong to coach', async () => {
    mockPrisma.athlete.findUnique.mockResolvedValue({ id: 1, userId: 'u1' });
    mockPrisma.group.findUnique.mockResolvedValue({ id: 5, coachId: 99 });
    const req = makeRequest('http://localhost/api/admin/athletes/1', 'PATCH', {
      coachId: 1, groupId: 5,
    });
    const res = await PATCH(req, makeParams('1') as any);
    expect(res.status).toBe(400);
  });

  it('updates athlete and returns success', async () => {
    mockPrisma.athlete.findUnique.mockResolvedValue({ id: 1, userId: 'u1' });
    mockPrisma.$transaction.mockResolvedValue([{}, {}]);
    const req = makeRequest('http://localhost/api/admin/athletes/1', 'PATCH', {
      firstName: 'Maria', lastName: 'Pop',
    });
    const res = await PATCH(req, makeParams('1') as any);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true });
  });
});

// ─── DELETE /api/admin/athletes/[id] ─────────────────────────────────────────

describe('DELETE /api/admin/athletes/[id]', () => {
  it('returns 404 when athlete not found', async () => {
    mockPrisma.athlete.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/admin/athletes/99', 'DELETE');
    const res = await DELETE(req, makeParams('99') as any);
    expect(res.status).toBe(404);
  });

  it('returns 409 when athlete has session data', async () => {
    mockPrisma.athlete.findUnique.mockResolvedValue({
      id: 1, userId: 'u1', _count: { sessionData: 5 },
    });
    const req = makeRequest('http://localhost/api/admin/athletes/1', 'DELETE');
    const res = await DELETE(req, makeParams('1') as any);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: expect.stringContaining('session data') });
  });

  it('deletes athlete when no session data', async () => {
    mockPrisma.athlete.findUnique.mockResolvedValue({
      id: 1, userId: 'u1', _count: { sessionData: 0 },
    });
    mockPrisma.$transaction.mockResolvedValue([]);
    const req = makeRequest('http://localhost/api/admin/athletes/1', 'DELETE');
    const res = await DELETE(req, makeParams('1') as any);
    expect(res.status).toBe(200);
    expect(mockPrisma.$transaction).toHaveBeenCalled();
  });
});
