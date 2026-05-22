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

const SYSTEM_PROMPT = `Ești un AI specializat în nutriție sportivă pentru platforma de monitorizare a sportivilor Athlete Flow. Generezi planuri nutriționale personalizate pentru jucători tineri de fotbal (U13–Seniori).

IMPORTANT: Toate răspunsurile (preMeal, postMeal, notes) TREBUIE să fie scrise în limba ROMÂNĂ.

Vei primi:
- Categoria de vârstă (U13, U15, U17, U19, Senior)
- Ultimele 14 sesiuni de antrenament/meci cu metrici (cardio load, muscle load, distanță, HR mediu, nivel alertă)
- Compoziția corporală (greutate, înălțime, % grăsime, masă musculară, IMC) dacă este disponibilă

Generează o recomandare nutrițională. Răspunde DOAR cu un obiect JSON valid (fără markdown, fără code fences) conform schemei:

{
  "calories": <number>,
  "protein": <number în grame>,
  "carbs": <number în grame>,
  "fat": <number în grame>,
  "hydration": <number în litri>,
  "focus": <"RECOVERY" | "PERFORMANCE" | "MAINTENANCE" | "WEIGHT_LOSS">,
  "preMeal": <string: sugestie masă pre-antrenament, 1-2 propoziții, în ROMÂNĂ>,
  "postMeal": <string: sugestie masă post-antrenament, 1-2 propoziții, în ROMÂNĂ>,
  "notes": <string: observații și recomandări personalizate, 3-5 propoziții, în ROMÂNĂ — vezi ghidul de mai jos>
}

Reguli generale:
- Pentru sportivi tineri (U13-U15), nu recomanda niciodată focus pe pierderea în greutate — prioritizează creșterea și dezvoltarea.
- Dacă nivelul de alertă este CRITICAL sau SYSTEMIC_ALERT, focusul trebuie să fie RECOVERY.
- Dacă sesiunile recente includ tip MATCH sau cardio load ridicat (>350), focusul este PERFORMANCE.
- Proteine: 1.6-2.2 g/kg, Carbohidrați: 3-7 g/kg în funcție de încărcătură, Grăsimi: 0.8-1.2 g/kg.
- Hidratare: ~35-45 ml/kg bază, adaugă 0.5L pentru zilele cu încărcătură mare.
- Fii specific cu exemplele de alimente (folosește alimente comune în România: ciorbă, mămăligă, sarmale, pui la grătar, orez, paste, brânză de vaci, iaurt, fructe de sezon etc.).

Ghid pentru notes (IMPORTANT — aceasta face raportul valoros):
- Analizează FIECARE sesiune individual. Referă date specifice și valori concrete.
- Semnalează orice anomalii: metrici lipsă (valori null/—), creșteri sau scăderi bruște de HR, schimbări neașteptate de cardio/muscle load între sesiuni consecutive, distanță anormal de mică, sau sesiuni cu date incomplete.
- Dacă o sesiune are câmpuri lipsă (ex: fără HR, fără distanță), menționează explicit: "Sesiunea din [dată] pare să aibă date incomplete de la senzori (lipsește HR/distanță) — verificați conexiunea dispozitivului wearable."
- Notează tendințe pozitive sau negative (ex: "Încărcătura cardio a crescut constant în ultimele 5 sesiuni, ceea ce poate indica risc de supraantrenament" sau "Tendința VO2max este în creștere").
- Compară zilele de meci vs zilele de antrenament dacă ambele sunt prezente.
- Dacă datele de compoziție corporală sunt disponibile, leagă-le de planul nutrițional (ex: "Cu un procent de grăsime de X%, menținerea aportului actual de proteine este esențială pentru conservarea masei musculare").
- Fii specific și analitic — referă numerele reale din datele lor. Antrenorul care citește trebuie să simtă că AI-ul a analizat cu atenție fiecare sesiune.`;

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
