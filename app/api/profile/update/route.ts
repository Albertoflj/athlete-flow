import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { Role, Gender } from "@/generated/prisma/enums";
import { headers } from "next/headers";

export async function PUT(request: Request) {
  try {
    const headersList = await headers();
    const session = await auth.api.getSession({ headers: headersList });

    if (!session?.user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    if (session.user.role === "UNDETERMINED") {
      return NextResponse.json(
        { error: "Please complete profile setup first" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const {
      firstName,
      lastName,
      phone,
      dateOfBirth,
      gender,
      height,
      weight,
      position,
      specialization,
    } = body;

    const userId = session.user.id;
    const userRole = session.user.role;

    let parsedDateOfBirth: Date | null | undefined = undefined;
    if (dateOfBirth !== undefined) {
      if (dateOfBirth === null || dateOfBirth === '') {
        parsedDateOfBirth = null;
      } else if (typeof dateOfBirth === 'string') {
        parsedDateOfBirth = new Date(dateOfBirth);
      } else if (dateOfBirth instanceof Date) {
        parsedDateOfBirth = dateOfBirth;
      }
    }

    await prisma.$transaction(async (tx) => {
      const updateData: {
        firstName?: string | null;
        lastName?: string | null;
        name?: string | null;
        phone?: string | null;
        dateOfBirth?: Date | null;
        gender?: Gender | null;
      } = {};

      if (firstName !== undefined) updateData.firstName = firstName || null;
      if (lastName !== undefined) updateData.lastName = lastName || null;
      if (firstName !== undefined || lastName !== undefined) {
        updateData.name = [firstName, lastName].filter(Boolean).join(' ') || null;
      }
      if (phone !== undefined) updateData.phone = phone || null;
      if (parsedDateOfBirth !== undefined) updateData.dateOfBirth = parsedDateOfBirth;
      if (gender !== undefined) updateData.gender = gender ? (gender as Gender) : null;

      await tx.user.update({
        where: { id: userId },
        data: updateData,
      });

      if (userRole === "ATHLETE") {
        await tx.athlete.upsert({
          where: { userId },
          create: {
            userId,
            height: height !== undefined ? (height ? parseFloat(height) : null) : undefined,
            weight: weight !== undefined ? (weight ? parseFloat(weight) : null) : undefined,
            position: position !== undefined ? (position || null) : undefined,
          },
          update: {
            ...(height !== undefined && { height: height ? parseFloat(height) : null }),
            ...(weight !== undefined && { weight: weight ? parseFloat(weight) : null }),
            ...(position !== undefined && { position: position || null }),
          },
        });
      } else if (userRole === "COACH") {
        await tx.coach.upsert({
          where: { userId },
          create: {
            userId,
            specialization: specialization !== undefined ? (specialization || null) : undefined,
          },
          update: {
            ...(specialization !== undefined && { specialization: specialization || null }),
          },
        });
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to update profile",
      },
      { status: 500 }
    );
  }
}

