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

    const userRole = (session.user as any).role;
    const isAdminCreatedAthlete = userRole === "ATHLETE";
    const isUndetermined = userRole === "UNDETERMINED";

    if (!isUndetermined && !isAdminCreatedAthlete) {
      return NextResponse.json(
        { error: "Profile already completed" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const {
      phone,
      dateOfBirth,
      gender,
      height,
      weight,
    } = body;

    // Admin-created athletes keep their ATHLETE role; UNDETERMINED users must pick
    const role = isAdminCreatedAthlete ? "ATHLETE" : body.role;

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
        const athlete = await tx.athlete.upsert({
          where: { userId },
          create: { userId },
          update: {},
        });

        if (height || weight) {
          await tx.athleteMeasurement.create({
            data: {
              athleteId: athlete.id,
              height: height ? parseFloat(height) : undefined,
              weight: weight ? parseFloat(weight) : undefined,
            },
          });
        }
      } else if (role === "COACH") {
        await tx.coach.upsert({
          where: { userId },
          create: { userId },
          update: {},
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

