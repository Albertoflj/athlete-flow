import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  default: {
    coach: { findUnique: vi.fn() },
    group: { findMany: vi.fn() },
  },
}));

vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: vi.fn() } },
}));

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
}));

// Mock ExcelJS to avoid actually building a workbook in tests
vi.mock('exceljs', () => {
  const mockWorksheet = {
    addRow: vi.fn().mockReturnValue({
      font: {},
      eachCell: vi.fn(),
      getCell: vi.fn().mockReturnValue({ value: null, fill: {}, font: {} }),
    }),
    mergeCells: vi.fn(),
    eachRow: vi.fn(),
    getColumn: vi.fn().mockReturnValue({ width: 10 }),
  };
  class MockWorkbook {
    creator = '';
    created: Date | null = null;
    addWorksheet = vi.fn().mockReturnValue(mockWorksheet);
    xlsx = { writeBuffer: vi.fn().mockResolvedValue(Buffer.from('fake-xlsx')) };
  }
  return { default: { Workbook: MockWorkbook } };
});

import prisma from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { GET } from '@/app/api/coach/sessions/export-template/route';
import { NextRequest } from 'next/server';

const mockPrisma = prisma as any;
const mockAuth = auth as any;

beforeEach(() => vi.clearAllMocks());

describe('GET /api/coach/sessions/export-template', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const res = await GET(new NextRequest('http://localhost/api/coach/sessions/export-template'));
    expect(res.status).toBe(401);
  });

  it('returns 403 when user is not a coach', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const res = await GET(new NextRequest('http://localhost/api/coach/sessions/export-template'));
    expect(res.status).toBe(403);
  });

  it('returns xlsx file for authenticated coach', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.group.findMany.mockResolvedValue([]);

    const res = await GET(new NextRequest('http://localhost/api/coach/sessions/export-template'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('spreadsheetml');
    expect(res.headers.get('Content-Disposition')).toContain('yoyo_template_');
  });

  it('returns xlsx for coach with multiple groups', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.group.findMany.mockResolvedValue([
      { id: 1, name: 'U17', ageCategory: 'U17', sport: 'Fotbal', athletes: [] },
      { id: 2, name: 'U19', ageCategory: 'U19', sport: 'Fotbal', athletes: [] },
    ]);

    const res = await GET(new NextRequest('http://localhost/api/coach/sessions/export-template'));
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toContain('spreadsheetml');
  });
});
