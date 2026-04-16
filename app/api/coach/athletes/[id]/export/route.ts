import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import ExcelJS from "exceljs";

const ALERT_COLORS: Record<string, string> = {
  CRITICAL:       "FFFF4444",
  SYSTEMIC_ALERT: "FFFF8C00",
  ACCUMULATION:   "FFFFC000",
  NORMAL:         "FF00B050",
};

function applyFill(cell: ExcelJS.Cell, argb: string) {
  cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb } };
}

function autoFitColumns(ws: ExcelJS.Worksheet) {
  const colWidths: number[] = [];
  ws.eachRow((row) => {
    row.eachCell({ includeEmpty: false }, (cell, cn) => {
      const len = cell.value ? String(cell.value).length : 0;
      colWidths[cn] = Math.max(colWidths[cn] ?? 0, len);
    });
  });
  colWidths.forEach((len, cn) => {
    ws.getColumn(cn).width = Math.ceil(len * 1.15) + 2;
  });
}

function fmt(v: number | null, dec = 1): string {
  return v != null ? v.toFixed(dec) : "—";
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const athleteId = Number(id);
  if (isNaN(athleteId)) return NextResponse.json({ error: "Invalid athlete ID" }, { status: 400 });

  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: authSession.user.id } });
  if (!coach) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const athlete = await prisma.athlete.findFirst({
    where: { id: athleteId, coachId: coach.id },
    include: {
      user: { select: { name: true } },
      sessionData: {
        include: { session: { select: { date: true, type: true, duration: true } } },
        orderBy: { session: { date: "asc" } },
      },
    },
  });

  if (!athlete) return NextResponse.json({ error: "Athlete not found or not yours" }, { status: 404 });

  // Season filter: ?season=2025 → Aug 2025 – Jul 2026
  const seasonParam = req.nextUrl.searchParams.get("season");
  const seasonYear = seasonParam ? Number(seasonParam) : null;

  let rows = athlete.sessionData;
  if (seasonYear) {
    const start = new Date(`${seasonYear}-08-01`);
    const end   = new Date(`${seasonYear + 1}-07-31T23:59:59`);
    rows = rows.filter((r) => {
      const d = new Date(r.session.date);
      return d >= start && d <= end;
    });
  }

  const vals = (fn: (r: typeof rows[0]) => number | null) =>
    rows.map(fn).filter((v): v is number => v != null);
  const mean = (arr: number[]) => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
  const max  = (arr: number[]) => arr.length ? Math.max(...arr) : null;
  const sum  = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Athlete Flow";

  // ── Sheet 1: Summary ────────────────────────────────────────────────────────
  const ws1 = workbook.addWorksheet("Summary");
  ws1.addRow(["Athlete", athlete.user.name ?? "—"]);
  ws1.addRow(["Season",  seasonYear ? `${seasonYear}/${String(seasonYear + 1).slice(2)}` : "All time"]);
  ws1.addRow([]);
  ws1.addRow(["Metric", "Value"]).font = { bold: true };
  ws1.addRow(["Total sessions",    rows.length]);
  ws1.addRow(["Total distance (km)", fmt(sum(vals((r) => r.distance)), 1)]);
  ws1.addRow(["Avg cardio load",   fmt(mean(vals((r) => r.cardioLoad)), 1)]);
  ws1.addRow(["Avg muscle load",   fmt(mean(vals((r) => r.muscleLoad)), 1)]);
  ws1.addRow(["Avg HR (bpm)",      fmt(mean(vals((r) => r.hrAvg)), 1)]);
  ws1.addRow(["Peak HR (bpm)",     fmt(max(vals((r) => r.hrMax)), 0)]);
  ws1.addRow(["Peak VO2max",       fmt(max(vals((r) => r.vo2max)), 1)]);
  ws1.addRow(["Total sprints",     sum(vals((r) => r.sprintCount))]);
  autoFitColumns(ws1);

  // ── Sheet 2: Sessions ───────────────────────────────────────────────────────
  const ws2 = workbook.addWorksheet("Sessions");
  const headerRow = ws2.addRow([
    "Date", "Type", "Duration (min)",
    "HR Avg", "HR Max", "Distance (km)", "Sprints",
    "Max Speed (m/s)", "Cardio Load", "Muscle Load",
    "VO2max", "Body Temp (°C)", "Alert Level",
  ]);
  headerRow.font = { bold: true };
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } };
  });

  for (const r of rows) {
    const alertColor = r.alertLevel ? ALERT_COLORS[r.alertLevel] : null;
    const row = ws2.addRow([
      new Intl.DateTimeFormat("en-GB").format(new Date(r.session.date)),
      r.session.type,
      r.session.duration,
      fmt(r.hrAvg, 0),
      fmt(r.hrMax, 0),
      fmt(r.distance, 2),
      r.sprintCount ?? "—",
      fmt(r.maxSpeed, 1),
      fmt(r.cardioLoad, 0),
      fmt(r.muscleLoad, 0),
      fmt(r.vo2max, 1),
      fmt(r.avgBodyTemp, 1),
      r.alertLevel ?? "—",
    ]);
    if (alertColor) {
      const alertCell = row.getCell(13);
      applyFill(alertCell, alertColor);
      alertCell.font = { bold: true, color: { argb: "FF000000" } };
    }
  }

  autoFitColumns(ws2);

  const buffer = await workbook.xlsx.writeBuffer();
  const athleteName = (athlete.user.name ?? `athlete_${athleteId}`).replace(/\s+/g, "_").toLowerCase();
  const seasonSuffix = seasonYear ? `_${seasonYear}` : "";

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${athleteName}${seasonSuffix}.xlsx"`,
    },
  });
}
