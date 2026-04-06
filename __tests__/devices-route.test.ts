import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock Prisma before importing anything that uses it
vi.mock('@/lib/prisma', () => ({
  default: {
    athlete: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

// Mock auth
vi.mock('@/lib/auth', () => ({
  auth: {
    api: {
      getSession: vi.fn(),
    },
  },
}));

// Mock next/headers
vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
}));

import prisma from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { GET, PUT } from '@/app/api/athlete/devices/route';
import { NextRequest } from 'next/server';

const mockPrisma = prisma as {
  athlete: {
    findFirst: ReturnType<typeof vi.fn>;
    findUnique: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
};
const mockAuth = auth as { api: { getSession: ReturnType<typeof vi.fn> } };

function makeRequest(url: string, options?: RequestInit) {
  return new NextRequest(url, options);
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/athlete/devices', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);

    const req = makeRequest('http://localhost/api/athlete/devices');
    const res = await GET(req);

    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.error).toBe('Unauthorized');
  });

  it('returns 404 when athlete not found', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findUnique.mockResolvedValue(null);

    const req = makeRequest('http://localhost/api/athlete/devices');
    const res = await GET(req);

    expect(res.status).toBe(404);
    const body = await res.json();
    expect(body.error).toBe('Athlete not found');
  });

  it('returns device config when athlete found by own userId', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findUnique.mockResolvedValue({
      id: 1,
      esp32Port: '/dev/cu.ESP32-1',
      polarDeviceId: 'AA:BB:CC:DD',
    });

    const req = makeRequest('http://localhost/api/athlete/devices');
    const res = await GET(req);

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.esp32Port).toBe('/dev/cu.ESP32-1');
    expect(body.polarDeviceId).toBe('AA:BB:CC:DD');
  });

  it('uses findFirst when athleteId query param supplied', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.athlete.findFirst.mockResolvedValue({
      id: 5,
      esp32Port: null,
      polarDeviceId: 'XX:YY',
    });

    const req = makeRequest('http://localhost/api/athlete/devices?athleteId=5');
    const res = await GET(req);

    expect(mockPrisma.athlete.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ id: 5 }) }),
    );
    expect(res.status).toBe(200);
  });
});

describe('PUT /api/athlete/devices', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);

    const req = makeRequest('http://localhost/api/athlete/devices', {
      method: 'PUT',
      body: JSON.stringify({ esp32Port: '/dev/cu.ESP32-1' }),
    });
    const res = await PUT(req);

    expect(res.status).toBe(401);
  });

  it('returns 404 when athlete not found', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findUnique.mockResolvedValue(null);

    const req = makeRequest('http://localhost/api/athlete/devices', {
      method: 'PUT',
      body: JSON.stringify({ esp32Port: '/dev/cu.ESP32-1' }),
    });
    const res = await PUT(req);

    expect(res.status).toBe(404);
  });

  it('updates only esp32Port when only that field provided', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findUnique.mockResolvedValue({ id: 1, esp32Port: null, polarDeviceId: null });
    mockPrisma.athlete.update.mockResolvedValue({ esp32Port: '/dev/cu.ESP32-1', polarDeviceId: null });

    const req = makeRequest('http://localhost/api/athlete/devices', {
      method: 'PUT',
      body: JSON.stringify({ esp32Port: '/dev/cu.ESP32-1' }),
    });
    const res = await PUT(req);

    expect(mockPrisma.athlete.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { esp32Port: '/dev/cu.ESP32-1' },
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.esp32Port).toBe('/dev/cu.ESP32-1');
  });

  it('updates only polarDeviceId when only that field provided', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findUnique.mockResolvedValue({ id: 1, esp32Port: null, polarDeviceId: null });
    mockPrisma.athlete.update.mockResolvedValue({ esp32Port: null, polarDeviceId: 'AA:BB:CC' });

    const req = makeRequest('http://localhost/api/athlete/devices', {
      method: 'PUT',
      body: JSON.stringify({ polarDeviceId: 'AA:BB:CC' }),
    });
    const res = await PUT(req);

    expect(mockPrisma.athlete.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { polarDeviceId: 'AA:BB:CC' },
      }),
    );
    expect(res.status).toBe(200);
  });

  it('updates both fields when both provided', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.athlete.findUnique.mockResolvedValue({ id: 1, esp32Port: null, polarDeviceId: null });
    mockPrisma.athlete.update.mockResolvedValue({
      esp32Port: '/dev/cu.ESP32-2',
      polarDeviceId: 'DD:EE:FF',
    });

    const req = makeRequest('http://localhost/api/athlete/devices', {
      method: 'PUT',
      body: JSON.stringify({ esp32Port: '/dev/cu.ESP32-2', polarDeviceId: 'DD:EE:FF' }),
    });
    const res = await PUT(req);

    expect(mockPrisma.athlete.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { esp32Port: '/dev/cu.ESP32-2', polarDeviceId: 'DD:EE:FF' },
      }),
    );
    expect(res.status).toBe(200);
  });
});
