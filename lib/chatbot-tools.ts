import Anthropic from "@anthropic-ai/sdk";
import prisma from "@/lib/prisma";

export const CHATBOT_SYSTEM_PROMPT = `You are an AI assistant for coaches on the Athlete Flow platform. You help coaches analyse athlete data, identify issues, and make data-driven decisions.

You have access to tools that query the database for this coach's athletes. Use them to answer with real data. When asked about an athlete, always look up the data first — never guess.

Rules:
- Always respond in English
- Reference concrete numbers, dates, and metrics when discussing athletes
- Flag concerning patterns: rising load, repeated alerts, sudden drops
- When comparing athletes, present data clearly with context
- Be concise but thorough. Use bullet points
- If you lack data to answer, say so instead of speculating
- You only have access to this coach's athletes`;

export const TOOL_DEFINITIONS: Anthropic.Tool[] = [
  {
    name: "get_athlete_overview",
    description:
      "Get an athlete's profile including name, age, group, latest body measurements, and current alert level. Use when asked about a specific athlete.",
    input_schema: {
      type: "object" as const,
      properties: {
        athleteId: { type: "number", description: "The athlete's ID" },
      },
      required: ["athleteId"],
    },
  },
  {
    name: "get_recent_sessions",
    description:
      "Get an athlete's recent training sessions with metrics: cardio load, muscle load, distance, HR avg/max, HRV, max speed, alert level, body temp.",
    input_schema: {
      type: "object" as const,
      properties: {
        athleteId: { type: "number", description: "The athlete's ID" },
        limit: {
          type: "number",
          description: "Number of sessions to return (default 10, max 30)",
        },
      },
      required: ["athleteId"],
    },
  },
  {
    name: "get_group_overview",
    description:
      "Get a group/squad overview: name, age category, athlete count, list of athletes with their latest alert level.",
    input_schema: {
      type: "object" as const,
      properties: {
        groupId: { type: "number", description: "The group's ID" },
      },
      required: ["groupId"],
    },
  },
  {
    name: "compare_athletes",
    description:
      "Compare multiple athletes on a specific metric over their recent sessions. Metrics: cardioLoad, muscleLoad, distance, hrAvg, maxSpeed, vo2max.",
    input_schema: {
      type: "object" as const,
      properties: {
        athleteIds: {
          type: "array",
          items: { type: "number" },
          description: "Array of athlete IDs to compare",
        },
        metric: {
          type: "string",
          enum: [
            "cardioLoad",
            "muscleLoad",
            "distance",
            "hrAvg",
            "maxSpeed",
            "vo2max",
          ],
          description: "The metric to compare",
        },
        lastNSessions: {
          type: "number",
          description: "Number of recent sessions per athlete (default 5)",
        },
      },
      required: ["athleteIds", "metric"],
    },
  },
  {
    name: "get_athlete_conditions",
    description:
      "Get an athlete's recent physical condition reports (fatigue level, muscle status, notes).",
    input_schema: {
      type: "object" as const,
      properties: {
        athleteId: { type: "number", description: "The athlete's ID" },
        limit: {
          type: "number",
          description: "Number of condition reports (default 5)",
        },
      },
      required: ["athleteId"],
    },
  },
  {
    name: "get_alerts_summary",
    description:
      "Get all athletes that currently have non-NORMAL alert levels (ACCUMULATION, SYSTEMIC_ALERT, or CRITICAL). Use to find who needs attention.",
    input_schema: {
      type: "object" as const,
      properties: {},
      required: [],
    },
  },
];

export async function executeTool(
  name: string,
  input: Record<string, unknown>,
  coachId: number
): Promise<string> {
  switch (name) {
    case "get_athlete_overview":
      return getAthleteOverview(input.athleteId as number, coachId);
    case "get_recent_sessions":
      return getRecentSessions(
        input.athleteId as number,
        coachId,
        (input.limit as number) || 10
      );
    case "get_group_overview":
      return getGroupOverview(input.groupId as number, coachId);
    case "compare_athletes":
      return compareAthletes(
        input.athleteIds as number[],
        input.metric as string,
        coachId,
        (input.lastNSessions as number) || 5
      );
    case "get_athlete_conditions":
      return getAthleteConditions(
        input.athleteId as number,
        coachId,
        (input.limit as number) || 5
      );
    case "get_alerts_summary":
      return getAlertsSummary(coachId);
    default:
      return JSON.stringify({ error: `Unknown tool: ${name}` });
  }
}

async function getAthleteOverview(
  athleteId: number,
  coachId: number
): Promise<string> {
  const athlete = await prisma.athlete.findFirst({
    where: { id: athleteId, coachId },
    include: {
      user: { select: { firstName: true, lastName: true, name: true } },
      group: { select: { name: true, ageCategory: true } },
      measurements: { orderBy: { date: "desc" }, take: 1 },
      sessionData: {
        orderBy: { session: { date: "desc" } },
        take: 1,
        include: { session: { select: { date: true } } },
      },
    },
  });

  if (!athlete) {
    return JSON.stringify({ error: "Athlete not found or not in your roster." });
  }

  const name =
    athlete.user.firstName && athlete.user.lastName
      ? `${athlete.user.firstName} ${athlete.user.lastName}`
      : athlete.user.name ?? "Unknown";

  const m = athlete.measurements[0];
  const lastSession = athlete.sessionData[0];

  return JSON.stringify({
    id: athlete.id,
    name,
    age: athlete.age,
    ageCategory: athlete.ageCategory,
    group: athlete.group
      ? { name: athlete.group.name, ageCategory: athlete.group.ageCategory }
      : null,
    latestMeasurement: m
      ? {
          date: m.date.toISOString().slice(0, 10),
          height: m.height,
          weight: m.weight,
          fatPercent: m.fatPercent,
          muscleMass: m.muscleMass,
          bmi: m.bmi,
        }
      : null,
    latestAlertLevel: lastSession?.alertLevel ?? "NORMAL",
    lastSessionDate: lastSession?.session?.date?.toISOString().slice(0, 10) ?? null,
    totalSessions: await prisma.athleteSessionData.count({
      where: { athleteId },
    }),
  });
}

async function getRecentSessions(
  athleteId: number,
  coachId: number,
  limit: number
): Promise<string> {
  const athlete = await prisma.athlete.findFirst({
    where: { id: athleteId, coachId },
    select: { id: true },
  });

  if (!athlete) {
    return JSON.stringify({ error: "Athlete not found or not in your roster." });
  }

  const sessions = await prisma.athleteSessionData.findMany({
    where: { athleteId },
    orderBy: { session: { date: "desc" } },
    take: Math.min(limit, 30),
    include: {
      session: {
        select: { date: true, type: true, duration: true },
      },
    },
  });

  return JSON.stringify(
    sessions.map((s) => ({
      date: s.session.date.toISOString().slice(0, 10),
      type: s.session.type,
      duration: s.session.duration,
      cardioLoad: s.cardioLoad,
      muscleLoad: s.muscleLoad,
      distance: s.distance,
      maxSpeed: s.maxSpeed,
      hrAvg: s.hrAvg,
      hrMax: s.hrMax,
      hrv: s.hrv,
      vo2max: s.vo2max,
      alertLevel: s.alertLevel,
      avgBodyTemp: s.avgBodyTemp,
    }))
  );
}

async function getGroupOverview(
  groupId: number,
  coachId: number
): Promise<string> {
  const group = await prisma.group.findFirst({
    where: { id: groupId, coachId },
    include: {
      athletes: {
        include: {
          user: { select: { firstName: true, lastName: true, name: true } },
          sessionData: {
            orderBy: { session: { date: "desc" } },
            take: 1,
            select: { alertLevel: true },
          },
        },
      },
      sessions: {
        orderBy: { date: "desc" },
        take: 5,
        select: {
          date: true,
          type: true,
          duration: true,
          avgCardioLoad: true,
          avgDistance: true,
        },
      },
    },
  });

  if (!group) {
    return JSON.stringify({ error: "Group not found or not yours." });
  }

  return JSON.stringify({
    id: group.id,
    name: group.name,
    ageCategory: group.ageCategory,
    sport: group.sport,
    athleteCount: group.athletes.length,
    athletes: group.athletes.map((a) => ({
      id: a.id,
      name:
        a.user.firstName && a.user.lastName
          ? `${a.user.firstName} ${a.user.lastName}`
          : a.user.name ?? "Unknown",
      latestAlertLevel: a.sessionData[0]?.alertLevel ?? "NORMAL",
    })),
    recentSessions: group.sessions.map((s) => ({
      date: s.date.toISOString().slice(0, 10),
      type: s.type,
      duration: s.duration,
      avgCardioLoad: s.avgCardioLoad,
      avgDistance: s.avgDistance,
    })),
  });
}

async function compareAthletes(
  athleteIds: number[],
  metric: string,
  coachId: number,
  lastNSessions: number
): Promise<string> {
  const validMetrics = [
    "cardioLoad",
    "muscleLoad",
    "distance",
    "hrAvg",
    "maxSpeed",
    "vo2max",
  ];
  if (!validMetrics.includes(metric)) {
    return JSON.stringify({ error: `Invalid metric. Use: ${validMetrics.join(", ")}` });
  }

  const results = [];
  for (const athleteId of athleteIds.slice(0, 10)) {
    const athlete = await prisma.athlete.findFirst({
      where: { id: athleteId, coachId },
      include: {
        user: { select: { firstName: true, lastName: true, name: true } },
      },
    });
    if (!athlete) continue;

    const sessions = await prisma.athleteSessionData.findMany({
      where: { athleteId },
      orderBy: { session: { date: "desc" } },
      take: lastNSessions,
      include: { session: { select: { date: true } } },
    });

    const name =
      athlete.user.firstName && athlete.user.lastName
        ? `${athlete.user.firstName} ${athlete.user.lastName}`
        : athlete.user.name ?? "Unknown";

    results.push({
      athleteId,
      name,
      data: sessions.map((s) => ({
        date: s.session.date.toISOString().slice(0, 10),
        value: s[metric as keyof typeof s],
      })),
    });
  }

  return JSON.stringify({ metric, comparison: results });
}

async function getAthleteConditions(
  athleteId: number,
  coachId: number,
  limit: number
): Promise<string> {
  const athlete = await prisma.athlete.findFirst({
    where: { id: athleteId, coachId },
    select: { id: true },
  });

  if (!athlete) {
    return JSON.stringify({ error: "Athlete not found or not in your roster." });
  }

  const conditions = await prisma.athleteCondition.findMany({
    where: { athleteId },
    orderBy: { date: "desc" },
    take: Math.min(limit, 20),
  });

  return JSON.stringify(
    conditions.map((c) => ({
      date: c.date.toISOString().slice(0, 10),
      fatigueLevel: c.fatigueLevel,
      muscleData: c.muscleData,
      notes: c.notes,
    }))
  );
}

async function getAlertsSummary(coachId: number): Promise<string> {
  const athletes = await prisma.athlete.findMany({
    where: { coachId },
    include: {
      user: { select: { firstName: true, lastName: true, name: true } },
      group: { select: { name: true } },
      sessionData: {
        orderBy: { session: { date: "desc" } },
        take: 1,
        include: { session: { select: { date: true } } },
      },
    },
  });

  const alerts = athletes
    .filter(
      (a) =>
        a.sessionData[0]?.alertLevel &&
        a.sessionData[0].alertLevel !== "NORMAL"
    )
    .map((a) => ({
      athleteId: a.id,
      name:
        a.user.firstName && a.user.lastName
          ? `${a.user.firstName} ${a.user.lastName}`
          : a.user.name ?? "Unknown",
      group: a.group?.name ?? null,
      alertLevel: a.sessionData[0].alertLevel,
      lastSessionDate: a.sessionData[0].session.date
        .toISOString()
        .slice(0, 10),
    }));

  if (alerts.length === 0) {
    return JSON.stringify({
      message: "All athletes have NORMAL alert levels. No concerns.",
    });
  }

  return JSON.stringify({ alertCount: alerts.length, alerts });
}
