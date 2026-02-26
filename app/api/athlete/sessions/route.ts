import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { headers } from 'next/headers';

type Reading = { time: number; value: number };

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json() as {
    athleteId: number;
    hrReadings: Reading[];
    tempReadings: Reading[];
    startTime: number;
    endTime: number;
  };

  const { athleteId, hrReadings, tempReadings, startTime, endTime } = body;

  // Verify the caller is the athlete themselves or their coach
  const athlete = await prisma.athlete.findFirst({
    where: {
      id: athleteId,
      OR: [
        { userId: session.user.id },
        { coach: { userId: session.user.id } },
      ],
    },
    select: { id: true, groupId: true },
  });
  if (!athlete) return NextResponse.json({ error: 'Athlete not found or access denied' }, { status: 403 });
  if (!athlete.groupId) return NextResponse.json({ error: 'Athlete has no group assigned' }, { status: 400 });

  const durationMs = endTime - startTime;
  const durationMinutes = Math.max(1, Math.round(durationMs / 60_000));

  const hrValues = hrReadings.map((r) => r.value);
  const hrAvg = mean(hrValues);
  const hrMax = hrValues.length > 0 ? Math.max(...hrValues) : null;
  const avgBodyTemp = mean(tempReadings.map((r) => r.value));

  const trainingSession = await prisma.trainingSession.create({
    data: {
      groupId: athlete.groupId,
      createdById: session.user.id,
      type: 'TRAINING',
      date: new Date(startTime),
      duration: durationMinutes,
      athleteData: {
        create: {
          athleteId: athlete.id,
          hrAvg,
          hrMax,
          avgBodyTemp,
        },
      },
    },
    select: { id: true },
  });

  return NextResponse.json({ sessionId: trainingSession.id });
}
