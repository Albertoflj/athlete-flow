import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import ExcelJS from "exceljs";

// Colors matching the original yoyo_test.xlsx
const COLORS = {
  elite:    "FFFF0000", // red
  excellent: "FFFFC000", // orange
  good:     "FFFFFF00", // yellow
  medium:   "FF00B050", // green
  weak:     "FF00B0F0", // light blue
};

// Reference table: [row values, fill color (null = no fill)]
type RefRow = { values: (string | null)[]; fill: string | null; bold?: boolean };

const REFERENCE_U15: RefRow[] = [
  { values: ["Categorie ", "Juniori (U15-U17)", "Tineret (U19)", "Seniori (Pro)"], fill: null },
  { values: ["Elită (Foarte Buni)", "> 2200 m", "> 2400 m", "> 2600 m"], fill: COLORS.elite },
  { values: ["Excelent / Bun", "1800 – 2200 m", "2000 – 2400 m", "2200 – 2600 m"], fill: COLORS.excellent },
  { values: ["Mediu", "1400 – 1800 m", "1600 – 2000 m", "1800 – 2200 m"], fill: COLORS.medium },
  { values: ["Slab (Pregătire redusă)", "< 1400 m", "< 1600 m", "< 1800 m"], fill: COLORS.weak },
  { values: [null, null, null, null], fill: null },
  { values: ["Valoare VO2max", "Calificativ Profesional", "Interpretare pe Teren", null], fill: null },
  { values: ["> 62", "Elită / Excelent", "Capacitate de efort extremă; recuperare ultra-rapidă între sprinturi.", null], fill: COLORS.elite },
  { values: ["57 – 62", "Foarte Bun", "Standard pentru mijlocași și jucători de bandă la nivel profesionist.", null], fill: COLORS.excellent },
  { values: ["52 – 57", "Bun / Mediu", "Standard pentru fundași centrali sau atacanți; nivel competitiv.", null], fill: COLORS.good },
  { values: ["48 – 52", "Suficient", "Nivel de bază; necesită îmbunătățire pentru joc de intensitate mare.", null], fill: COLORS.medium },
  { values: ["< 48", "Scăzut", "Deficit de rezistență pentru fotbalul modern.", null], fill: COLORS.weak },
];

const REFERENCE_U13: RefRow[] = [
  { values: ["Calificativ", "Distanță (metri)", "Nivel (Lvl)", "Interpretare"], fill: null },
  { values: ["Elită", "> 1900 m", "> 18.5", "Top 5% la nivel de academii de elită."], fill: COLORS.elite },
  { values: ["Excelent", "1600 - 1900 m", "17.5 - 18.5", "Condiție fizică foarte bună pentru fotbal de performanță."], fill: COLORS.excellent },
  { values: ["Bine (Peste Medie)", "1300 - 1600 m", "16.5 - 17.5", "Nivel solid, majoritatea jucătorilor de perspectivă sunt aici."], fill: COLORS.good },
  { values: ["Mediu", "1000 - 1300 m", "15.6 - 16.5", "Media obișnuită pentru un grup de juniori."], fill: COLORS.medium },
  { values: ["Slab", "700 - 1000 m", "14.7 - 15.5", "Necesită îmbunătățirea capacității aerobe."], fill: null },
  { values: [null, null, null, null], fill: null },
  { values: ["Valoare VO2max", "Calificativ Profesional", "Interpretare pe Teren", null], fill: null },
  { values: ["> 53.5", "Elită / Excelent", "Capacitate de efort extremă; recuperare ultra-rapidă între sprinturi.", null], fill: COLORS.elite },
  { values: ["50.1 – 53.5", "Foarte Bun", "Standard pentru mijlocași și jucători de bandă la nivel profesionist.", null], fill: COLORS.excellent },
  { values: ["47.1 – 50.0", "Bun / Mediu", "Standard pentru fundași centrali sau atacanți; nivel competitiv.", null], fill: COLORS.good },
  { values: ["43.0 – 47.0", "Suficient", "Nivel de bază; necesită îmbunătățire pentru joc de intensitate mare.", null], fill: COLORS.medium },
  { values: ["< 43.0", "Scăzut", "Deficit de rezistență pentru fotbalul modern.", null], fill: COLORS.weak },
];

function getReferenceTable(ageCategory: string) {
  if (ageCategory === "U13") return REFERENCE_U13;
  return REFERENCE_U15;
}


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
    const col = ws.getColumn(cn);
    col.width = Math.ceil(len * 1.15) + 2;
  });
}

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const coach = await prisma.coach.findUnique({ where: { userId: session.user.id } });
  if (!coach) {
    return NextResponse.json({ error: "Not a coach" }, { status: 403 });
  }

  const groups = await prisma.group.findMany({
    where: { coachId: coach.id },
    include: {
      athletes: {
        include: { user: { select: { firstName: true, lastName: true, name: true } } },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { ageCategory: "asc" },
  });

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Athlete Flow";
  workbook.created = new Date();

  for (const group of groups) {
    const ws = workbook.addWorksheet(`${group.sport} ${group.ageCategory}`);

    // ── Row 1: Title ───────────────────────────────────────────────────────────
    const refTable = getReferenceTable(group.ageCategory);
    const titleRow = ws.addRow([
      null,
      `${group.name} - YoYo test IR-L1`,
    ]);
    titleRow.font = { bold: true, size: 12 };
    ws.mergeCells(`B1:F1`);

    // ── Row 2: Headers ─────────────────────────────────────────────────────────
    const headerRow = ws.addRow([
      "ID",
      "Nume",
      "Data/Ora/Temp/Conditii Atm",
      "VO2Max",
      "Nivel (Lvl)",
      "Distanță (m)",
      null,
      ...refTable[0].values,
    ]);
    headerRow.eachCell((cell) => {
      cell.font = { bold: true, color: { argb: "FF1F1F1F" } };
    });

    // ── Rows 3+: Athletes + reference table ────────────────────────────────────
    group.athletes.forEach((athlete, i) => {
      const fullName =
        athlete.user.firstName && athlete.user.lastName
          ? `${athlete.user.lastName} ${athlete.user.firstName}`
          : athlete.user.name ?? "";

      const refEntry = refTable[i + 1] ?? { values: [null, null, null, null], fill: null };

      const row = ws.addRow([
        athlete.id,
        fullName,
        "",  // Data/Ora — to be filled by coach
        "",  // VO2Max
        "",  // Nivel
        "",  // Distanță
        null,
        ...refEntry.values,
      ]);

      if (refEntry.fill) {
        [8, 9, 10, 11].forEach((cn) => {
          const cell = row.getCell(cn);
          if (cell.value !== null && cell.value !== undefined) {
            applyFill(cell, refEntry.fill!);
          }
        });
        row.getCell(8).font = { bold: true, color: { argb: "FF1F1F1F" } };
      }
      row.getCell(2).font = { bold: true, color: { argb: "FF1F1F1F" } };
    });

    // Fill remaining reference rows if ref table is longer than athlete list
    for (let i = group.athletes.length; i < refTable.length - 1; i++) {
      const refEntry = refTable[i + 1] ?? { values: [null, null, null, null], fill: null };
      const row = ws.addRow([null, null, null, null, null, null, null, ...refEntry.values]);

      if (refEntry.fill) {
        [8, 9, 10, 11].forEach((cn) => {
          const cell = row.getCell(cn);
          if (cell.value !== null && cell.value !== undefined) {
            applyFill(cell, refEntry.fill!);
          }
        });
        row.getCell(8).font = { bold: true, color: { argb: "FF1F1F1F" } };
      }
    }

    autoFitColumns(ws);
  }

  const buffer = await workbook.xlsx.writeBuffer();

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="yoyo_template_${date}.xlsx"`,
    },
  });
}
