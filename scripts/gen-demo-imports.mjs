// Generează fișiere demo de import pentru prezentarea în fața comisiei.
//   node scripts/gen-demo-imports.mjs
// Produce în demo-import/:
//   - yoyo-u13-tigers.xlsx  (import sesiuni Yo-Yo IR1, grupa U13 Tigers)
//   - tanita-alexandru-popescu.pdf  (import compoziție corporală Tanita, Alexandru Popescu)

import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { createWriteStream, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "demo-import");
mkdirSync(outDir, { recursive: true });

// ─── 1. Yo-Yo IR1 Excel ────────────────────────────────────────────────────────
// Format așteptat de parse-yoyo-excel.ts:
//   nume sheet conține categoria (U13/U15/.../SENIOR)
//   rândul 1 = titlu (ignorat), rândul 2 = header (ignorat), rândul 3+ = date
//   col1=athleteId, col2=nume, col3="DD.MM.YYYY / HH:MM / T Grade / Vreme",
//   col4=vo2max, col5=nivel, col6=distanță(m)
async function genYoyo() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("U13 Tigers");

  ws.columns = [
    { width: 6 }, { width: 22 }, { width: 40 }, { width: 10 }, { width: 8 }, { width: 14 },
  ];

  ws.addRow(["Test Yo-Yo Intermittent Recovery (IR1) — U13 Tigers"]);
  ws.addRow(["ID", "Nume", "Data / Ora / Temperatură / Vreme", "VO2max", "Nivel", "Distanță (m)"]);

  const when = "20.06.2026 / 18:30 / 24 Grade / Soare";
  // athleteId-uri reale din grupa U13 Tigers (coach 1)
  const rows = [
    [1,   "Alexandru Popescu", when, 46.8, 16.5, 1240],
    [138, "Matei Sandu",       when, 45.5, 15.8, 1080],
    [139, "Luca Vasile",       when, 44.1, 15.3,  920],
    [140, "David Iliescu",     when, 47.8, 17.1, 1360],
    [141, "Eric Niculae",      when, 42.8, 14.6,  760],
  ];
  for (const r of rows) ws.addRow(r);

  // puțin styling ca să arate a raport (nu afectează parsarea)
  ws.getRow(1).font = { bold: true, size: 13 };
  ws.getRow(2).font = { bold: true };

  const file = join(outDir, "yoyo-u13-tigers.xlsx");
  await wb.xlsx.writeFile(file);
  console.log("✓", file);
}

// ─── 2. Tanita PDF ─────────────────────────────────────────────────────────────
// Format așteptat de parse-tamita-pdf.ts (text pozițional, fără etichete):
//   DATE TIME ID NAME HEIGHT cm AGE <interval greutate> <interval grăsime> <interval bmi>
//   weight kg weight kg - - fat% % - - fatMass kg fatMass kg - - fatFreeMass kg fatFreeMass kg bmi ...
// Valori Alexandru Popescu (U13, ~13 ani): 145 cm, 38.50 kg, 15.10% grăsime,
//   fatMass 5.82 kg, fatFreeMass 32.68 kg, bmi 18.31.
function genTanita() {
  return new Promise((resolve) => {
    const file = join(outDir, "tanita-alexandru-popescu.pdf");
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const stream = createWriteStream(file);
    doc.pipe(stream);

    doc.fontSize(16).text("Tanita — Analiza compozitiei corporale", { align: "center" });
    doc.moveDown(1.5);

    // Linia pozițională pe care o parsează aplicația. font mic + fără wrap.
    const data =
      "20/6/2026 10:15 47091188 Alexandru Popescu 145 cm 13 " +
      "30-42 kg 10-20% 15.0-22.0 " +
      "38.50 kg 38.50 kg - - 15.10 % - - 5.82 kg 5.82 kg - - 32.68 kg 32.68 kg 18.31 " +
      "Initial 38.50 - 15.10 20.06.2026";

    doc.fontSize(8).font("Courier").text(data, { lineBreak: true, width: 515 });

    doc.end();
    stream.on("finish", () => { console.log("✓", file); resolve(); });
  });
}

await genYoyo();
await genTanita();
console.log("\nGata. Fișiere în demo-import/");
