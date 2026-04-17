import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  default: {
    group: { findMany: vi.fn(), findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    coach: { findUnique: vi.fn() },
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
import { GET, POST } from '@/app/api/admin/groups/route';
import { PATCH, DELETE } from '@/app/api/admin/groups/[id]/route';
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

// ─── GET /api/admin/groups ────────────────────────────────────────────────────

describe('GET /api/admin/groups', () => {
  it('returns list of groups with coach info', async () => {
    mockPrisma.group.findMany.mockResolvedValue([
      {
        id: 1, name: 'U17 A', ageCategory: 'U17', sport: 'Football', description: null,
        coachId: 5,
        _count: { athletes: 10 },
        coach: { user: { name: 'Coach Ion', email: 'coach@test.com' } },
      },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    const { groups } = await res.json();
    expect(groups).toHaveLength(1);
    expect(groups[0].name).toBe('U17 A');
    expect(groups[0].athleteCount).toBe(10);
    expect(groups[0].coach.name).toBe('Coach Ion');
  });
});

// ─── POST /api/admin/groups ───────────────────────────────────────────────────

describe('POST /api/admin/groups', () => {
  it('returns 400 when required fields missing', async () => {
    const req = makeRequest('http://localhost/api/admin/groups', 'POST', { name: 'U15' });
    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'Missing required fields' });
  });

  it('returns 404 when coach not found', async () => {
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/admin/groups', 'POST', {
      name: 'U17 A', ageCategory: 'U17', coachId: 99,
    });
    const res = await POST(req);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'Coach not found' });
  });

  it('creates group and returns groupId', async () => {
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 1 });
    mockPrisma.group.create.mockResolvedValue({ id: 10, name: 'U17 A' });
    const req = makeRequest('http://localhost/api/admin/groups', 'POST', {
      name: 'U17 A', ageCategory: 'U17', coachId: 1, sport: 'Football',
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.groupId).toBe(10);
  });

  it('defaults sport to Football when omitted', async () => {
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 1 });
    mockPrisma.group.create.mockResolvedValue({ id: 5, name: 'U15 B' });
    const req = makeRequest('http://localhost/api/admin/groups', 'POST', {
      name: 'U15 B', ageCategory: 'U15', coachId: 1,
    });
    await POST(req);
    expect(mockPrisma.group.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ sport: 'Football' }),
      }),
    );
  });
});

// ─── PATCH /api/admin/groups/[id] ────────────────────────────────────────────

describe('PATCH /api/admin/groups/[id]', () => {
  it('returns 404 when group not found', async () => {
    mockPrisma.group.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/admin/groups/99', 'PATCH', { name: 'New' });
    const res = await PATCH(req, makeParams('99') as any);
    expect(res.status).toBe(404);
  });

  it('returns 404 when new coachId does not exist', async () => {
    mockPrisma.group.findUnique.mockResolvedValue({ id: 1, coachId: 5 });
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/admin/groups/1', 'PATCH', { coachId: 99 });
    const res = await PATCH(req, makeParams('1') as any);
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: 'Coach not found' });
  });

  it('updates group fields and returns success', async () => {
    mockPrisma.group.findUnique.mockResolvedValue({ id: 1, coachId: 5 });
    mockPrisma.group.update.mockResolvedValue({});
    const req = makeRequest('http://localhost/api/admin/groups/1', 'PATCH', {
      name: 'Updated Name', sport: 'Basketball',
    });
    const res = await PATCH(req, makeParams('1') as any);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true });
    expect(mockPrisma.group.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 1 },
        data: expect.objectContaining({ name: 'Updated Name', sport: 'Basketball' }),
      }),
    );
  });
});

// ─── DELETE /api/admin/groups/[id] ───────────────────────────────────────────

describe('DELETE /api/admin/groups/[id]', () => {
  it('returns 404 when group not found', async () => {
    mockPrisma.group.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/admin/groups/99', 'DELETE');
    const res = await DELETE(req, makeParams('99') as any);
    expect(res.status).toBe(404);
  });

  it('returns 409 when group has athletes', async () => {
    mockPrisma.group.findUnique.mockResolvedValue({ id: 1, _count: { athletes: 3 } });
    const req = makeRequest('http://localhost/api/admin/groups/1', 'DELETE');
    const res = await DELETE(req, makeParams('1') as any);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: expect.stringContaining('athletes') });
  });

  it('deletes group when empty', async () => {
    mockPrisma.group.findUnique.mockResolvedValue({ id: 1, _count: { athletes: 0 } });
    mockPrisma.group.delete.mockResolvedValue({});
    const req = makeRequest('http://localhost/api/admin/groups/1', 'DELETE');
    const res = await DELETE(req, makeParams('1') as any);
    expect(res.status).toBe(200);
    expect(mockPrisma.group.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });
});
