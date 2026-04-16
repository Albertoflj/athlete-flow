/**
 * nutrition-ai.ts
 *
 * Generates personalized nutrition recommendations for an athlete.
 * Currently returns mock data — swap generateNutritionRecommendation()
 * body for a real Anthropic API call when ready.
 */

export type NutritionFocus = "RECOVERY" | "PERFORMANCE" | "MAINTENANCE" | "WEIGHT_LOSS";

export type NutritionRecommendation = {
  calories: number;
  protein: number;   // grams
  carbs: number;     // grams
  fat: number;       // grams
  hydration: number; // liters
  focus: NutritionFocus;
  preMeal: string;
  postMeal: string;
  notes: string;
  basedOnLoad: number | null;
  alertLevel: string | null;
};

export type AthleteNutritionContext = {
  ageCategory: string | null;
  recentSessions: {
    cardioLoad: number | null;
    muscleLoad: number | null;
    distance: number | null;
    hrAvg: number | null;
    alertLevel: string | null;
    sessionType: string;
    date: string;
  }[];
  latestMeasurement: {
    weight: number | null;
    height: number | null;
    fatPercent: number | null;
    muscleMass: number | null;
    bmi: number | null;
  } | null;
};

// ─── Mock generator (replace body with Claude API call) ───────────────────────

export async function generateNutritionRecommendation(
  ctx: AthleteNutritionContext,
): Promise<NutritionRecommendation> {
  // Derive context signals from recent sessions
  const recentLoads = ctx.recentSessions
    .map((s) => s.cardioLoad)
    .filter((v): v is number => v != null);

  const avgLoad = recentLoads.length
    ? recentLoads.reduce((a, b) => a + b, 0) / recentLoads.length
    : null;

  const hasMatch = ctx.recentSessions.some((s) => s.sessionType === "MATCH");
  const hasCritical = ctx.recentSessions.some((s) => s.alertLevel === "CRITICAL");
  const hasAccumulation = ctx.recentSessions.some(
    (s) => s.alertLevel === "ACCUMULATION" || s.alertLevel === "SYSTEMIC_ALERT",
  );

  const weight = ctx.latestMeasurement?.weight ?? 75;
  const isSenior = ctx.ageCategory === "SENIOR";

  // Determine focus
  let focus: NutritionFocus = "MAINTENANCE";
  if (hasCritical || hasAccumulation) focus = "RECOVERY";
  else if (hasMatch || (avgLoad != null && avgLoad > 350)) focus = "PERFORMANCE";
  else if (ctx.latestMeasurement?.fatPercent != null && ctx.latestMeasurement.fatPercent > 20) focus = "WEIGHT_LOSS";

  // Calculate macros based on focus + body weight
  const macroMap: Record<NutritionFocus, { proteinPerKg: number; carbsPerKg: number; fatPerKg: number }> = {
    RECOVERY:    { proteinPerKg: 2.0, carbsPerKg: 5.0, fatPerKg: 1.1 },
    PERFORMANCE: { proteinPerKg: 1.8, carbsPerKg: 6.0, fatPerKg: 1.0 },
    MAINTENANCE: { proteinPerKg: 1.6, carbsPerKg: 4.5, fatPerKg: 1.0 },
    WEIGHT_LOSS: { proteinPerKg: 2.2, carbsPerKg: 3.0, fatPerKg: 0.9 },
  };

  const m = macroMap[focus];
  const protein = Math.round(weight * m.proteinPerKg);
  const carbs   = Math.round(weight * m.carbsPerKg);
  const fat     = Math.round(weight * m.fatPerKg);
  const calories = protein * 4 + carbs * 4 + fat * 9;
  const hydration = parseFloat((weight * 0.04 + (avgLoad != null && avgLoad > 300 ? 0.5 : 0)).toFixed(1));

  // Pre/post meal suggestions by focus
  const meals: Record<NutritionFocus, { pre: string; post: string; notes: string }> = {
    RECOVERY: {
      pre:   "Oatmeal with banana and honey (2–3 hours before), small yoghurt 30 min before session.",
      post:  "Chicken and rice bowl with steamed vegetables within 30 minutes. Prioritise fast-absorbing carbs.",
      notes: hasCritical
        ? "High alert level detected — focus heavily on sleep and glycogen replenishment over the next 48 hours. Reduce training intensity if possible."
        : "Elevated load trend detected. Recovery nutrition is the priority this week — avoid caloric deficit.",
    },
    PERFORMANCE: {
      pre:   "Pasta or rice with lean protein 3 hours before. Energy gel or banana 20 min before kick-off.",
      post:  "Protein shake immediately after, followed by a full meal (rice, chicken, salad) within 90 minutes.",
      notes: hasMatch
        ? "Match day detected in recent sessions. Carbohydrate loading the evening before a match is recommended."
        : "High-load training week. Maintain glycogen stores with consistent carbohydrate intake across all meals.",
    },
    MAINTENANCE: {
      pre:   "Mixed meal with complex carbs and protein 2–3 hours before. Avoid high-fat foods close to training.",
      post:  "Balanced meal within 1 hour — aim for a 3:1 carb-to-protein ratio for muscle repair.",
      notes: isSenior
        ? "Senior athlete: pay special attention to micronutrient intake — iron, calcium, and vitamin D are particularly important."
        : "Load is within normal range. Focus on consistent meal timing and adequate sleep.",
    },
    WEIGHT_LOSS: {
      pre:   "Light meal 2 hours before — grilled chicken with salad or vegetable soup.",
      post:  "High-protein, lower-carb recovery meal — Greek yoghurt, egg whites, or cottage cheese with vegetables.",
      notes: "Caloric deficit targeted. Ensure protein intake remains high to preserve muscle mass. Avoid cutting calories on heavy training days.",
    },
  };

  const mealPlan = meals[focus];

  return {
    calories,
    protein,
    carbs,
    fat,
    hydration,
    focus,
    preMeal:  mealPlan.pre,
    postMeal: mealPlan.post,
    notes:    mealPlan.notes,
    basedOnLoad: avgLoad,
    alertLevel:  ctx.recentSessions[0]?.alertLevel ?? null,
  };
}
