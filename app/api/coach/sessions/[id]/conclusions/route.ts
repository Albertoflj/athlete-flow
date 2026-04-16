import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const sessionId = Number(id);
  if (isNaN(sessionId)) return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });

  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: authSession.user.id } });
  if (!coach) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const trainingSession = await prisma.trainingSession.findUnique({
    where: { id: sessionId },
    include: { group: { select: { coachId: true } } },
  });
  if (!trainingSession) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  if (trainingSession.group.coachId !== coach.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { staffConclusions } = await req.json();

  await prisma.trainingSession.update({
    where: { id: sessionId },
    data: { staffConclusions: typeof staffConclusions === "string" ? staffConclusions : null },
  });

  return NextResponse.json({ ok: true });
}
