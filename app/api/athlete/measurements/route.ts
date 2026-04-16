import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";

export async function POST(req: NextRequest) {
  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const athlete = await prisma.athlete.findUnique({ where: { userId: authSession.user.id } });
  if (!athlete) return NextResponse.json({ error: "Athlete not found" }, { status: 404 });

  const body = await req.json();
  const {
    date,
    height,
    weight,
    fatPercent,
    fatMass,
    fatFreeMass,
    muscleMass,
    bmi,
    metabolicAge,
  } = body;

  const measurement = await prisma.athleteMeasurement.create({
    data: {
      athleteId: athlete.id,
      date: date ? new Date(date) : new Date(),
      height:      typeof height      === "number" ? height      : null,
      weight:      typeof weight      === "number" ? weight      : null,
      fatPercent:  typeof fatPercent  === "number" ? fatPercent  : null,
      fatMass:     typeof fatMass     === "number" ? fatMass     : null,
      fatFreeMass: typeof fatFreeMass === "number" ? fatFreeMass : null,
      muscleMass:  typeof muscleMass  === "number" ? muscleMass  : null,
      bmi:         typeof bmi         === "number" ? bmi         : null,
      metabolicAge: typeof metabolicAge === "number" ? metabolicAge : null,
    },
  });

  return NextResponse.json({ measurement });
}
