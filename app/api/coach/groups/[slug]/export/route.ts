import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import { AgeCategory } from "@/generated/prisma/enums";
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

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Athlete Flow";

  const seasonLabel = seasonYear ? `${seasonYear}/${String(seasonYear + 1).slice(2)}` : "All time";

  // ── Sheet 1: Group Summary ──────────────────────────────────────────────────
  const ws1 = workbook.addWorksheet("Group Summary");
  ws1.addRow(["Group", group.name]);
  ws1.addRow(["Category", group.ageCategory]);
  ws1.addRow(["Season", seasonLabel]);
  ws1.addRow(["Athletes", athletes.length]);
  ws1.addRow([]);

  const summaryHeader = ws1.addRow([
    "Athlete", "Sessions", "Avg HR", "Peak HR", "Total Dist (km)",
    "Avg C.Load", "Avg M.Load", "Peak VO2max", "Total Sprints",
    "Avg Body Temp (°C)", "Last Alert",
  ]);
  summaryHeader.font = { bold: true };
  summaryHeader.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } };
  });

  for (const a of athletes) {
    const rows = a.sessionData;
    const vals = (fn: (r: typeof rows[0]) => number | null) =>
      rows.map(fn).filter((v): v is number => v != null);
    const mean = (arr: number[]) => arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null;
    const max = (arr: number[]) => arr.length ? Math.max(...arr) : null;
    const sum = (arr: number[]) => arr.reduce((s, v) => s + v, 0);

    const lastAlert = rows.at(-1)?.alertLevel ?? null;
    const alertColor = lastAlert ? ALERT_COLORS[lastAlert] : null;

    const row = ws1.addRow([
      a.user.name ?? "—",
      rows.length,
      fmt(mean(vals((r) => r.hrAvg)), 0),
      fmt(max(vals((r) => r.hrMax)), 0),
      fmt(sum(vals((r) => r.distance)), 1),
      fmt(mean(vals((r) => r.cardioLoad)), 0),
      fmt(mean(vals((r) => r.muscleLoad)), 0),
      fmt(max(vals((r) => r.vo2max)), 1),
      sum(vals((r) => r.sprintCount)),
      fmt(mean(vals((r) => r.avgBodyTemp)), 1),
      lastAlert ?? "—",
    ]);

    if (alertColor) {
      const cell = row.getCell(11);
      applyFill(cell, alertColor);
      cell.font = { bold: true, color: { argb: "FF000000" } };
    }
  }

  autoFitColumns(ws1);

  // ── Sheet per athlete ───────────────────────────────────────────────────────
  for (const a of athletes) {
    const name = (a.user.name ?? `Athlete ${a.id}`).slice(0, 28);
    const ws = workbook.addWorksheet(name);

    const headerRow = ws.addRow([
      "Date", "Type", "Duration", "HR Avg", "HR Max", "Distance (km)",
      "Sprints", "Max Speed", "C.Load", "M.Load", "VO2max", "Temp (°C)", "Alert",
    ]);
    headerRow.font = { bold: true };
    headerRow.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } };
    });

    for (const r of a.sessionData) {
      const alertColor = r.alertLevel ? ALERT_COLORS[r.alertLevel] : null;
      const row = ws.addRow([
        new Intl.DateTimeFormat("en-GB").format(new Date(r.session.date)),
        r.session.type,
        r.session.duration,
        fmt(r.hrAvg, 0), fmt(r.hrMax, 0), fmt(r.distance, 2),
        r.sprintCount ?? "—", fmt(r.maxSpeed, 1),
        fmt(r.cardioLoad, 0), fmt(r.muscleLoad, 0), fmt(r.vo2max, 1),
        fmt(r.avgBodyTemp, 1), r.alertLevel ?? "—",
      ]);
      if (alertColor) {
        const cell = row.getCell(13);
        applyFill(cell, alertColor);
        cell.font = { bold: true, color: { argb: "FF000000" } };
      }
    }

    autoFitColumns(ws);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const date = new Date().toISOString().slice(0, 10);
  const filename = `${group.name.replace(/\s+/g, "_").toLowerCase()}_${date}.xlsx`;

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}"`,
    },
  });
}
