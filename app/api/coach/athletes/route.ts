import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { randomUUID } from "crypto";
import { ageCategoryFromAge } from "@/lib/athlete-utils";

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) {
    return NextResponse.json({ error: "Not a coach" }, { status: 403 });
  }

  const groupIdParam = request.nextUrl.searchParams.get("groupId");
  const groupId = groupIdParam ? Number(groupIdParam) : null;

  const athletes = await prisma.athlete.findMany({
    where: {
      coachId: coach.id,
      ...(groupId ? { groupId } : {}),
    },
    include: { user: { select: { name: true, firstName: true, lastName: true } } },
    orderBy: { user: { name: "asc" } },
  });

  return NextResponse.json({
    athletes: athletes.map((a) => ({
      id: a.id,
      name:
        a.user.firstName && a.user.lastName
          ? `${a.user.firstName} ${a.user.lastName}`
          : (a.user.name ?? ""),
    })),
  });
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) {
    return NextResponse.json({ error: "Not a coach" }, { status: 403 });
  }

  const { firstName, lastName, age } = await request.json();
  if (!firstName || !lastName) {
    return NextResponse.json({ error: "First name and last name are required" }, { status: 400 });
  }

  const parsedAge = typeof age === "number" ? age : null;
  const ageCategory = parsedAge ? ageCategoryFromAge(parsedAge) : null;

  // Find or create the group for this age category
  let groupId: number | null = null;
  if (ageCategory) {
    let group = await prisma.group.findFirst({
      where: { coachId: coach.id, ageCategory },
    });
    if (!group) {
      group = await prisma.group.create({
        data: {
          name: ageCategory,
          ageCategory,
          coachId: coach.id,
        },
      });
    }
    groupId = group.id;
  }

  const email = `athlete-${randomUUID()}@placeholder.local`;

  const user = await prisma.user.create({
    data: {
      email,
      role: "ATHLETE",
      firstName,
      lastName,
      name: `${firstName} ${lastName}`,
    },
  });

  const athlete = await prisma.athlete.create({
    data: {
      userId: user.id,
      coachId: coach.id,
      age: parsedAge,
      ageCategory,
      groupId,
    },
  });

  return NextResponse.json({
    athlete: {
      id: athlete.id,
      name: `${firstName} ${lastName}`,
    },
  });
}
