import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import prisma from '@/lib/prisma';
import { headers } from 'next/headers';
import { computeSessionMetrics } from '@/lib/session-utils';
import { computeAlertLevel } from '@/lib/alert-computation';

type Reading = { time: number; value: number };

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await request.json() as {
    athleteId: number;
    hrReadings: Reading[];
    tempReadings: Reading[];
    startTime: number;
    endTime: number;
    clientSessionId?: string;
  };

  const { athleteId, hrReadings, tempReadings, startTime, endTime } = body;
  const clientSessionId =
    typeof body.clientSessionId === 'string' && body.clientSessionId.length > 0
      ? body.clientSessionId
      : null;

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

  const { durationMinutes, hrAvg, hrMax, avgBodyTemp } = computeSessionMetrics(
    hrReadings,
    tempReadings,
    startTime,
    endTime,
  );

  const sessionFields = {
    groupId: athlete.groupId,
    createdById: session.user.id,
    type: 'TRAINING' as const,
    date: new Date(startTime),
    duration: durationMinutes,
  };
  const athleteMetrics = { hrAvg, hrMax, avgBodyTemp };

  // Idempotent update: a save with a clientSessionId that already exists overwrites
  // the existing session + its per-athlete data instead of creating a duplicate row.
  // Returns the existing sessionId. Used both for direct hits and the P2002 race.
  const updateExisting = async (sessionId: number) => {
    await prisma.trainingSession.update({
      where: { id: sessionId },
      data: sessionFields,
    });
    const alertLevel = await computeAlertLevel(athlete.id);
    await prisma.athleteSessionData.upsert({
      where: { sessionId_athleteId: { sessionId, athleteId: athlete.id } },
      create: { sessionId, athleteId: athlete.id, ...athleteMetrics, alertLevel },
      update: { ...athleteMetrics, alertLevel },
    });
    return NextResponse.json({ sessionId });
  };

  if (clientSessionId) {
    const existing = await prisma.trainingSession.findUnique({
      where: { clientSessionId },
      select: { id: true },
    });
    if (existing) {
      return updateExisting(existing.id);
    }
  }

  let trainingSession;
  try {
    trainingSession = await prisma.trainingSession.create({
      data: {
        ...sessionFields,
        clientSessionId,
        athleteData: {
          create: {
            athleteId: athlete.id,
            ...athleteMetrics,
          },
        },
      },
      include: { athleteData: { select: { id: true } } },
    });
  } catch (err) {
    // Concurrent save with the same clientSessionId won the race — converge on its row.
    if (clientSessionId && err instanceof Error && (err as { code?: string }).code === 'P2002') {
      const winner = await prisma.trainingSession.findUnique({
        where: { clientSessionId },
        select: { id: true },
      });
      if (winner) return updateExisting(winner.id);
    }
    throw err;
  }

  // Compute and store alert level based on load history
  const alertLevel = await computeAlertLevel(athlete.id);
  const sessionDataId = trainingSession.athleteData[0]?.id;
  if (sessionDataId) {
    await prisma.athleteSessionData.update({
      where: { id: sessionDataId },
      data: { alertLevel },
    });
  }

  return NextResponse.json({ sessionId: trainingSession.id });
}
