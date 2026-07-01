import ExcelJS from "exceljs";

type WeatherCondition = "CLEAR" | "CLOUDY" | "RAIN" | "SNOW" | "WIND" | "EXTREME_HEAT" | "EXTREME_COLD";

export type YoyoAthleteRow = {
  athleteId: number | null;
  name: string;
  date: Date | null;
  temperatureCelsius: number | null;
  weatherCondition: WeatherCondition | null;
  vo2max: number | null;
  vo2maxLevel: number | null;
  distanceMeters: number | null;
};

export type YoyoSheet = {
  sheetName: string;
  ageCategory: string | null;
  rows: YoyoAthleteRow[];
};

// ─── Weather mapper ────────────────────────────────────────────────────────────

const WEATHER_MAP: [RegExp, WeatherCondition][] = [
  [/ninsoare/i, "SNOW"],
  [/ploaie/i, "RAIN"],
  [/vânt|vant/i, "WIND"],
  [/soare|senin/i, "CLEAR"],
  [/noros|cloudy/i, "CLOUDY"],
  [/căldură extremă|cald extrem|extreme.?heat/i, "EXTREME_HEAT"],
  [/frig extrem|extreme.?cold/i, "EXTREME_COLD"],
];

export function mapWeather(raw: string): WeatherCondition | null {
  for (const [re, condition] of WEATHER_MAP) {
    if (re.test(raw)) return condition;
  }
  return null;
}

// ─── Date/time/temp/weather string parser ─────────────────────────────────────
// Format: "10.02.2026 / 20:00 / 0 Grade /Ninsoare"

export function parseDatetimeString(raw: string): {
  date: Date | null;
  temperatureCelsius: number | null;
  weatherCondition: WeatherCondition | null;
} {
  const parts = raw.split("/").map((s) => s.trim());

  // Date: "10.02.2026"
  let date: Date | null = null;
  if (parts[0]) {
    const [d, m, y] = parts[0].split(".").map(Number);
    if (d && m && y) {
      const [h, min] = parts[1]?.split(":").map(Number) ?? [0, 0];
      date = new Date(y, m - 1, d, h ?? 0, min ?? 0);
    }
  }

  // Temperature: "0 Grade" or "-3 Grade"
  let temperatureCelsius: number | null = null;
  if (parts[2]) {
    const match = parts[2].match(/-?\d+(\.\d+)?/);
    if (match) temperatureCelsius = parseFloat(match[0]);
  }

  // Weather: last segment
  const weatherRaw = parts[3] ?? parts[2] ?? "";
  const weatherCondition = weatherRaw ? mapWeather(weatherRaw) : null;

  return { date, temperatureCelsius, weatherCondition };
}

// ─── Age category from sheet name ─────────────────────────────────────────────

const VALID_AGE_CATEGORIES = new Set(["U13", "U15", "U17", "U19", "SENIOR"]);

export function parseAgeCategory(sheetName: string): string | null {
  const match = sheetName.match(/U(\d+)/i);
  if (match) {
    const cat = `U${match[1]}`;
    return VALID_AGE_CATEGORIES.has(cat) ? cat : null;
  }
  if (/senior/i.test(sheetName)) return "SENIOR";
  return null;
}

// ─── Main parse function ───────────────────────────────────────────────────────

export async function parseYoyoExcel(buffer: ArrayBuffer): Promise<YoyoSheet[]> {
  const workbook = new ExcelJS.Workbook();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await workbook.xlsx.load(buffer as any);

  const sheets: YoyoSheet[] = [];

  workbook.eachSheet((worksheet) => {
    const ageCategory = parseAgeCategory(worksheet.name);
    const rows: YoyoAthleteRow[] = [];

    // Row 1 = title, Row 2 = headers — start from row 3
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber <= 2) return;

      const cellValue = (col: number) => {
        const cell = row.getCell(col);
        return cell.value ?? null;
      };

      const rawId = cellValue(1);
      const rawName = cellValue(2);

      // Skip blank name rows
      const name = rawName != null ? String(rawName).trim() : "";
      if (!name) return;

      const athleteId =
        rawId != null && rawId !== ""
          ? parseInt(String(rawId), 10)
          : null;

      const datetimeStr = String(cellValue(3) ?? "").trim();
      const { date, temperatureCelsius, weatherCondition } = datetimeStr
        ? parseDatetimeString(datetimeStr)
        : { date: null, temperatureCelsius: null, weatherCondition: null };

      const rawVo2max = cellValue(4);
      const rawLevel = cellValue(5);
      const rawDist = cellValue(6);

      const vo2max = rawVo2max != null ? parseFloat(String(rawVo2max)) : null;
      const vo2maxLevel = rawLevel != null ? parseFloat(String(rawLevel)) : null;
      const distanceMeters = rawDist != null ? parseFloat(String(rawDist)) : null;

      rows.push({
        athleteId: athleteId != null && !isNaN(athleteId) ? athleteId : null,
        name,
        date,
        temperatureCelsius,
        weatherCondition,
        vo2max: vo2max != null && !isNaN(vo2max) ? vo2max : null,
        vo2maxLevel: vo2maxLevel != null && !isNaN(vo2maxLevel) ? vo2maxLevel : null,
        distanceMeters: distanceMeters != null && !isNaN(distanceMeters) ? distanceMeters : null,
      });
    });

    if (rows.length > 0) {
      sheets.push({ sheetName: worksheet.name, ageCategory, rows });
    }
  });

  return sheets;
}
