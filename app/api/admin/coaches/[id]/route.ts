import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import prisma from "@/lib/prisma";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await params;
  const coachId = Number(id);
  const { firstName, lastName } = await req.json();

  const coach = await prisma.coach.findUnique({ where: { id: coachId } });
  if (!coach) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.user.update({
    where: { id: coach.userId },
    data: {
      firstName: firstName ?? undefined,
      lastName: lastName ?? undefined,
      name: firstName && lastName ? `${firstName} ${lastName}` : undefined,
    },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await params;
  const coachId = Number(id);

  const coach = await prisma.coach.findUnique({
    where: { id: coachId },
    include: { _count: { select: { athletes: true } } },
  });
  if (!coach) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (coach._count.athletes > 0) {
    return NextResponse.json({ error: "Cannot delete coach with athletes. Reassign athletes first." }, { status: 409 });
  }

  await prisma.$transaction([
    prisma.group.deleteMany({ where: { coachId } }),
    prisma.coach.delete({ where: { id: coachId } }),
    prisma.account.deleteMany({ where: { userId: coach.userId } }),
    prisma.user.delete({ where: { id: coach.userId } }),
  ]);

  return NextResponse.json({ success: true });
}
