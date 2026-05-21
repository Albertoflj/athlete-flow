import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import {
  createPdf, title, subtitle, sectionTitle, keyValue,
  drawTable, alertCell, fmt, generatedLine,
} from "@/lib/pdf-utils";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const sessionId = Number(id);
  if (isNaN(sessionId))
    return NextResponse.json({ error: "Invalid session ID" }, { status: 400 });

  const headersList = await headers();
  const authSession = await auth.api.getSession({ headers: headersList });
  if (!authSession?.user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const coach = await prisma.coach.findUnique({ where: { userId: authSession.user.id } });
  if (!coach)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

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

  if (!session)
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (session.group.coachId !== coach.id)
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { doc, finished } = createPdf();

  const dateStr = new Intl.DateTimeFormat("en-GB").format(session.date);
  title(doc, `${session.group.name} — ${session.type}`);
  subtitle(doc, `${dateStr} · ${session.duration} min · ${session.group.ageCategory}`);

  sectionTitle(doc, "Session Overview");
  keyValue(doc, [
    ["Group", session.group.name],
    ["Type", session.type],
    ["Date", dateStr],
    ["Duration", `${session.duration} min`],
    ["Weather", session.weatherCondition ?? "—"],
    ["Temperature", session.temperature != null ? `${session.temperature} °C` : "—"],
    ["Avg HR %", session.avgHrPercent != null ? session.avgHrPercent.toFixed(1) : "—"],
    ["Avg Distance", session.avgDistance != null ? `${(session.avgDistance / 1000).toFixed(2)} km` : "—"],
    ["Avg Cardio Load", session.avgCardioLoad != null ? session.avgCardioLoad.toFixed(0) : "—"],
    ["Avg Muscle Load", session.avgMuscleLoad != null ? session.avgMuscleLoad.toFixed(0) : "—"],
  ]);

  if (session.notes) {
    sectionTitle(doc, "Notes");
    doc.font("Helvetica").fontSize(9).fillColor("#1f2937").text(session.notes);
    doc.moveDown(0.3);
  }

  if (session.staffConclusions) {
    sectionTitle(doc, "Staff Conclusions");
    doc.font("Helvetica").fontSize(9).fillColor("#1f2937").text(session.staffConclusions);
    doc.moveDown(0.3);
  }

  sectionTitle(doc, "Athlete Data");

  const columns = [
    { label: "Athlete", width: 120 },
    { label: "HR Avg", width: 50, align: "center" as const },
    { label: "HR Max", width: 50, align: "center" as const },
    { label: "Dist (km)", width: 55, align: "center" as const },
    { label: "Sprints", width: 45, align: "center" as const },
    { label: "Speed (m/s)", width: 60, align: "center" as const },
    { label: "C.Load", width: 50, align: "center" as const },
    { label: "M.Load", width: 50, align: "center" as const },
    { label: "VO2max", width: 50, align: "center" as const },
    { label: "Temp (°C)", width: 55, align: "center" as const },
    { label: "Alert", width: 75, align: "center" as const },
  ];

  const tableRows = session.athleteData.map((ad) => [
    ad.athlete.user.name ?? "—",
    fmt(ad.hrAvg, 0),
    fmt(ad.hrMax, 0),
    fmt(ad.distance, 2),
    String(ad.sprintCount ?? "—"),
    fmt(ad.maxSpeed, 1),
    fmt(ad.cardioLoad, 0),
    fmt(ad.muscleLoad, 0),
    fmt(ad.vo2max, 1),
    fmt(ad.avgBodyTemp, 1),
    alertCell(ad.alertLevel),
  ]);

  drawTable(doc, columns, tableRows);
  generatedLine(doc);
  doc.end();

  const buffer = await finished;
  const date = new Intl.DateTimeFormat("en-CA").format(session.date);

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="session_${sessionId}_${date}.pdf"`,
    },
  });
}
