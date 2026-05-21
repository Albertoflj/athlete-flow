import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import {
  createPdf, title, subtitle, sectionTitle, keyValue,
  drawTable, alertCell, fmt, generatedLine,
} from "@/lib/pdf-utils";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const athleteId = Number(id);
  if (isNaN(athleteId))
    return NextResponse.json({ error: "Invalid athlete ID" }, { status: 400 });

  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: authSession.user.id } });
  if (!coach)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const athlete = await prisma.athlete.findFirst({
    where: { id: athleteId, coachId: coach.id },
    include: {
      user: { select: { name: true } },
      group: { select: { name: true, ageCategory: true } },
      sessionData: {
        include: { session: { select: { date: true, type: true, duration: true } } },
        orderBy: { session: { date: "asc" } },
      },
    },
  });

  if (!athlete)
    return NextResponse.json({ error: "Athlete not found or not yours" }, { status: 404 });

  const seasonParam = req.nextUrl.searchParams.get("season");
  const seasonYear = seasonParam ? Number(seasonParam) : null;

  let rows = athlete.sessionData;
  if (seasonYear) {
    const start = new Date(`${seasonYear}-08-01`);
    const end = new Date(`${seasonYear + 1}-07-31T23:59:59`);
    rows = rows.filter((r) => {
      const d = new Date(r.session.date);
      return d >= start && d <= end;
    });
  }

  const vals = (fn: (r: typeof rows[0]) => number | null) =>
    rows.map(fn).filter((v): v is number => v != null);
  const mean = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const max = (arr: number[]) => arr.length ? Math.max(...arr) : null;
  const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

  const { doc, finished } = createPdf();

  const seasonLabel = seasonYear ? `${seasonYear}/${String(seasonYear + 1).slice(2)}` : "All time";
  title(doc, athlete.user.name ?? `Athlete #${athleteId}`);
  subtitle(doc, `${athlete.group?.name ?? "—"} · ${athlete.group?.ageCategory ?? "—"} · Season ${seasonLabel}`);

  sectionTitle(doc, "Summary");
  keyValue(doc, [
    ["Total sessions", String(rows.length)],
    ["Total distance", `${fmt(sum(vals((r) => r.distance)), 1)} km`],
    ["Avg cardio load", fmt(mean(vals((r) => r.cardioLoad)), 1)],
    ["Avg muscle load", fmt(mean(vals((r) => r.muscleLoad)), 1)],
    ["Avg HR", `${fmt(mean(vals((r) => r.hrAvg)), 0)} bpm`],
    ["Peak HR", `${fmt(max(vals((r) => r.hrMax)), 0)} bpm`],
    ["Peak VO2max", fmt(max(vals((r) => r.vo2max)), 1)],
    ["Total sprints", String(sum(vals((r) => r.sprintCount)))],
  ]);

  sectionTitle(doc, "Session History");

  const columns = [
    { label: "Date", width: 70 },
    { label: "Type", width: 60 },
    { label: "Dur (min)", width: 50, align: "center" as const },
    { label: "HR Avg", width: 50, align: "center" as const },
    { label: "HR Max", width: 50, align: "center" as const },
    { label: "Dist (km)", width: 55, align: "center" as const },
    { label: "Sprints", width: 45, align: "center" as const },
    { label: "Speed (m/s)", width: 60, align: "center" as const },
    { label: "C.Load", width: 45, align: "center" as const },
    { label: "M.Load", width: 45, align: "center" as const },
    { label: "VO2max", width: 50, align: "center" as const },
    { label: "Temp (°C)", width: 55, align: "center" as const },
    { label: "Alert", width: 75, align: "center" as const },
  ];

  const tableRows = rows.map((r) => [
    new Intl.DateTimeFormat("en-GB").format(new Date(r.session.date)),
    r.session.type,
    String(r.session.duration ?? "—"),
    fmt(r.hrAvg, 0),
    fmt(r.hrMax, 0),
    fmt(r.distance, 2),
    String(r.sprintCount ?? "—"),
    fmt(r.maxSpeed, 1),
    fmt(r.cardioLoad, 0),
    fmt(r.muscleLoad, 0),
    fmt(r.vo2max, 1),
    fmt(r.avgBodyTemp, 1),
    alertCell(r.alertLevel),
  ]);

  drawTable(doc, columns, tableRows);
  generatedLine(doc);
  doc.end();

  const buffer = await finished;
  const athleteName = (athlete.user.name ?? `athlete_${athleteId}`).replace(/\s+/g, "_").toLowerCase();
  const seasonSuffix = seasonYear ? `_${seasonYear}` : "";

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${athleteName}${seasonSuffix}.pdf"`,
    },
  });
}
