import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const athletes = await prisma.athlete.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, createdAt: true } },
      coach: { include: { user: { select: { name: true } } } },
      group: { select: { id: true, name: true, ageCategory: true } },
    },
  });

  return NextResponse.json({
    athletes: athletes.map((a) => ({
      id: a.id,
      userId: a.userId,
      name: a.user.name,
      email: a.user.email,
      createdAt: a.user.createdAt,
      coachName: a.coach?.user.name ?? null,
      group: a.group ? { id: a.group.id, name: a.group.name, ageCategory: a.group.ageCategory } : null,
      ageCategory: a.ageCategory,
    })),
  });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const body = await req.json();
  const { firstName, lastName, email, password, coachId, groupId, ageCategory } = body;

  if (!firstName || !lastName || !email || !password) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Email already in use" }, { status: 409 });
  }

  // Verify group belongs to the given coach
  if (groupId && coachId) {
    const group = await prisma.group.findUnique({ where: { id: Number(groupId) } });
    if (!group || group.coachId !== Number(coachId)) {
      return NextResponse.json({ error: "Group does not belong to this coach" }, { status: 400 });
    }
  }

  const hash = await bcrypt.hash(password, 12);
  const now = new Date();

  const user = await prisma.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email,
        firstName,
        lastName,
        name: `${firstName} ${lastName}`,
        role: "ATHLETE",
        emailVerified: true,
      },
    });

    await tx.account.create({
      data: {
        id: crypto.randomUUID(),
        accountId: newUser.id,
        providerId: "credential",
        userId: newUser.id,
        password: hash,
        createdAt: now,
        updatedAt: now,
      },
    });

    await tx.athlete.create({
      data: {
        userId: newUser.id,
        coachId: coachId ? Number(coachId) : null,
        groupId: groupId ? Number(groupId) : null,
        ageCategory: ageCategory ?? null,
      },
    });

    return newUser;
  });

  return NextResponse.json({ success: true, userId: user.id, name: user.name });
}
