import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";

// PUT /api/coach/condition/[id]/seen
// Coach marks a condition report as seen. Creates a CONDITION_SEEN notification for the athlete.
export async function PUT(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) return NextResponse.json({ error: "Not a coach" }, { status: 403 });

  const { id } = await params;
  const conditionId = Number(id);

  // Verify condition belongs to one of this coach's athletes
  const condition = await prisma.athleteCondition.findFirst({
    where: {
      id: conditionId,
      athlete: { coachId: coach.id },
    },
    include: {
      athlete: { include: { user: true } },
    },
  });
  if (!condition) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.athleteCondition.update({
    where: { id: conditionId },
    data: { seenByCoach: true },
  });

  // Notify the athlete their coach has seen the report
  await prisma.notification.create({
    data: {
      userId: condition.athlete.userId,
      type: "CONDITION_SEEN",
      message: "Your coach has reviewed your condition report.",
      link: "/dashboard",
    },
  });

  return NextResponse.json({ condition: updated });
}
