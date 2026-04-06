import { describe, it, expect, vi, beforeEach } from 'vitest';
import { normalizeName, athleteDisplayName } from '@/app/api/coach/body-composition/import/route';

// ── Pure helper tests (no mocks needed) ──────────────────────────────────────

describe('normalizeName', () => {
  it('lowercases input', () => {
    expect(normalizeName('ION POP')).toBe('ion pop');
  });

  it('strips diacritics', () => {
    expect(normalizeName('Ștefan Văcaru')).toBe('stefan vacaru');
  });

  it('collapses multiple spaces', () => {
    expect(normalizeName('Ion  Pop')).toBe('ion pop');
  });

  it('trims leading/trailing whitespace', () => {
    expect(normalizeName('  Ion Pop  ')).toBe('ion pop');
  });

  it('handles Romanian characters ă â î', () => {
    expect(normalizeName('Crăciun Mihai')).toBe('craciun mihai');
  });

  it('returns empty string for empty input', () => {
    expect(normalizeName('')).toBe('');
  });
});

describe('athleteDisplayName', () => {
  it('uses firstName + lastName when both present', () => {
    expect(athleteDisplayName({ name: 'Ion Pop', firstName: 'Ion', lastName: 'Pop' })).toBe('Ion Pop');
  });

  it('falls back to name when firstName missing', () => {
    expect(athleteDisplayName({ name: 'Ion Pop', firstName: null, lastName: 'Pop' })).toBe('Ion Pop');
  });

  it('falls back to name when lastName missing', () => {
    expect(athleteDisplayName({ name: 'Ion Pop', firstName: 'Ion', lastName: null })).toBe('Ion Pop');
  });

  it('returns empty string when name is null and no firstName/lastName', () => {
    expect(athleteDisplayName({ name: null, firstName: null, lastName: null })).toBe('');
  });

  it('prefers firstName + lastName over name field', () => {
    expect(athleteDisplayName({ name: 'Old Name', firstName: 'New', lastName: 'Name' })).toBe('New Name');
  });
});

// ── Route-level mocked tests ──────────────────────────────────────────────────

vi.mock('@/lib/prisma', () => ({
  default: {
    coach: { findUnique: vi.fn() },
    athlete: { findMany: vi.fn(), update: vi.fn() },
    athleteMeasurement: { create: vi.fn() },
    $transaction: vi.fn(),
  },
}));

vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: vi.fn() } },
}));

vi.mock('next/headers', () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
}));

vi.mock('@/lib/parse-tamita-pdf', () => ({
  parseTamitaPdf: vi.fn(),
}));

import prisma from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { parseTamitaPdf } from '@/lib/parse-tamita-pdf';
import { POST } from '@/app/api/coach/body-composition/import/route';
import { NextRequest } from 'next/server';

const mockPrisma = prisma as any;
const mockAuth = auth as any;
const mockParseTamita = parseTamitaPdf as ReturnType<typeof vi.fn>;

function makeFormRequest(files: { name: string; content: string }[], overrides?: object[]) {
  const formData = new FormData();
  for (const f of files) {
    formData.append('files[]', new Blob([f.content], { type: 'application/pdf' }), f.name);
  }
  if (overrides) {
    formData.append('overrides', JSON.stringify(overrides));
  }
  return new NextRequest('http://localhost/api/coach/body-composition/import', {
    method: 'POST',
    body: formData,
  });
}

beforeEach(() => vi.clearAllMocks());

describe('POST /api/coach/body-composition/import', () => {
  it('returns 401 when not authenticated', async () => {
    mockAuth.api.getSession.mockResolvedValue(null);
    const res = await POST(makeFormRequest([{ name: 'test.pdf', content: '' }]));
    expect(res.status).toBe(401);
  });

  it('returns 403 when user is not a coach', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'user-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue(null);
    const res = await POST(makeFormRequest([{ name: 'test.pdf', content: '' }]));
    expect(res.status).toBe(403);
  });

  it('returns 400 when no files provided', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    const res = await POST(makeFormRequest([]));
    expect(res.status).toBe(400);
  });

  it('returns needs_resolution when athlete unmatched and no overrides', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.athlete.findMany.mockResolvedValue([]);
    mockParseTamita.mockResolvedValue({
      name: 'Ion Pop', age: 17, heightCm: 180, weight: 70,
      fatPercent: 15, fatMass: 10, fatFreeMass: 60, muscleMass: null, bmi: 21, metabolicAge: null,
      measurementDate: new Date(),
    });

    const res = await POST(makeFormRequest([{ name: 'ion.pdf', content: 'pdf' }]));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('needs_resolution');
    expect(body.unmatched[0].parsedName).toBe('Ion Pop');
  });

  it('imports record when athlete matched by name', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.athlete.findMany.mockResolvedValue([
      { id: 5, user: { name: 'Ion Pop', firstName: 'Ion', lastName: 'Pop' } },
    ]);
    mockParseTamita.mockResolvedValue({
      name: 'Ion Pop', age: 17, heightCm: 180, weight: 70,
      fatPercent: 15, fatMass: 10, fatFreeMass: 60, muscleMass: null, bmi: 21, metabolicAge: null,
      measurementDate: new Date(),
    });
    mockPrisma.$transaction.mockResolvedValue([]);

    const res = await POST(makeFormRequest([{ name: 'ion.pdf', content: 'pdf' }]));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.imported).toBe(1);
    expect(body.skipped).toHaveLength(0);
  });

  it('skips file when parse throws an error', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.athlete.findMany.mockResolvedValue([]);
    mockParseTamita.mockRejectedValue(new Error('PDF does not contain extractable text'));

    const res = await POST(
      makeFormRequest(
        [{ name: 'bad.pdf', content: 'pdf' }],
        [{ filename: 'bad.pdf', athleteId: 5 }],
      ),
    );
    const body = await res.json();
    expect(body.skipped[0].reason).toContain('PDF does not contain extractable text');
  });

  it('matches athlete name in reversed order (Nume Prenume)', async () => {
    mockAuth.api.getSession.mockResolvedValue({ user: { id: 'coach-1' } });
    mockPrisma.coach.findUnique.mockResolvedValue({ id: 10 });
    mockPrisma.athlete.findMany.mockResolvedValue([
      { id: 7, user: { name: 'Ion Pop', firstName: 'Ion', lastName: 'Pop' } },
    ]);
    // PDF has name in "Lastname Firstname" order
    mockParseTamita.mockResolvedValue({
      name: 'Pop Ion', age: 17, heightCm: 180, weight: 70,
      fatPercent: 15, fatMass: 10, fatFreeMass: 60, muscleMass: null, bmi: 21, metabolicAge: null,
      measurementDate: new Date(),
    });
    mockPrisma.$transaction.mockResolvedValue([]);

    const res = await POST(makeFormRequest([{ name: 'pop.pdf', content: 'pdf' }]));
    const body = await res.json();
    expect(body.status).toBe('ok');
    expect(body.imported).toBe(1);
  });
});
