import PDFDocument from "pdfkit";

type Doc = InstanceType<typeof PDFDocument>;

const COLORS = {
  accent: "#3b82f6",
  headerBg: "#1f2937",
  headerText: "#ffffff",
  text: "#1f2937",
  muted: "#6b7280",
  border: "#e5e7eb",
  rowAlt: "#f9fafb",
  NORMAL: "#00b050",
  ACCUMULATION: "#ffc000",
  SYSTEMIC_ALERT: "#ff8c00",
  CRITICAL: "#ff4444",
} as const;

type Column = { label: string; width: number; align?: "left" | "center" | "right" };
type CellValue = { text: string; color?: string; bold?: boolean };
type Row = (string | CellValue)[];

export function createPdf() {
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 40 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve) =>
    doc.on("end", () => resolve(Buffer.concat(chunks))),
  );
  return { doc, finished };
}

export function title(doc: Doc, text: string) {
  doc.font("Helvetica-Bold").fontSize(18).fillColor(COLORS.text).text(text);
  doc.moveDown(0.3);
}

export function subtitle(doc: Doc, text: string) {
  doc.font("Helvetica").fontSize(9).fillColor(COLORS.muted).text(text);
  doc.moveDown(0.8);
}

export function sectionTitle(doc: Doc, text: string) {
  doc.moveDown(0.4);
  doc.font("Helvetica-Bold").fontSize(11).fillColor(COLORS.accent).text(text);
  doc.moveDown(0.4);
}

export function keyValue(doc: Doc, pairs: [string, string][]) {
  const left = doc.x;
  for (const [key, value] of pairs) {
    doc.font("Helvetica-Bold").fontSize(9).fillColor(COLORS.muted).text(`${key}: `, left, doc.y, { continued: true });
    doc.font("Helvetica").fontSize(9).fillColor(COLORS.text).text(value);
  }
  doc.moveDown(0.5);
}

export function drawTable(
  doc: Doc,
  columns: Column[],
  rows: Row[],
) {
  const startX = doc.x;
  const ROW_H = 18;
  const HDR_H = 22;
  const pageBottom = doc.page.height - doc.page.margins.bottom;
  let y = doc.y;

  const drawHeader = (yy: number) => {
    doc.save();
    doc.rect(startX, yy, columns.reduce((s, c) => s + c.width, 0), HDR_H)
      .fill(COLORS.headerBg);
    let x = startX;
    for (const col of columns) {
      doc.font("Helvetica-Bold").fontSize(7).fillColor(COLORS.headerText);
      doc.text(col.label, x + 3, yy + 6, { width: col.width - 6, align: col.align ?? "left" });
      x += col.width;
    }
    doc.restore();
    return yy + HDR_H;
  };

  y = drawHeader(y);

  for (let ri = 0; ri < rows.length; ri++) {
    if (y + ROW_H > pageBottom) {
      doc.addPage();
      y = doc.page.margins.top;
      y = drawHeader(y);
    }

    if (ri % 2 === 1) {
      doc.save();
      doc.rect(startX, y, columns.reduce((s, c) => s + c.width, 0), ROW_H)
        .fill(COLORS.rowAlt);
      doc.restore();
    }

    let x = startX;
    const row = rows[ri];
    for (let ci = 0; ci < columns.length; ci++) {
      const raw = row[ci] ?? "";
      const cell = typeof raw === "string" ? { text: raw } : raw;
      const col = columns[ci];

      if (cell.color) {
        doc.save();
        doc.rect(x, y, col.width, ROW_H).fill(cell.color);
        doc.restore();
      }

      doc.font(cell.bold ? "Helvetica-Bold" : "Helvetica")
        .fontSize(7)
        .fillColor(cell.color ? "#ffffff" : COLORS.text);
      doc.text(cell.text, x + 3, y + 5, { width: col.width - 6, align: col.align ?? "left" });
      x += col.width;
    }
    y += ROW_H;
  }

  doc.y = y + 4;
}

export function alertCell(level: string | null): CellValue {
  if (!level) return { text: "—" };
  const color = COLORS[level as keyof typeof COLORS];
  return color ? { text: level, color, bold: true } : { text: level };
}

export function fmt(v: number | null, dec = 1): string {
  return v != null ? v.toFixed(dec) : "—";
}

export function generatedLine(doc: Doc) {
  doc.moveDown(1);
  doc.font("Helvetica").fontSize(7).fillColor(COLORS.muted)
    .text(`Athlete Flow — Generated ${new Date().toLocaleDateString("en-GB")}`, { align: "center" });
}
