import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { Role, Gender } from "@/generated/prisma/enums";
import { headers } from "next/headers";

export async function POST(request: Request) {
  try {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (session.user.role !== "UNDETERMINED") {
      return NextResponse.json(
        { error: "Profile already completed" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const {
      role,
      phone,
      dateOfBirth,
      gender,
      height,
      weight,
      position,
      specialization,
    } = body;

    if (!role || (role !== "ATHLETE" && role !== "COACH")) {
      return NextResponse.json(
        { error: "Invalid role. Must be ATHLETE or COACH" },
        { status: 400 }
      );
    }

    const userId = session.user.id;

    let parsedDateOfBirth: Date | undefined = undefined;
    if (dateOfBirth) {
      if (typeof dateOfBirth === 'string') {
        parsedDateOfBirth = new Date(dateOfBirth);
      } else if (dateOfBirth instanceof Date) {
        parsedDateOfBirth = dateOfBirth;
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          role: role as Role,
          phone: phone || undefined,
          dateOfBirth: parsedDateOfBirth,
          gender: gender ? (gender as Gender) : undefined,
        },
      });

      if (role === "ATHLETE") {
        await tx.athlete.upsert({
          where: { userId },
          create: {
            userId,
            height: height ? parseFloat(height) : undefined,
            weight: weight ? parseFloat(weight) : undefined,
            position: position || undefined,
          },
          update: {
            height: height ? parseFloat(height) : undefined,
            weight: weight ? parseFloat(weight) : undefined,
            position: position || undefined,
          },
        });
      } else if (role === "COACH") {
        await tx.coach.upsert({
          where: { userId },
          create: {
            userId,
            specialization: specialization || undefined,
          },
          update: {
            specialization: specialization || undefined,
          },
        });
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Profile setup error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to complete profile setup",
      },
      { status: 500 }
    );
  }
}

