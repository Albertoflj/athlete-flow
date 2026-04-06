import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { parseTamitaPdf } from "@/lib/parse-tamita-pdf";

export function normalizeName(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function athleteDisplayName(user: { name: string | null; firstName: string | null; lastName: string | null }): string {
  if (user.firstName && user.lastName) return `${user.firstName} ${user.lastName}`;
  return user.name ?? "";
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
  const rawFiles = formData.getAll("files[]") as File[];
  const overridesRaw = formData.get("overrides");

  if (rawFiles.length === 0) {
    return NextResponse.json({ error: "No files provided" }, { status: 400 });
  }

  const overrides: { filename: string; athleteId: number }[] = overridesRaw
    ? JSON.parse(overridesRaw as string)
    : [];
  const overrideMap = new Map(overrides.map((o) => [o.filename, o.athleteId]));

  // Load all coach athletes once for matching
  const coachAthletes = await prisma.athlete.findMany({
    where: { coachId: coach.id },
    include: { user: { select: { name: true, firstName: true, lastName: true } } },
  });

  type ParsedFile = {
    filename: string;
    buffer: ArrayBuffer;
    parsedName: string;
    athleteId: number | null;
    record: Awaited<ReturnType<typeof parseTamitaPdf>> | null;
    parseError: string | null;
  };

  // Parse all PDFs
  const parsed: ParsedFile[] = await Promise.all(
    rawFiles.map(async (file) => {
      const buffer = await file.arrayBuffer();
      try {
        const record = await parseTamitaPdf(buffer);

        // Attempt name match
        let athleteId: number | null = overrideMap.get(file.name) ?? null;
        if (!athleteId && record.name) {
          const normalized = normalizeName(record.name);
          const match = coachAthletes.find((a) => {
            const fullName = normalizeName(athleteDisplayName(a.user));
            // Try both "Prenume Nume" and "Nume Prenume" orders
            const reversed = normalizeName(
              a.user.firstName && a.user.lastName
                ? `${a.user.lastName} ${a.user.firstName}`
                : ""
            );
            return fullName === normalized || reversed === normalized;
          });
          athleteId = match?.id ?? null;
        }

        return { filename: file.name, buffer, parsedName: record.name, athleteId, record, parseError: null };
      } catch (err) {
        return {
          filename: file.name,
          buffer,
          parsedName: "",
          athleteId: null,
          record: null,
          parseError: err instanceof Error ? err.message : "Parse error",
        };
      }
    })
  );

  // Collect unmatched (no override, no auto-match, no parse error)
  const unmatched = parsed.filter((p) => !p.athleteId && !p.parseError && p.parsedName);
  if (unmatched.length > 0 && overrides.length === 0) {
    return NextResponse.json({
      status: "needs_resolution",
      unmatched: unmatched.map((p) => ({ filename: p.filename, parsedName: p.parsedName, parsedAge: p.record?.age ?? null })),
    });
  }

  // Save records
  let imported = 0;
  const skipped: { filename: string; reason: string }[] = [];

  for (const p of parsed) {
    if (p.parseError) {
      skipped.push({ filename: p.filename, reason: p.parseError });
      continue;
    }
    if (!p.athleteId) {
      skipped.push({ filename: p.filename, reason: "Athlete not found and no override provided" });
      continue;
    }
    if (!p.record) {
      skipped.push({ filename: p.filename, reason: "Parse produced no data" });
      continue;
    }

    // Verify athlete belongs to this coach
    const athlete = coachAthletes.find((a) => a.id === p.athleteId);
    if (!athlete) {
      skipped.push({ filename: p.filename, reason: "Athlete not found in your squad" });
      continue;
    }

    const r = p.record;
    await prisma.$transaction([
      ...(r.age !== null
        ? [prisma.athlete.update({ where: { id: p.athleteId }, data: { age: r.age } })]
        : []),
      prisma.athleteMeasurement.create({
        data: {
          athleteId: p.athleteId,
          date: r.measurementDate ?? new Date(),
          height: r.heightCm,
          weight: r.weight,
          fatPercent: r.fatPercent,
          fatMass: r.fatMass,
          fatFreeMass: r.fatFreeMass,
          muscleMass: r.muscleMass,
          bmi: r.bmi,
          metabolicAge: r.metabolicAge,
        },
      }),
    ]);
    imported++;
  }

  return NextResponse.json({ status: "ok", imported, skipped });
}
