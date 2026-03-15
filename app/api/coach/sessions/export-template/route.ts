import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { headers } from "next/headers";
import ExcelJS from "exceljs";

// Reference table data mirrored from the original yoyo_test.xlsx (columns G–J)
const REFERENCE_U15 = [
  ["Categorie ", "Juniori (U15-U17)", "Tineret (U19)", "Seniori (Pro)"],
  ["Elită (Foarte Buni)", "> 2200 m", "> 2400 m", "> 2600 m"],
  ["Excelent / Bun", "1800 – 2200 m", "2000 – 2400 m", "2200 – 2600 m"],
  ["Mediu", "1400 – 1800 m", "1600 – 2000 m", "1800 – 2200 m"],
  ["Slab (Pregătire redusă)", "< 1400 m", "< 1600 m", "< 1800 m"],
  [null, null, null, null],
  ["Valoare VO2max", "Calificativ Profesional", "Interpretare pe Teren", null],
  ["> 62", "Elită / Excelent", "Capacitate de efort extremă; recuperare ultra-rapidă între sprinturi.", null],
  ["57 – 62", "Foarte Bun", "Standard pentru mijlocași și jucători de bandă la nivel profesionist.", null],
  ["52 – 57", "Bun / Mediu", "Standard pentru fundași centrali sau atacanți; nivel competitiv.", null],
  ["48 – 52", "Suficient", "Nivel de bază; necesită îmbunătățire pentru joc de intensitate mare.", null],
  ["< 48", "Scăzut", "Deficit de rezistență pentru fotbalul modern.", null],
];

const REFERENCE_U13 = [
  ["Calificativ", "Distanță (metri)", "Nivel (Lvl)", "Interpretare"],
  ["Elită", "> 1900 m", "> 18.5", "Top 5% la nivel de academii de elită."],
  ["Excelent", "1600 - 1900 m", "17.5 - 18.5", "Condiție fizică foarte bună pentru fotbal de performanță."],
  ["Bine (Peste Medie)", "1300 - 1600 m", "16.5 - 17.5", "Nivel solid, majoritatea jucătorilor de perspectivă sunt aici."],
  ["Mediu", "1000 - 1300 m", "15.6 - 16.5", "Media obișnuită pentru un grup de juniori."],
  ["Slab", "700 - 1000 m", "14.7 - 15.5", "Necesită îmbunătățirea capacității aerobe."],
  [null, null, null, null],
  ["Valoare VO2max", "Calificativ Profesional", "Interpretare pe Teren", null],
  ["> 53.5", "Elită / Excelent", "Capacitate de efort extremă; recuperare ultra-rapidă între sprinturi.", null],
  ["50.1 – 53.5", "Foarte Bun", "Standard pentru mijlocași și jucători de bandă la nivel profesionist.", null],
  ["47.1 – 50.0", "Bun / Mediu", "Standard pentru fundași centrali sau atacanți; nivel competitiv.", null],
  ["43.0 – 47.0", "Suficient", "Nivel de bază; necesită îmbunătățire pentru joc de intensitate mare.", null],
  ["< 43.0", "Scăzut", "Deficit de rezistență pentru fotbalul modern.", null],
];

function getReferenceTable(ageCategory: string) {
  if (ageCategory === "U13") return REFERENCE_U13;
  return REFERENCE_U15;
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

    // ── Column widths ──────────────────────────────────────────────────────────
    ws.columns = [
      { width: 10 },  // A: ID
      { width: 28 },  // B: Nume
      { width: 40 },  // C: Data/Ora/Temp/Conditii Atm
      { width: 10 },  // D: VO2Max
      { width: 14 },  // E: Nivel (Lvl)
      { width: 15 },  // F: Distanță (m)
      { width: 2  },  // G: spacer
      { width: 24 },  // H: ref col 1
      { width: 22 },  // I: ref col 2
      { width: 22 },  // J: ref col 3
      { width: 55 },  // K: ref col 4
    ];

    // ── Row 1: Title ───────────────────────────────────────────────────────────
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
      ...getReferenceTable(group.ageCategory)[0],
    ]);
    headerRow.font = { bold: true };
    headerRow.eachCell((cell) => {
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1A1A1A" } };
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    });

    // ── Rows 3+: Athletes + reference table ────────────────────────────────────
    const refTable = getReferenceTable(group.ageCategory);

    group.athletes.forEach((athlete, i) => {
      const fullName =
        athlete.user.firstName && athlete.user.lastName
          ? `${athlete.user.lastName} ${athlete.user.firstName}`
          : athlete.user.name ?? "";

      const refRow = refTable[i + 1] ?? [null, null, null, null];

      ws.addRow([
        athlete.id,
        fullName,
        "",  // Data/Ora — to be filled by coach
        "",  // VO2Max
        "",  // Nivel
        "",  // Distanță
        null,
        ...refRow,
      ]);
    });

    // Fill remaining reference rows if ref table is longer than athlete list
    for (let i = group.athletes.length; i < refTable.length - 1; i++) {
      const refRow = refTable[i + 1] ?? [null, null, null, null];
      ws.addRow([null, null, null, null, null, null, null, ...refRow]);
    }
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
