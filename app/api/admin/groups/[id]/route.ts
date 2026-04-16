import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import prisma from "@/lib/prisma";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await params;
  const groupId = Number(id);
  const { name, sport, description, coachId } = await req.json();

  const group = await prisma.group.findUnique({ where: { id: groupId } });
  if (!group) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (coachId) {
    const coach = await prisma.coach.findUnique({ where: { id: Number(coachId) } });
    if (!coach) return NextResponse.json({ error: "Coach not found" }, { status: 404 });
  }

  await prisma.group.update({
    where: { id: groupId },
    data: {
      name: name ?? undefined,
      sport: sport ?? undefined,
      description: description !== undefined ? (description || null) : undefined,
      coachId: coachId ? Number(coachId) : undefined,
    },
  });

  return NextResponse.json({ success: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { error } = await requireAdmin();
  if (error) return error;

  const { id } = await params;
  const groupId = Number(id);

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: { _count: { select: { athletes: true } } },
  });
  if (!group) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (group._count.athletes > 0) {
    return NextResponse.json({ error: "Cannot delete group with athletes. Remove athletes first." }, { status: 409 });
  }

  await prisma.group.delete({ where: { id: groupId } });

  return NextResponse.json({ success: true });
}
