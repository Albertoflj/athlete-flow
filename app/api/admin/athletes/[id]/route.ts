import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import prisma from "@/lib/prisma";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await params;
  const athleteId = Number(id);
  const body = await req.json();
  const { firstName, lastName, coachId, groupId, ageCategory } = body;

  const athlete = await prisma.athlete.findUnique({ where: { id: athleteId } });
  if (!athlete) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (groupId && coachId) {
    const group = await prisma.group.findUnique({ where: { id: Number(groupId) } });
    if (!group || group.coachId !== Number(coachId)) {
      return NextResponse.json({ error: "Group does not belong to this coach" }, { status: 400 });
    }
  }

  await prisma.$transaction([
    prisma.user.update({
      where: { id: athlete.userId },
      data: {
        firstName: firstName ?? undefined,
        lastName: lastName ?? undefined,
        name: firstName && lastName ? `${firstName} ${lastName}` : undefined,
      },
    }),
    prisma.athlete.update({
      where: { id: athleteId },
      data: {
        coachId: coachId !== undefined ? (coachId ? Number(coachId) : null) : undefined,
        groupId: groupId !== undefined ? (groupId ? Number(groupId) : null) : undefined,
        ageCategory: ageCategory !== undefined ? (ageCategory || null) : undefined,
      },
    }),
  ]);

  return NextResponse.json({ success: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await params;
  const athleteId = Number(id);

  const athlete = await prisma.athlete.findUnique({
    where: { id: athleteId },
    include: { _count: { select: { sessionData: true } } },
  });
  if (!athlete) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (athlete._count.sessionData > 0) {
    return NextResponse.json({ error: "Cannot delete athlete with session data" }, { status: 409 });
  }

  await prisma.$transaction([
    prisma.athleteCondition.deleteMany({ where: { athleteId } }),
    prisma.athleteMeasurement.deleteMany({ where: { athleteId } }),
    prisma.nutritionRecommendation.deleteMany({ where: { athleteId } }),
    prisma.athlete.delete({ where: { id: athleteId } }),
    prisma.account.deleteMany({ where: { userId: athlete.userId } }),
    prisma.user.delete({ where: { id: athlete.userId } }),
  ]);

  return NextResponse.json({ success: true });
}
