import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { parseYoyoExcel, type YoyoAthleteRow } from "@/lib/parse-yoyo-excel";
import { computeAlertLevel } from "@/lib/alert-computation";

async function resolveAthlete(
  row: YoyoAthleteRow,
  coachId: number,
  groupId: number,
  ageCategory: string,
): Promise<{ athleteId: number; created: boolean } | { error: string }> {
  // ── Case 1: ID provided — look up and verify ownership ──────────────────────
  if (row.athleteId != null) {
    const athlete = await prisma.athlete.findFirst({
      where: { id: row.athleteId, coachId },
    });
    if (!athlete) {
      return { error: `Athlete ID ${row.athleteId} not found or not assigned to you` };
    }
    return { athleteId: athlete.id, created: false };
  }

  // ── Case 2: No ID — create a new User + Athlete ──────────────────────────────
  // Parse name: trim, split on first space → firstName = first token, lastName = rest
  const trimmed = row.name.trim();
  const spaceIdx = trimmed.indexOf(" ");
  const firstName = spaceIdx === -1 ? trimmed : trimmed.slice(0, spaceIdx);
  const lastName  = spaceIdx === -1 ? ""      : trimmed.slice(spaceIdx + 1).trim();
  const fullName  = [firstName, lastName].filter(Boolean).join(" ");

  // Generate a deterministic placeholder email so we can upsert safely
  const slugName = fullName.toLowerCase().replace(/\s+/g, ".").replace(/[^a-z0-9.]/g, "");
  const email = `${slugName}.imported@athlete-flow.local`;

  const user = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name: fullName,
      firstName: firstName || null,
      lastName:  lastName  || null,
      role: "ATHLETE",
      emailVerified: false,
    },
    update: {},
  });

  const athlete = await prisma.athlete.upsert({
    where: { userId: user.id },
    create: {
      userId:      user.id,
      coachId,
      groupId,
      ageCategory: ageCategory as any,
    },
    update: { coachId, groupId, ageCategory: ageCategory as any },
  });

  return { athleteId: athlete.id, created: true };
}

export async function POST(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) {
    return NextResponse.json({ error: "Not a coach" }, { status: 403 });
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const buffer = await file.arrayBuffer();
  const sheets = await parseYoyoExcel(buffer);

  if (sheets.length === 0) {
    return NextResponse.json({ error: "No data found in file" }, { status: 400 });
  }

  const imported: number[] = [];
  const skipped: { athleteId: number | null; name: string; reason: string }[] = [];
  let newAthletes = 0;

  for (const sheet of sheets) {
    if (!sheet.ageCategory) {
      for (const row of sheet.rows) {
        skipped.push({ athleteId: row.athleteId, name: row.name, reason: `Could not determine age category from sheet "${sheet.sheetName}"` });
      }
      continue;
    }

    // Find or create the group for this age category
    let group = await prisma.group.findFirst({
      where: { coachId: coach.id, ageCategory: sheet.ageCategory as any },
    });
    if (!group) {
      group = await prisma.group.create({
        data: {
          name:        sheet.ageCategory,
          ageCategory: sheet.ageCategory as any,
          coachId:     coach.id,
        },
      });
    }

    const sessionDate     = sheet.rows.find((r) => r.date != null)?.date ?? new Date();
    const temperature     = sheet.rows.find((r) => r.temperatureCelsius != null)?.temperatureCelsius ?? null;
    const weatherCondition = sheet.rows.find((r) => r.weatherCondition != null)?.weatherCondition ?? null;

    type ResolvedRow = { athleteId: number; row: YoyoAthleteRow };
    const resolvedRows: ResolvedRow[] = [];
    const seenAthleteIds = new Set<number>();

    for (const row of sheet.rows) {
      const result = await resolveAthlete(row, coach.id, group.id, sheet.ageCategory);
      if ("error" in result) {
        skipped.push({ athleteId: row.athleteId, name: row.name, reason: result.error });
        continue;
      }
      if (result.created) newAthletes++;
      if (seenAthleteIds.has(result.athleteId)) {
        skipped.push({ athleteId: result.athleteId, name: row.name, reason: "Duplicate athlete in sheet" });
        continue;
      }
      seenAthleteIds.add(result.athleteId);
      resolvedRows.push({ athleteId: result.athleteId, row });
    }

    if (resolvedRows.length === 0) continue;

    const trainingSession = await prisma.trainingSession.create({
      data: {
        groupId:         group.id,
        createdById:     session.user.id,
        type:            "TEST",
        date:            sessionDate,
        duration:        0,
        temperature,
        weatherCondition,
        athleteData: {
          create: resolvedRows.map(({ athleteId, row }) => ({
            athleteId,
            vo2max:      row.vo2max,
            vo2maxLevel: row.vo2maxLevel,
            distance:    row.distanceMeters,
          })),
        },
      },
      include: { athleteData: { select: { id: true, athleteId: true } } },
    });

    // Compute and store alert levels for all athletes in this session
    await Promise.all(
      trainingSession.athleteData.map(async (ad) => {
        const alertLevel = await computeAlertLevel(ad.athleteId);
        await prisma.athleteSessionData.update({
          where: { id: ad.id },
          data: { alertLevel },
        });
      }),
    );

    imported.push(trainingSession.id);
  }

  return NextResponse.json({
    importedSessions: imported.length,
    sessionIds:       imported,
    newAthletes,
    skippedRows:      skipped.length,
    skipped,
  });
}
