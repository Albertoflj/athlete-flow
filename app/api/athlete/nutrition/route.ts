import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { generateNutritionRecommendation, type AthleteNutritionContext } from "@/lib/nutrition-ai";

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function resolveAthleteId(userId: string, queryAthleteId: string | null): Promise<number | null> {
  // Coach viewing an athlete — ?athleteId= required
  if (queryAthleteId) {
    const coach = await prisma.coach.findUnique({ where: { userId } });
    if (!coach) return null;
    const athlete = await prisma.athlete.findFirst({
      where: { id: Number(queryAthleteId), coachId: coach.id },
    });
    return athlete?.id ?? null;
  }
  // Athlete viewing their own
  const athlete = await prisma.athlete.findUnique({ where: { userId } });
  return athlete?.id ?? null;
}

// ─── GET: return latest cached recommendation ─────────────────────────────────

export async function GET(req: NextRequest) {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const athleteId = await resolveAthleteId(
    session.user.id,
    req.nextUrl.searchParams.get("athleteId"),
  );
  if (!athleteId) return NextResponse.json({ error: "Athlete not found" }, { status: 404 });

  const rec = await prisma.nutritionRecommendation.findFirst({
    where: { athleteId },
    orderBy: { generatedAt: "desc" },
  });

  return NextResponse.json({ recommendation: rec ?? null });
}

// ─── POST: generate (or regenerate) a recommendation ─────────────────────────

export async function POST(req: NextRequest) {
  const headersList = await headers();
  const session = await auth.api.getSession({ headers: headersList });
  if (!session?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const athleteId = await resolveAthleteId(
    session.user.id,
    body.athleteId ? String(body.athleteId) : null,
  );
  if (!athleteId) return NextResponse.json({ error: "Athlete not found" }, { status: 404 });

  // Gather context
  const athlete = await prisma.athlete.findUnique({
    where: { id: athleteId },
    include: {
      measurements: { orderBy: { createdAt: "desc" }, take: 1 },
      sessionData: {
        orderBy: { session: { date: "desc" } },
        take: 14,
        include: { session: { select: { date: true, type: true } } },
      },
    },
  });
  if (!athlete) return NextResponse.json({ error: "Athlete not found" }, { status: 404 });

  const latestM = athlete.measurements[0] ?? null;
  const ctx: AthleteNutritionContext = {
    ageCategory: athlete.ageCategory,
    recentSessions: athlete.sessionData.map((sd) => ({
      cardioLoad:  sd.cardioLoad,
      muscleLoad:  sd.muscleLoad,
      distance:    sd.distance,
      hrAvg:       sd.hrAvg,
      alertLevel:  sd.alertLevel,
      sessionType: sd.session.type,
      date:        sd.session.date.toISOString(),
    })),
    latestMeasurement: latestM ? {
      weight:      latestM.weight,
      height:      latestM.height,
      fatPercent:  latestM.fatPercent,
      muscleMass:  latestM.muscleMass,
      bmi:         latestM.bmi,
    } : null,
  };

  const rec = await generateNutritionRecommendation(ctx);

  const saved = await prisma.nutritionRecommendation.create({
    data: {
      athleteId,
      calories:    rec.calories,
      protein:     rec.protein,
      carbs:       rec.carbs,
      fat:         rec.fat,
      hydration:   rec.hydration,
      focus:       rec.focus,
      preMeal:     rec.preMeal,
      postMeal:    rec.postMeal,
      notes:       rec.notes,
      basedOnLoad: rec.basedOnLoad,
      alertLevel:  rec.alertLevel,
    },
  });

  return NextResponse.json({ recommendation: saved });
}
