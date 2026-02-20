import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { headers } from "next/headers";

export async function GET() {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const athlete = await prisma.athlete.findUnique({
    where: { userId: session.user.id },
    include: {
      measurements: { orderBy: { date: "desc" }, take: 1 },
      sessionData: {
        orderBy: { session: { date: "asc" } },
        include: {
          session: { select: { date: true, type: true, duration: true } },
        },
      },
    },
  });

  if (!athlete) return NextResponse.json({ error: "Athlete not found" }, { status: 404 });

  return NextResponse.json({ athlete });
}
