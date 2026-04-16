import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import prisma from "@/lib/prisma";
import bcrypt from "bcryptjs";

export async function GET() {
  const { error } = await requireAdmin();
  if (error) return error;

  const coaches = await prisma.coach.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, createdAt: true } },
      _count: { select: { athletes: true, groups: true } },
    },
  });

  return NextResponse.json({
    coaches: coaches.map((c) => ({
      id: c.id,
      userId: c.userId,
      name: c.user.name,
      email: c.user.email,
      createdAt: c.user.createdAt,
      athleteCount: c._count.athletes,
      groupCount: c._count.groups,
    })),
  });
}

export async function POST(req: NextRequest) {
  const { error } = await requireAdmin();
  if (error) return error;

  const body = await req.json();
  const { firstName, lastName, email, password } = body;

  if (!firstName || !lastName || !email || !password) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return NextResponse.json({ error: "Email already in use" }, { status: 409 });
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
        role: "COACH",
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

    await tx.coach.create({ data: { userId: newUser.id } });

    return newUser;
  });

  return NextResponse.json({ success: true, userId: user.id, name: user.name });
}
