import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('bcryptjs', () => ({
  default: {
    compare: vi.fn(),
    hash: vi.fn(),
  },
}));

vi.mock('@/lib/prisma', () => ({
  default: {
    account: {
      findFirst: vi.fn(),
      update: vi.fn(),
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
import bcrypt from 'bcryptjs';
import { PATCH } from '@/app/api/auth/change-password/route';
import { NextRequest } from 'next/server';

const mockPrisma = prisma as any;
const mockAuth = auth as any;
const mockBcrypt = bcrypt as any;

function makeRequest(body: object) {
  return new NextRequest('http://localhost/api/auth/change-password', {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

beforeEach(() => vi.clearAllMocks());

describe('PATCH /api/auth/change-password', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const res = await PATCH(makeRequest({ currentPassword: 'old', newPassword: 'newpass1' }));
    expect(res.status).toBe(401);
  });

  it('returns 400 when currentPassword is missing', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    const res = await PATCH(makeRequest({ newPassword: 'newpass1' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'Missing fields' });
  });

  it('returns 400 when newPassword is missing', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    const res = await PATCH(makeRequest({ currentPassword: 'old' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 when newPassword is shorter than 8 characters', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    const res = await PATCH(makeRequest({ currentPassword: 'oldpass', newPassword: 'short' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'New password must be at least 8 characters' });
  });

  it('returns 400 when no credential account found', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.account.findFirst.mockResolvedValue(null);
    const res = await PATCH(makeRequest({ currentPassword: 'oldpass1', newPassword: 'newpass12' }));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: 'No password account found' });
  });

  it('returns 401 when current password is wrong', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.account.findFirst.mockResolvedValue({ id: 'acc-1', password: 'hashed' });
    mockBcrypt.compare.mockResolvedValue(false);
    const res = await PATCH(makeRequest({ currentPassword: 'wrongpass', newPassword: 'newpass12' }));
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: 'Current password is incorrect' });
  });

  it('returns 200 and updates password when all valid', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.account.findFirst.mockResolvedValue({ id: 'acc-1', password: 'hashed' });
    mockBcrypt.compare.mockResolvedValue(true);
    mockBcrypt.hash.mockResolvedValue('newhashed');
    mockPrisma.account.update.mockResolvedValue({});

    const res = await PATCH(makeRequest({ currentPassword: 'correctpass', newPassword: 'newpass12' }));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ success: true });
  });

  it('hashes the new password with 12 rounds', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.account.findFirst.mockResolvedValue({ id: 'acc-1', password: 'hashed' });
    mockBcrypt.compare.mockResolvedValue(true);
    mockBcrypt.hash.mockResolvedValue('newhashed');
    mockPrisma.account.update.mockResolvedValue({});

    await PATCH(makeRequest({ currentPassword: 'correctpass', newPassword: 'newpass12' }));

    expect(mockBcrypt.hash).toHaveBeenCalledWith('newpass12', 12);
  });

  it('updates account with new hash', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.account.findFirst.mockResolvedValue({ id: 'acc-1', password: 'hashed' });
    mockBcrypt.compare.mockResolvedValue(true);
    mockBcrypt.hash.mockResolvedValue('newhashed');
    mockPrisma.account.update.mockResolvedValue({});

    await PATCH(makeRequest({ currentPassword: 'correctpass', newPassword: 'newpass12' }));

    expect(mockPrisma.account.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'acc-1' },
        data: expect.objectContaining({ password: 'newhashed' }),
      }),
    );
  });

  it('looks up account by userId and providerId credential', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'specific-user' } });
    mockPrisma.account.findFirst.mockResolvedValue({ id: 'acc-1', password: 'hashed' });
    mockBcrypt.compare.mockResolvedValue(true);
    mockBcrypt.hash.mockResolvedValue('h');
    mockPrisma.account.update.mockResolvedValue({});

    await PATCH(makeRequest({ currentPassword: 'pass', newPassword: 'newpass12' }));

    expect(mockPrisma.account.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'specific-user', providerId: 'credential' },
      }),
    );
  });
});
