import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import prisma from "@/lib/prisma";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const groups = await prisma.group.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { athletes: true } },
      coach: { include: { user: { select: { name: true, email: true } } } },
    },
  });

  return NextResponse.json({
    groups: groups.map((g) => ({
      id: g.id,
      name: g.name,
      ageCategory: g.ageCategory,
      sport: g.sport,
      description: g.description,
      athleteCount: g._count.athletes,
      coach: { id: g.coachId, name: g.coach.user.name, email: g.coach.user.email },
    })),
  });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const body = await req.json();
  const { name, ageCategory, sport, coachId, description } = body;

  if (!name || !ageCategory || !coachId) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const coach = await prisma.coach.findUnique({ where: { id: Number(coachId) } });
  if (!coach) {
    return NextResponse.json({ error: "Coach not found" }, { status: 404 });
  }

  const group = await prisma.group.create({
    data: {
      name,
      ageCategory,
      sport: sport || "Football",
      coachId: Number(coachId),
      description: description || null,
    },
  });

  return NextResponse.json({ success: true, groupId: group.id });
}
