import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import prisma from "@/lib/prisma";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const [coachCount, athleteCount, groupCount, sessionCount] = await Promise.all([
    prisma.coach.count(),
    prisma.athlete.count(),
    prisma.group.count(),
    prisma.trainingSession.count(),
  ]);

  const recentCoaches = await prisma.coach.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    include: { user: { select: { name: true, email: true, createdAt: true } } },
  });

  const recentGroups = await prisma.group.findMany({
    take: 5,
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { athletes: true } },
      coach: { include: { user: { select: { name: true } } } },
    },
  });

  return NextResponse.json({
    counts: { coaches: coachCount, athletes: athleteCount, groups: groupCount, sessions: sessionCount },
    recentCoaches: recentCoaches.map((c) => ({
      id: c.id,
      name: c.user.name,
      email: c.user.email,
      createdAt: c.user.createdAt,
    })),
    recentGroups: recentGroups.map((g) => ({
      id: g.id,
      name: g.name,
      ageCategory: g.ageCategory,
      sport: g.sport,
      athleteCount: g._count.athletes,
      coachName: g.coach.user.name,
    })),
  });
}
