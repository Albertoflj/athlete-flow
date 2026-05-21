import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { AgeCategory } from "@/generated/prisma/enums";
import {
  createPdf, title, subtitle, sectionTitle,
  drawTable, alertCell, fmt, generatedLine,
} from "@/lib/pdf-utils";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;
  const ageCategory = slug.toUpperCase() as AgeCategory;
  if (!Object.values(AgeCategory).includes(ageCategory))
    return NextResponse.json({ error: "Invalid group" }, { status: 400 });

  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: authSession.user.id } });
  if (!coach)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const group = await prisma.group.findFirst({ where: { ageCategory, coachId: coach.id } });
  if (!group)
    return NextResponse.json({ error: "Group not found" }, { status: 404 });

  const seasonParam = req.nextUrl.searchParams.get("season");
  const seasonYear = seasonParam ? Number(seasonParam) : null;

  let dateFilter = {};
  if (seasonYear) {
    dateFilter = {
      date: {
        gte: new Date(`${seasonYear}-08-01`),
        lte: new Date(`${seasonYear + 1}-07-31T23:59:59`),
      },
    };
  }

  const athletes = await prisma.athlete.findMany({
    where: { groupId: group.id },
    include: {
      user: { select: { name: true, dateOfBirth: true } },
      sessionData: {
        where: { session: dateFilter },
        include: { session: { select: { date: true, type: true, duration: true } } },
        orderBy: { session: { date: "asc" } },
      },
    },
    orderBy: { user: { name: "asc" } },
  });

  const seasonLabel = seasonYear ? `${seasonYear}/${String(seasonYear + 1).slice(2)}` : "All time";

  const { doc, finished } = createPdf();

  title(doc, group.name);
  subtitle(doc, `${group.ageCategory} · ${group.sport} · ${seasonLabel} · ${athletes.length} athletes`);

  // ── Group summary table ─────────────────────────────────────────────────────
  sectionTitle(doc, "Team Overview");

  const summaryColumns = [
    { label: "Athlete", width: 120 },
    { label: "Sessions", width: 50, align: "center" as const },
    { label: "Avg HR", width: 50, align: "center" as const },
    { label: "Peak HR", width: 50, align: "center" as const },
    { label: "Total Dist (km)", width: 75, align: "center" as const },
    { label: "Avg C.Load", width: 55, align: "center" as const },
    { label: "Avg M.Load", width: 55, align: "center" as const },
    { label: "Peak VO2max", width: 60, align: "center" as const },
    { label: "Sprints", width: 45, align: "center" as const },
    { label: "Avg Temp (°C)", width: 65, align: "center" as const },
    { label: "Last Alert", width: 75, align: "center" as const },
  ];

  const summaryRows = athletes.map((a) => {
    const rows = a.sessionData;
    const vals = (fn: (r: typeof rows[0]) => number | null) =>
      rows.map(fn).filter((v): v is number => v != null);
    const mean = (arr: number[]) => arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null;
    const max = (arr: number[]) => arr.length ? Math.max(...arr) : null;
    const sum = (arr: number[]) => arr.reduce((s, v) => s + v, 0);
    const lastAlert = rows.at(-1)?.alertLevel ?? null;

    return [
      a.user.name ?? "—",
      String(rows.length),
      fmt(mean(vals((r) => r.hrAvg)), 0),
      fmt(max(vals((r) => r.hrMax)), 0),
      fmt(sum(vals((r) => r.distance)), 1),
      fmt(mean(vals((r) => r.cardioLoad)), 0),
      fmt(mean(vals((r) => r.muscleLoad)), 0),
      fmt(max(vals((r) => r.vo2max)), 1),
      String(sum(vals((r) => r.sprintCount))),
      fmt(mean(vals((r) => r.avgBodyTemp)), 1),
      alertCell(lastAlert),
    ];
  });

  drawTable(doc, summaryColumns, summaryRows);

  generatedLine(doc);
  doc.end();

  const buffer = await finished;
  const date = new Date().toISOString().slice(0, 10);
  const filename = `${group.name.replace(/\s+/g, "_").toLowerCase()}_${date}.pdf`;

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
