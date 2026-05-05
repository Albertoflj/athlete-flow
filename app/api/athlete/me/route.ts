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

// ───────────────────────────────────────────────────────────────────────────
// DELETE /api/athlete/me — GDPR "right to be forgotten"
// Doar atletul autenticat își poate șterge propriul cont și toate datele
// asociate (sesiuni biometrice, condiții, măsurători, recomandări nutriționale,
// notificări, sesiuni auth). User-ul se șterge la final; relațiile better-auth
// (Account, Session) sunt configurate cu onDelete: Cascade.
// ───────────────────────────────────────────────────────────────────────────
export async function DELETE() {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });

  if (!session?.user || session.user.role !== "ATHLETE") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const athlete = await prisma.athlete.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (!athlete) {
    return NextResponse.json({ error: "Athlete not found" }, { status: 404 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      // 1. Date biometrice de sesiune
      await tx.athleteSessionData.deleteMany({ where: { athleteId: athlete.id } });
      // 2. Condiții (oboseală, dureri musculare etc.)
      await tx.athleteCondition.deleteMany({ where: { athleteId: athlete.id } });
      // 3. Măsurători antropometrice
      await tx.athleteMeasurement.deleteMany({ where: { athleteId: athlete.id } });
      // 4. Recomandări nutriționale
      await tx.nutritionRecommendation.deleteMany({ where: { athleteId: athlete.id } });
      // 5. Notificări
      await tx.notification.deleteMany({ where: { userId: session.user.id } });
      // 6. Profilul de atlet
      await tx.athlete.delete({ where: { id: athlete.id } });
      // 7. Account & Session better-auth (onDelete: Cascade pe User, dar
      //    le ștergem explicit pentru claritate și pentru a invalida orice
      //    sesiune activă înainte de ștergerea User-ului)
      await tx.session.deleteMany({ where: { userId: session.user.id } });
      await tx.account.deleteMany({ where: { userId: session.user.id } });
      // 8. User-ul propriu-zis
      await tx.user.delete({ where: { id: session.user.id } });
    });

    return NextResponse.json({ ok: true, deleted: true }, { status: 200 });
  } catch (err) {
    console.error("[DELETE /api/athlete/me] failed:", err);
    return NextResponse.json(
      { error: "Failed to delete account. Please try again." },
      { status: 500 },
    );
  }
}
