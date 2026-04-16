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

  const { durationMinutes, hrAvg, hrMax, avgBodyTemp } = computeSessionMetrics(
    hrReadings,
    tempReadings,
    startTime,
    endTime,
  );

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
    include: { athleteData: { select: { id: true } } },
  });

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
