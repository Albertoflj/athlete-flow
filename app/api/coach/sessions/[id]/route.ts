import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const sessionId = Number(id);
  if (isNaN(sessionId)) return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });

  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: authSession.user.id } });
  if (!coach) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const trainingSession = await prisma.trainingSession.findUnique({
    where: { id: sessionId },
    include: {
      group: true,
      athleteData: {
        include: {
          athlete: {
            include: {
              user: { select: { name: true } },
              group: { select: { ageCategory: true } },
            },
          },
        },
      },
    },
  });

  if (!trainingSession) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (trainingSession.group.coachId !== coach.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const session = {
    id: trainingSession.id,
    type: trainingSession.type,
    date: trainingSession.date.toISOString(),
    duration: trainingSession.duration,
    temperature: trainingSession.temperature,
    weatherCondition: trainingSession.weatherCondition,
    notes: trainingSession.notes,
    context: trainingSession.context,
    staffConclusions: trainingSession.staffConclusions,
    avgCardioLoad: trainingSession.avgCardioLoad,
    avgMuscleLoad: trainingSession.avgMuscleLoad,
    avgHrPercent: trainingSession.avgHrPercent,
    avgDistance: trainingSession.avgDistance,
    group: {
      id: trainingSession.group.id,
      name: trainingSession.group.name,
      ageCategory: trainingSession.group.ageCategory,
    },
    athleteData: trainingSession.athleteData.map((ad) => ({
      id: ad.id,
      athleteId: ad.athleteId,
      athleteName: ad.athlete.user.name,
      ageCategory: ad.athlete.group?.ageCategory ?? null,
      hrAvg: ad.hrAvg,
      hrMax: ad.hrMax,
      distance: ad.distance,
      sprintCount: ad.sprintCount,
      maxSpeed: ad.maxSpeed,
      cardioLoad: ad.cardioLoad,
      muscleLoad: ad.muscleLoad,
      vo2max: ad.vo2max,
      avgBodyTemp: ad.avgBodyTemp,
      alertLevel: ad.alertLevel,
      conclusion: ad.conclusion,
    })),
  };

  return NextResponse.json({ session });
}
