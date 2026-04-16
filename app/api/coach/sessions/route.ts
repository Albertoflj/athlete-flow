import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { computeAlertLevel } from "@/lib/alert-computation";

type AthleteMetrics = {
  athleteId: number;
  cardioLoad?: number | null;
  muscleLoad?: number | null;
  tlScore?: number | null;
  distance?: number | null;
  hrAvg?: number | null;
  hrMax?: number | null;
  hrv?: number | null;
  sprintCount?: number | null;
  maxSpeed?: number | null;
  vo2max?: number | null;
};

export async function POST(req: NextRequest) {
  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: authSession.user.id } });
  if (!coach) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const {
    groupId,
    type,
    date,
    duration,
    temperature,
    weatherCondition,
    notes,
    context,
    athletes,
  }: {
    groupId: number;
    type: string;
    date: string;
    duration: number;
    temperature?: number | null;
    weatherCondition?: string | null;
    notes?: string | null;
    context?: string | null;
    athletes: AthleteMetrics[];
  } = body;

  // Verify coach owns the group
  const group = await prisma.group.findFirst({ where: { id: groupId, coachId: coach.id } });
  if (!group) return NextResponse.json({ error: "Group not found or not yours" }, { status: 403 });

  if (!Array.isArray(athletes) || athletes.length === 0) {
    return NextResponse.json({ error: "At least one athlete is required" }, { status: 400 });
  }

  // Compute aggregate fields
  const loads = athletes.map((a) => a.cardioLoad).filter((v): v is number => v != null);
  const muscles = athletes.map((a) => a.muscleLoad).filter((v): v is number => v != null);
  const hrs = athletes.map((a) => a.hrAvg).filter((v): v is number => v != null);
  const dists = athletes.map((a) => a.distance).filter((v): v is number => v != null);

  const avg = (arr: number[]) => arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : null;

  const avgCardioLoad = avg(loads);
  const avgMuscleLoad = avg(muscles);
  const avgHrPercent  = avg(hrs);
  const avgDistance   = avg(dists);

  const trainingSession = await prisma.trainingSession.create({
    data: {
      groupId,
      createdById: authSession.user.id,
      type: type as any,
      date: new Date(date),
      duration: duration ?? 0,
      temperature: temperature ?? null,
      weatherCondition: weatherCondition as any ?? null,
      notes: notes ?? null,
      context: context ?? null,
      avgCardioLoad,
      avgMuscleLoad,
      avgHrPercent,
      avgDistance,
      athleteData: {
        create: athletes.map((a) => ({
          athleteId:   a.athleteId,
          cardioLoad:  a.cardioLoad  ?? null,
          muscleLoad:  a.muscleLoad  ?? null,
          tlScore:     a.tlScore     ?? null,
          distance:    a.distance    ?? null,
          hrAvg:       a.hrAvg       ?? null,
          hrMax:       a.hrMax       ?? null,
          hrv:         a.hrv         ?? null,
          sprintCount: a.sprintCount ?? null,
          maxSpeed:    a.maxSpeed    ?? null,
          vo2max:      a.vo2max      ?? null,
        })),
      },
    },
    include: { athleteData: { select: { id: true, athleteId: true } } },
  });

  // Compute and store alert levels for all athletes
  await Promise.all(
    trainingSession.athleteData.map(async (ad) => {
      const alertLevel = await computeAlertLevel(ad.athleteId);
      await prisma.athleteSessionData.update({
        where: { id: ad.id },
        data: { alertLevel },
      });
    }),
  );

  return NextResponse.json({ sessionId: trainingSession.id });
}
