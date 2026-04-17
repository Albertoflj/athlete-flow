import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('bcryptjs', () => ({
  default: { hash: vi.fn().mockResolvedValue('hashed') },
}));

vi.mock('@/lib/prisma', () => ({
  default: {
    coach: { findMany: vi.fn(), findUnique: vi.fn(), delete: vi.fn() },
    user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
    group: { deleteMany: vi.fn() },
    account: { create: vi.fn(), deleteMany: vi.fn() },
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
import { GET, POST } from '@/app/api/admin/coaches/route';
import { PATCH, DELETE } from '@/app/api/admin/coaches/[id]/route';
import { NextRequest } from 'next/server';

const mockPrisma = prisma as any;
const mockRequireAdmin = requireAdmin as any;

function makeRequest(url: string, method: string, body?: object) {
  return new NextRequest(url, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

beforeEach(() => {
  vi.clearAllMocks();
  mockRequireAdmin.mockResolvedValue({ error: null, session: { user: { id: 'admin-1' } } });
});

// ─── GET /api/admin/coaches ───────────────────────────────────────────────────

describe('GET /api/admin/coaches', () => {
  it('returns 401 when not admin', async () => {
    mockRequireAdmin.mockResolvedValue({
      error: { status: 401, json: () => ({ error: 'Unauthorized' }) },
      session: null,
    });
    // requireAdmin returns the error response directly — simulate it
    mockRequireAdmin.mockResolvedValueOnce({
      error: new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
      session: null,
    });
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('returns list of coaches', async () => {
    mockPrisma.coach.findMany.mockResolvedValue([
      {
        id: 1,
        userId: 'u1',
        user: { id: 'u1', name: 'Ion Antrenor', email: 'coach@test.com', createdAt: new Date() },
        _count: { athletes: 5, groups: 2 },
      },
    ]);
    const res = await GET();
    expect(res.status).toBe(200);
    const { coaches } = await res.json();
    expect(coaches).toHaveLength(1);
    expect(coaches[0].name).toBe('Ion Antrenor');
    expect(coaches[0].athleteCount).toBe(5);
  });
});

// ─── POST /api/admin/coaches ──────────────────────────────────────────────────

describe('POST /api/admin/coaches', () => {
  it('returns 400 when required fields missing', async () => {
    const req = makeRequest('http://localhost/api/admin/coaches', 'POST', { firstName: 'Ion' });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 409 when email already in use', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ id: 'existing' });
    const req = makeRequest('http://localhost/api/admin/coaches', 'POST', {
      firstName: 'Ion', lastName: 'Pop', email: 'taken@test.com', password: 'pass',
    });
    const res = await POST(req);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: 'Email already in use' });
  });

  it('creates coach and returns userId + name', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.$transaction.mockResolvedValue({ id: 'new-user', name: 'Ion Pop' });
    const req = makeRequest('http://localhost/api/admin/coaches', 'POST', {
      firstName: 'Ion', lastName: 'Pop', email: 'new@test.com', password: 'Secret123',
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.name).toBe('Ion Pop');
  });
});

// ─── PATCH /api/admin/coaches/[id] ───────────────────────────────────────────

describe('PATCH /api/admin/coaches/[id]', () => {
  it('returns 404 when coach not found', async () => {
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/admin/coaches/99', 'PATCH', { firstName: 'A', lastName: 'B' });
    const res = await PATCH(req, makeParams('99') as any);
    expect(res.status).toBe(404);
  });

  it('updates user name and returns success', async () => {
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 1, userId: 'u1' });
    mockPrisma.user.update.mockResolvedValue({});
    const req = makeRequest('http://localhost/api/admin/coaches/1', 'PATCH', { firstName: 'Maria', lastName: 'Pop' });
    const res = await PATCH(req, makeParams('1') as any);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true });
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'u1' },
        data: expect.objectContaining({ name: 'Maria Pop' }),
      }),
    );
  });
});

// ─── DELETE /api/admin/coaches/[id] ──────────────────────────────────────────

describe('DELETE /api/admin/coaches/[id]', () => {
  it('returns 404 when coach not found', async () => {
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const req = makeRequest('http://localhost/api/admin/coaches/99', 'DELETE');
    const res = await DELETE(req, makeParams('99') as any);
    expect(res.status).toBe(404);
  });

  it('returns 409 when coach has athletes', async () => {
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 1, userId: 'u1', _count: { athletes: 3 } });
    const req = makeRequest('http://localhost/api/admin/coaches/1', 'DELETE');
    const res = await DELETE(req, makeParams('1') as any);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: expect.stringContaining('athletes') });
  });

  it('deletes coach when no athletes', async () => {
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 1, userId: 'u1', _count: { athletes: 0 } });
    mockPrisma.$transaction.mockResolvedValue([]);
    const req = makeRequest('http://localhost/api/admin/coaches/1', 'DELETE');
    const res = await DELETE(req, makeParams('1') as any);
    expect(res.status).toBe(200);
    expect(mockPrisma.$transaction).toHaveBeenCalled();
  });
});
