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

  const groups = await prisma.group.findMany({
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
  });

  return NextResponse.json({ groups });
}
