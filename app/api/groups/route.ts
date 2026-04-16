import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { headers } from "next/headers";

export async function GET() {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) {
    return NextResponse.json({ groups: [] });
  }

  const [groups, athletes] = await Promise.all([
    prisma.group.findMany({
      where: { coachId: coach.id },
      include: {
        _count: { select: { athletes: true } },
        sessions: {
          orderBy: { date: "desc" },
          take: 1,
          select: { date: true, type: true },
        },
      },
      orderBy: { ageCategory: "asc" },
    }),
    prisma.athlete.findMany({
      where: { group: { coachId: coach.id } },
      select: {
        groupId: true,
        sessionData: {
          orderBy: { session: { date: "desc" } },
          take: 1,
          select: { alertLevel: true },
        },
      },
    }),
  ]);

  // Build per-group alert counts from the most recent session data per athlete
  const alertCountByGroup = new Map<number, { atRisk: number; critical: number }>();
  for (const a of athletes) {
    if (!a.groupId) continue;
    const level = a.sessionData[0]?.alertLevel;
    if (level === "CRITICAL" || level === "SYSTEMIC_ALERT") {
      const current = alertCountByGroup.get(a.groupId) ?? { atRisk: 0, critical: 0 };
      current.atRisk += 1;
      if (level === "CRITICAL") current.critical += 1;
      alertCountByGroup.set(a.groupId, current);
    }
  }

  return NextResponse.json({
    groups: groups.map((g) => ({
      ...g,
      alertCounts: alertCountByGroup.get(g.id) ?? { atRisk: 0, critical: 0 },
    })),
  });
}
