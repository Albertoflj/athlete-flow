import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";

// GET /api/coach/condition?athleteId=
// Coach fetches condition history for one of their athletes.
export async function GET(req: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) return NextResponse.json({ error: "Not a coach" }, { status: 403 });

  const athleteId = Number(req.nextUrl.searchParams.get("athleteId"));
  if (!athleteId) return NextResponse.json({ error: "athleteId required" }, { status: 400 });

  // Verify athlete belongs to this coach
  const athlete = await prisma.athlete.findFirst({
    where: { id: athleteId, coachId: coach.id },
  });
  if (!athlete) return NextResponse.json({ error: "Athlete not found" }, { status: 404 });

  const conditions = await prisma.athleteCondition.findMany({
    where: { athleteId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return NextResponse.json({ conditions });
}
