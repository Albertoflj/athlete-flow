import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";

export async function GET() {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) return NextResponse.json({ sessions: [] });

  const sessions = await prisma.trainingSession.findMany({
    where: { group: { coachId: coach.id } },
    orderBy: { date: "desc" },
    take: 5,
    select: {
      id: true,
      date: true,
      type: true,
      _count: { select: { athleteData: true } },
      group: { select: { id: true, name: true, ageCategory: true } },
    },
  });

  return NextResponse.json({
    sessions: sessions.map((s) => ({
      id:           s.id,
      date:         s.date.toISOString(),
      type:         s.type,
      athleteCount: s._count.athleteData,
      group:        s.group,
    })),
  });
}
