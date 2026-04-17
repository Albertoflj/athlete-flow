import { describe, it, expect } from 'vitest';
import { generateNutritionRecommendation } from '@/lib/nutrition-ai';
import type { AthleteNutritionContext } from '@/lib/nutrition-ai';

function baseCtx(overrides: Partial<AthleteNutritionContext> = {}): AthleteNutritionContext {
  return {
    ageCategory: 'U17',
    recentSessions: [],
    latestMeasurement: null,
    ...overrides,
  };
}

describe('generateNutritionRecommendation — focus selection', () => {
  it('returns RECOVERY focus when athlete has CRITICAL alert level', async () => {
    const ctx = baseCtx({
      recentSessions: [{ cardioLoad: 200, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'CRITICAL', sessionType: 'TRAINING', date: '2026-04-01' }],
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.focus).toBe('RECOVERY');
  });

  it('returns RECOVERY focus when athlete has SYSTEMIC_ALERT', async () => {
    const ctx = baseCtx({
      recentSessions: [{ cardioLoad: 200, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'SYSTEMIC_ALERT', sessionType: 'TRAINING', date: '2026-04-01' }],
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.focus).toBe('RECOVERY');
  });

  it('returns RECOVERY focus when athlete has ACCUMULATION alert', async () => {
    const ctx = baseCtx({
      recentSessions: [{ cardioLoad: 100, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'ACCUMULATION', sessionType: 'TRAINING', date: '2026-04-01' }],
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.focus).toBe('RECOVERY');
  });

  it('returns PERFORMANCE focus for a MATCH session', async () => {
    const ctx = baseCtx({
      recentSessions: [{ cardioLoad: 200, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'NORMAL', sessionType: 'MATCH', date: '2026-04-01' }],
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.focus).toBe('PERFORMANCE');
  });

  it('returns PERFORMANCE focus when average load > 350', async () => {
    const ctx = baseCtx({
      recentSessions: [
        { cardioLoad: 400, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'NORMAL', sessionType: 'TRAINING', date: '2026-04-01' },
        { cardioLoad: 360, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'NORMAL', sessionType: 'TRAINING', date: '2026-04-02' },
      ],
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.focus).toBe('PERFORMANCE');
  });

  it('returns WEIGHT_LOSS focus when fat percent > 20', async () => {
    const ctx = baseCtx({
      latestMeasurement: { weight: 80, height: 178, fatPercent: 22, muscleMass: null, bmi: null },
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.focus).toBe('WEIGHT_LOSS');
  });

  it('returns MAINTENANCE focus when no special signals', async () => {
    const rec = await generateNutritionRecommendation(baseCtx());
    expect(rec.focus).toBe('MAINTENANCE');
  });

  it('RECOVERY takes priority over WEIGHT_LOSS', async () => {
    const ctx = baseCtx({
      recentSessions: [{ cardioLoad: 200, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'CRITICAL', sessionType: 'TRAINING', date: '2026-04-01' }],
      latestMeasurement: { weight: 80, height: 178, fatPercent: 25, muscleMass: null, bmi: null },
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.focus).toBe('RECOVERY');
  });
});

describe('generateNutritionRecommendation — macro calculation', () => {
  it('calculates macros based on body weight', async () => {
    const ctx = baseCtx({
      latestMeasurement: { weight: 70, height: 175, fatPercent: null, muscleMass: null, bmi: null },
    });
    const rec = await generateNutritionRecommendation(ctx);
    // MAINTENANCE: protein 1.6/kg, carbs 4.5/kg, fat 1.0/kg
    expect(rec.protein).toBe(Math.round(70 * 1.6));
    expect(rec.carbs).toBe(Math.round(70 * 4.5));
    expect(rec.fat).toBe(Math.round(70 * 1.0));
  });

  it('falls back to 75kg when no measurement provided', async () => {
    const rec = await generateNutritionRecommendation(baseCtx());
    // MAINTENANCE with 75kg default
    expect(rec.protein).toBe(Math.round(75 * 1.6));
  });

  it('RECOVERY focus uses higher protein (2.0/kg)', async () => {
    const ctx = baseCtx({
      recentSessions: [{ cardioLoad: 100, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'CRITICAL', sessionType: 'TRAINING', date: '2026-04-01' }],
      latestMeasurement: { weight: 80, height: 180, fatPercent: null, muscleMass: null, bmi: null },
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.protein).toBe(Math.round(80 * 2.0));
  });

  it('WEIGHT_LOSS focus uses highest protein (2.2/kg) and lowest carbs (3.0/kg)', async () => {
    const ctx = baseCtx({
      latestMeasurement: { weight: 75, height: 175, fatPercent: 25, muscleMass: null, bmi: null },
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.protein).toBe(Math.round(75 * 2.2));
    expect(rec.carbs).toBe(Math.round(75 * 3.0));
  });

  it('calories equal protein*4 + carbs*4 + fat*9', async () => {
    const rec = await generateNutritionRecommendation(baseCtx());
    expect(rec.calories).toBe(rec.protein * 4 + rec.carbs * 4 + rec.fat * 9);
  });
});

describe('generateNutritionRecommendation — hydration', () => {
  it('adds 0.5L bonus when average load > 300', async () => {
    const ctx = baseCtx({
      recentSessions: [
        { cardioLoad: 350, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'NORMAL', sessionType: 'MATCH', date: '2026-04-01' },
      ],
      latestMeasurement: { weight: 70, height: 175, fatPercent: null, muscleMass: null, bmi: null },
    });
    const rec = await generateNutritionRecommendation(ctx);
    const base = parseFloat((70 * 0.04).toFixed(1));
    expect(rec.hydration).toBeCloseTo(base + 0.5, 1);
  });

  it('no hydration bonus when load <= 300', async () => {
    const ctx = baseCtx({
      latestMeasurement: { weight: 70, height: 175, fatPercent: null, muscleMass: null, bmi: null },
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.hydration).toBeCloseTo(70 * 0.04, 1);
  });
});

describe('generateNutritionRecommendation — metadata', () => {
  it('returns alertLevel from first recent session', async () => {
    const ctx = baseCtx({
      recentSessions: [
        { cardioLoad: 100, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'ACCUMULATION', sessionType: 'TRAINING', date: '2026-04-01' },
      ],
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.alertLevel).toBe('ACCUMULATION');
  });

  it('returns null alertLevel when no recent sessions', async () => {
    const rec = await generateNutritionRecommendation(baseCtx());
    expect(rec.alertLevel).toBeNull();
  });

  it('returns non-empty preMeal and postMeal strings', async () => {
    const rec = await generateNutritionRecommendation(baseCtx());
    expect(rec.preMeal.length).toBeGreaterThan(0);
    expect(rec.postMeal.length).toBeGreaterThan(0);
  });

  it('basedOnLoad is null when no sessions have cardioLoad', async () => {
    const ctx = baseCtx({
      recentSessions: [
        { cardioLoad: null, muscleLoad: null, distance: null, hrAvg: null, alertLevel: 'NORMAL', sessionType: 'TRAINING', date: '2026-04-01' },
      ],
    });
    const rec = await generateNutritionRecommendation(ctx);
    expect(rec.basedOnLoad).toBeNull();
  });
});
