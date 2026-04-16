import prisma from "@/lib/prisma";
import { AlertLevel } from "@/generated/prisma/enums";

/**
 * Computes the alert level for an athlete based on the Acute:Chronic Workload Ratio (ACWR).
 *
 * Acute load  = average daily load over the last 7 days
 * Chronic load = average daily load over the last 28 days
 * ACWR = acute / chronic
 *
 * If cardioLoad is unavailable, hrAvg normalised to a 0–100 scale is used as a proxy.
 *
 * ACWR thresholds:
 *   < 1.3              → NORMAL
 *   1.3 – 1.5          → ACCUMULATION
 *   1.5 – 2.0          → SYSTEMIC_ALERT
 *   > 2.0              → CRITICAL
 *
 * Single-session spike: cardioLoad > 500 → CRITICAL regardless of ACWR.
 */
export async function computeAlertLevel(athleteId: number): Promise<AlertLevel> {
  const now = new Date();
  const cutoff28 = new Date(now.getTime() - 28 * 24 * 60 * 60 * 1000);

  const rows = await prisma.athleteSessionData.findMany({
    where: {
      athleteId,
      session: { date: { gte: cutoff28 } },
    },
    include: {
      session: { select: { date: true } },
    },
    orderBy: { session: { date: "desc" } },
  });

  if (rows.length === 0) return AlertLevel.NORMAL;

  // Build a load value per session (prefer cardioLoad, fall back to hrAvg/2)
  const sessions = rows.map((r) => ({
    date: r.session.date,
    load: r.cardioLoad ?? (r.hrAvg != null ? r.hrAvg / 2 : null),
    cardioLoad: r.cardioLoad,
  }));

  // Spike detection: any session with cardioLoad > 500 in the last 7 days → CRITICAL
  const cutoff7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const spike = sessions.some(
    (s) => s.date >= cutoff7 && s.cardioLoad != null && s.cardioLoad > 500,
  );
  if (spike) return AlertLevel.CRITICAL;

  const withLoad = sessions.filter((s) => s.load != null) as {
    date: Date;
    load: number;
    cardioLoad: number | null;
  }[];

  if (withLoad.length === 0) return AlertLevel.NORMAL;

  // Acute load: sum of load in last 7 days / 7 (daily average)
  const acute7 = withLoad.filter((s) => s.date >= cutoff7);
  const acuteLoad = acute7.reduce((sum, s) => sum + s.load, 0) / 7;

  // Chronic load: sum of load in last 28 days / 28 (daily average)
  const chronicLoad = withLoad.reduce((sum, s) => sum + s.load, 0) / 28;

  if (chronicLoad === 0) {
    // No chronic baseline — treat acute load as low risk unless it's high
    return acuteLoad > 50 ? AlertLevel.ACCUMULATION : AlertLevel.NORMAL;
  }

  const acwr = acuteLoad / chronicLoad;

  if (acwr > 2.0) return AlertLevel.CRITICAL;
  if (acwr > 1.5) return AlertLevel.SYSTEMIC_ALERT;
  if (acwr > 1.3) return AlertLevel.ACCUMULATION;
  return AlertLevel.NORMAL;
}
