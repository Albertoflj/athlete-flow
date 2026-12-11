import Anthropic from "@anthropic-ai/sdk";

export type NutritionFocus = "RECOVERY" | "PERFORMANCE" | "MAINTENANCE" | "WEIGHT_LOSS";

export type NutritionRecommendation = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  hydration: number;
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

const SYSTEM_PROMPT = `You are an AI specialised in sports nutrition for the Athlete Flow athlete monitoring platform. You generate personalised nutrition plans for young football players (U13–Senior).

IMPORTANT: All responses (preMeal, postMeal, notes) MUST be written in English.

You will receive:
- Age category (U13, U15, U17, U19, Senior)
- The last 14 training/match sessions with metrics (cardio load, muscle load, distance, average HR, alert level)
- Body composition (weight, height, body fat %, muscle mass, BMI) if available

Generate a nutrition recommendation. Respond ONLY with a valid JSON object (no markdown, no code fences) following this schema:

{
  "calories": <number>,
  "protein": <number in grams>,
  "carbs": <number in grams>,
  "fat": <number in grams>,
  "hydration": <number in litres>,
  "focus": <"RECOVERY" | "PERFORMANCE" | "MAINTENANCE" | "WEIGHT_LOSS">,
  "preMeal": <string: pre-training meal suggestion, 1-2 sentences, in English>,
  "postMeal": <string: post-training meal suggestion, 1-2 sentences, in English>,
  "notes": <string: personalised observations and recommendations, 3-5 sentences, in English — see the guide below>
}

General rules:
- For young athletes (U13-U15), never recommend a weight loss focus — prioritise growth and development.
- If the alert level is CRITICAL or SYSTEMIC_ALERT, the focus must be RECOVERY.
- If recent sessions include type MATCH or high cardio load (>350), the focus is PERFORMANCE.
- Protein: 1.6-2.2 g/kg, Carbohydrates: 3-7 g/kg depending on load, Fat: 0.8-1.2 g/kg.
- Hydration: ~35-45 ml/kg baseline, add 0.5L on high-load days.
- Be specific with food examples (use common, practical foods: oatmeal, chicken breast, rice, pasta, eggs, Greek yoghurt, seasonal fruits, sweet potatoes, etc.).

Guide for notes (IMPORTANT — this is what makes the report valuable):
- Analyse EACH session individually. Reference specific dates and concrete values.
- Flag any anomalies: missing metrics (null/— values), sudden HR spikes or drops, unexpected cardio/muscle load changes between consecutive sessions, abnormally low distance, or sessions with incomplete data.
- If a session has missing fields (e.g. no HR, no distance), mention it explicitly: "The session on [date] appears to have incomplete sensor data (missing HR/distance) — check the wearable device connection."
- Note positive or negative trends (e.g. "Cardio load has been rising consistently over the last 5 sessions, which may indicate overtraining risk" or "VO2max trend is improving").
- Compare match days vs training days if both are present.
- If body composition data is available, link it to the nutrition plan (e.g. "With a body fat percentage of X%, maintaining the current protein intake is essential for preserving muscle mass").
- Be specific and analytical — reference the actual numbers from their data. The coach reading this should feel that the AI carefully analysed each session.`;

function buildUserPrompt(ctx: AthleteNutritionContext): string {
  const recentLoads = ctx.recentSessions
    .map((s) => s.cardioLoad)
    .filter((v): v is number => v != null);
  const avgLoad = recentLoads.length
    ? Math.round(recentLoads.reduce((a, b) => a + b, 0) / recentLoads.length)
    : null;

  const lines = [
    `Age category: ${ctx.ageCategory ?? "Unknown"}`,
    `Weight: ${ctx.latestMeasurement?.weight ?? "unknown"} kg`,
    `Height: ${ctx.latestMeasurement?.height ?? "unknown"} cm`,
    `Body fat: ${ctx.latestMeasurement?.fatPercent != null ? ctx.latestMeasurement.fatPercent + "%" : "unknown"}`,
    `Muscle mass: ${ctx.latestMeasurement?.muscleMass != null ? ctx.latestMeasurement.muscleMass + " kg" : "unknown"}`,
    `BMI: ${ctx.latestMeasurement?.bmi ?? "unknown"}`,
    ``,
    `Recent sessions (last 14, newest first):`,
  ];

  if (ctx.recentSessions.length === 0) {
    lines.push("  No recent sessions.");
  } else {
    for (const s of ctx.recentSessions) {
      lines.push(
        `  ${s.date.slice(0, 10)} | ${s.sessionType} | Cardio Load: ${s.cardioLoad ?? "—"} | Muscle Load: ${s.muscleLoad ?? "—"} | Distance: ${s.distance != null ? (s.distance / 1000).toFixed(1) + " km" : "—"} | HR Avg: ${s.hrAvg ?? "—"} | Alert: ${s.alertLevel ?? "NORMAL"}`,
      );
    }
  }

  lines.push(``, `Average cardio load (last ${recentLoads.length} sessions): ${avgLoad ?? "N/A"}`);

  return lines.join("\n");
}

const VALID_FOCUSES: NutritionFocus[] = ["RECOVERY", "PERFORMANCE", "MAINTENANCE", "WEIGHT_LOSS"];

export async function generateNutritionRecommendation(
  ctx: AthleteNutritionContext,
): Promise<NutritionRecommendation> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return fallbackRecommendation(ctx);
  }

  const client = new Anthropic({ apiKey });

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: buildUserPrompt(ctx) }],
  });

  const text = message.content[0].type === "text" ? message.content[0].text : "";

  const parsed = JSON.parse(text);

  const recentLoads = ctx.recentSessions
    .map((s) => s.cardioLoad)
    .filter((v): v is number => v != null);
  const avgLoad = recentLoads.length
    ? recentLoads.reduce((a, b) => a + b, 0) / recentLoads.length
    : null;

  return {
    calories:    Number(parsed.calories) || 2500,
    protein:     Number(parsed.protein) || 120,
    carbs:       Number(parsed.carbs) || 300,
    fat:         Number(parsed.fat) || 80,
    hydration:   Number(parsed.hydration) || 3.0,
    focus:       VALID_FOCUSES.includes(parsed.focus) ? parsed.focus : "MAINTENANCE",
    preMeal:     String(parsed.preMeal || ""),
    postMeal:    String(parsed.postMeal || ""),
    notes:       String(parsed.notes || ""),
    basedOnLoad: avgLoad,
    alertLevel:  ctx.recentSessions[0]?.alertLevel ?? null,
  };
}

// ─── Fallback when no API key is set ──────────────────────────────────────────

function fallbackRecommendation(ctx: AthleteNutritionContext): NutritionRecommendation {
  const weight = ctx.latestMeasurement?.weight ?? 75;
  const recentLoads = ctx.recentSessions
    .map((s) => s.cardioLoad)
    .filter((v): v is number => v != null);
  const avgLoad = recentLoads.length
    ? recentLoads.reduce((a, b) => a + b, 0) / recentLoads.length
    : null;

  const hasCritical = ctx.recentSessions.some((s) => s.alertLevel === "CRITICAL" || s.alertLevel === "SYSTEMIC_ALERT");
  const hasMatch = ctx.recentSessions.some((s) => s.sessionType === "MATCH");

  let focus: NutritionFocus = "MAINTENANCE";
  if (hasCritical) focus = "RECOVERY";
  else if (hasMatch || (avgLoad != null && avgLoad > 350)) focus = "PERFORMANCE";

  const protein = Math.round(weight * 1.8);
  const carbs = Math.round(weight * 5);
  const fat = Math.round(weight * 1.0);

  return {
    calories: protein * 4 + carbs * 4 + fat * 9,
    protein,
    carbs,
    fat,
    hydration: parseFloat((weight * 0.04).toFixed(1)),
    focus,
    preMeal: "Oatmeal with banana and honey 2-3 hours before training.",
    postMeal: "Chicken and rice with vegetables within 30 minutes post-training.",
    notes: "AI-generated recommendations are unavailable (no API key). These are default values based on your body weight and recent load.",
    basedOnLoad: avgLoad,
    alertLevel: ctx.recentSessions[0]?.alertLevel ?? null,
  };
}
