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

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const sessionId = Number(id);
  if (isNaN(sessionId)) return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });

  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: authSession.user.id } });
  if (!coach) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const session = await prisma.trainingSession.findUnique({
    where: { id: sessionId },
    include: {
      group: true,
      athleteData: {
        include: {
          athlete: { include: { user: { select: { name: true } } } },
        },
        orderBy: { alertLevel: "asc" },
      },
    },
  });

  if (!session) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (session.group.coachId !== coach.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Athlete Flow";

  // ── Sheet 1: Session overview ───────────────────────────────────────────────
  const ws1 = workbook.addWorksheet("Session");
  ws1.addRow(["Field", "Value"]).font = { bold: true };
  ws1.addRow(["Group",    session.group.name]);
  ws1.addRow(["Type",     session.type]);
  ws1.addRow(["Date",     new Intl.DateTimeFormat("en-GB").format(session.date)]);
  ws1.addRow(["Duration", `${session.duration} min`]);
  ws1.addRow(["Weather",  session.weatherCondition ?? "—"]);
  ws1.addRow(["Temp (°C)",session.temperature ?? "—"]);
  ws1.addRow(["Avg HR %", session.avgHrPercent != null ? session.avgHrPercent.toFixed(1) : "—"]);
  ws1.addRow(["Avg Distance", session.avgDistance != null ? `${session.avgDistance.toFixed(2)} km` : "—"]);
  ws1.addRow(["Avg Cardio Load", session.avgCardioLoad != null ? session.avgCardioLoad.toFixed(0) : "—"]);
  ws1.addRow(["Avg Muscle Load", session.avgMuscleLoad != null ? session.avgMuscleLoad.toFixed(0) : "—"]);
  ws1.addRow(["Notes",    session.notes ?? "—"]);
  ws1.addRow(["Staff Conclusions", session.staffConclusions ?? "—"]);
  autoFitColumns(ws1);

  // ── Sheet 2: Athletes ───────────────────────────────────────────────────────
  const ws2 = workbook.addWorksheet("Athletes");
  const headers2 = ["Athlete", "HR Avg", "HR Max", "Distance (km)", "Sprints", "Max Speed (m/s)", "Cardio Load", "Muscle Load", "VO2max", "Body Temp (°C)", "Alert Level"];
  const headerRow = ws2.addRow(headers2);
  headerRow.font = { bold: true };
  headerRow.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F2937" } };
  });

  for (const ad of session.athleteData) {
    const alertColor = ad.alertLevel ? ALERT_COLORS[ad.alertLevel] : null;
    const row = ws2.addRow([
      ad.athlete.user.name ?? "—",
      ad.hrAvg        != null ? ad.hrAvg.toFixed(0)       : "—",
      ad.hrMax        != null ? ad.hrMax.toFixed(0)       : "—",
      ad.distance     != null ? ad.distance.toFixed(2)    : "—",
      ad.sprintCount  ?? "—",
      ad.maxSpeed     != null ? ad.maxSpeed.toFixed(1)    : "—",
      ad.cardioLoad   != null ? ad.cardioLoad.toFixed(0)  : "—",
      ad.muscleLoad   != null ? ad.muscleLoad.toFixed(0)  : "—",
      ad.vo2max       != null ? ad.vo2max.toFixed(1)      : "—",
      ad.avgBodyTemp  != null ? ad.avgBodyTemp.toFixed(1) : "—",
      ad.alertLevel ?? "—",
    ]);
    if (alertColor) {
      const alertCell = row.getCell(11);
      applyFill(alertCell, alertColor);
      alertCell.font = { bold: true, color: { argb: "FF000000" } };
    }
  }

  autoFitColumns(ws2);

  const buffer = await workbook.xlsx.writeBuffer();
  const date = new Intl.DateTimeFormat("en-CA").format(session.date);

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="session_${sessionId}_${date}.xlsx"`,
    },
  });
}
