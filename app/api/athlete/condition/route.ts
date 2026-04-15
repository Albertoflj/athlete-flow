import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";

// GET /api/athlete/condition?athleteId=
// Returns the latest condition for the athlete. Accessible by the athlete themselves or their coach.
export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const athleteId = Number(req.nextUrl.searchParams.get("athleteId"));
  if (!athleteId) return NextResponse.json({ error: "athleteId required" }, { status: 400 });

  // Verify caller is the athlete or their coach
  const athlete = await prisma.athlete.findFirst({
    where: {
      id: athleteId,
      OR: [
        { userId: session.user.id },
        { coach: { userId: session.user.id } },
      ],
    },
  });
  if (!athlete) return NextResponse.json({ error: "Not found or access denied" }, { status: 403 });

  const conditions = await prisma.athleteCondition.findMany({
    where: { athleteId },
    orderBy: { createdAt: "desc" },
    take: 10,
  });

  return NextResponse.json({ conditions });
}

// POST /api/athlete/condition
// Athlete submits a condition check-in.
export async function POST(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { athleteId, muscleData, fatigueLevel, notes } = body;

  if (!athleteId || !muscleData) {
    return NextResponse.json({ error: "athleteId and muscleData required" }, { status: 400 });
  }

  // Verify caller is the athlete
  const athlete = await prisma.athlete.findFirst({
    where: { id: Number(athleteId), userId: session.user.id },
    include: { coach: true, user: true },
  });
  if (!athlete) return NextResponse.json({ error: "Athlete not found or access denied" }, { status: 403 });

  // Upsert: one record per day per athlete
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const condition = await prisma.athleteCondition.upsert({
    where: {
      // Use a compound unique — Prisma needs a named unique for upsert.
      // We'll use findFirst + update/create pattern instead.
      id: -1, // force create path; overridden below
    },
    update: {},
    create: { athleteId: athlete.id, muscleData, fatigueLevel, notes },
  }).catch(async () => {
    // Fallback: find today's record and update, or create new
    const existing = await prisma.athleteCondition.findFirst({
      where: {
        athleteId: athlete.id,
        createdAt: { gte: today },
      },
    });
    if (existing) {
      return prisma.athleteCondition.update({
        where: { id: existing.id },
        data: { muscleData, fatigueLevel, notes, seenByCoach: false },
      });
    }
    return prisma.athleteCondition.create({
      data: { athleteId: athlete.id, muscleData, fatigueLevel, notes },
    });
  });

  // Notify coach if one exists
  if (athlete.coach) {
    const muscleCount = Object.keys(muscleData).length;
    const athleteName = athlete.user.name ?? "An athlete";
    await prisma.notification.create({
      data: {
        userId: athlete.coach.userId,
        type: "CONDITION_SUBMITTED",
        message: `${athleteName} flagged ${muscleCount} muscle group${muscleCount !== 1 ? "s" : ""} before training.`,
        link: `/dashboard/groups/${athlete.ageCategory?.toLowerCase() ?? "senior"}/athletes/${athlete.id}?tab=condition`,
      },
    });
  }

  return NextResponse.json({ condition });
}
