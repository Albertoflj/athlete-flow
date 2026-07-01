import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { headers } from 'next/headers';
import { setTraining, clearTraining } from '@/lib/presence';

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: { athleteId?: unknown; status?: unknown; sessionId?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid json' }, { status: 400 });
  }

  const athleteId = Number(body.athleteId);
  if (!Number.isFinite(athleteId)) {
    return NextResponse.json({ error: 'athleteId required' }, { status: 400 });
  }

  const status = body.status;
  if (status !== 'training' && status !== 'idle') {
    return NextResponse.json({ error: 'status must be "training" or "idle"' }, { status: 400 });
  }

  const sessionId = typeof body.sessionId === 'string' ? body.sessionId : null;

  // Caller must be the athlete themselves or their coach.
  const allowed = await prisma.athlete.findFirst({
    where: {
      id: athleteId,
      OR: [{ userId: session.user.id }, { coach: { userId: session.user.id } }],
    },
    select: { id: true },
  });
  if (!allowed) return NextResponse.json({ error: 'forbidden' }, { status: 403 });

  if (status === 'training') {
    setTraining(athleteId, sessionId);
  } else {
    clearTraining(athleteId);
  }

  return NextResponse.json({ ok: true });
}
