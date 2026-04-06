// Loaded at runtime to avoid Turbopack bundler resolution issues
const _require = typeof require !== "undefined" ? require : (id: string) => { throw new Error(`Cannot require ${id}`); };
function loadUnpdf(): { getDocumentProxy: (data: Uint8Array) => Promise<unknown>; extractText: (pdf: unknown, opts: { mergePages: boolean }) => Promise<{ text: string }> } {
  return _require("unpdf");
}


export type TamitaRecord = {
  name: string;
  age: number | null;
  heightCm: number | null;
  measurementDate: Date | null;
  weight: number | null;
  fatPercent: number | null;
  fatMass: number | null;
  fatFreeMass: number | null;
  muscleMass: number | null;
  bmi: number | null;
  metabolicAge: number | null;
};

export function extractFloat(text: string, pattern: RegExp): number | null {
  const m = text.match(pattern);
  if (!m?.[1]) return null;
  const v = parseFloat(m[1].replace(",", "."));
  return isNaN(v) ? null : v;
}

export function parseDate(raw: string): Date | null {
  const parts = raw.split(/[.\/-]/).map(Number);
  if (parts.length < 3) return null;
  const [d, mo, y] = parts;
  if (!d || !mo || !y) return null;
  return new Date(y, mo - 1, d);
}

export async function parseTamitaPdf(buffer: ArrayBuffer): Promise<TamitaRecord> {
  const { getDocumentProxy, extractText } = loadUnpdf();
  const pdf = await getDocumentProxy(new Uint8Array(buffer));
  const { text } = await extractText(pdf, { mergePages: true });

  if (!text || text.trim().length === 0) {
    throw new Error("PDF does not contain extractable text. Please use the digital export from Tamita software.");
  }

  // Log raw text in development to help calibrate regexes
  if (process.env.NODE_ENV === "development") {
    console.log("[parseTamitaPdf] extracted text:\n", text);
  }

  // Tamita PDF text format (positional, no labels):
  // "19/1/2026 17:26 47091188 Vlad Stefan Mihai 188 cm 15 65-88 kg 8-19% 18.5-25
  //  70.35 kg 70.35 kg - - 15.10 % - - ... 10.62 kg 10.62 kg ... 59.73 kg 59.73 kg
  //  19.90 ... Initial 70.35 - 15.10 19.01.2026 ..."
  //
  // Header pattern: DATE TIME ID NAME HEIGHT cm AGE HEALTHY_WEIGHT_RANGE HEALTHY_FAT_RANGE HEALTHY_BMI_RANGE
  // Then: weight kg weight kg - - fat% % - - ... fatMass kg fatMass kg ... fatFreeMass kg fatFreeMass kg bmi ...

  // Extract header: date time id name height cm age
  const headerMatch = text.match(
    /(\d{1,2}\/\d{1,2}\/\d{4})\s+\d{1,2}:\d{2}\s+\d+\s+((?:[A-ZÀ-Öa-zà-öĂÂÎȘȚăâîșț]+\s*){2,}?)\s+(\d{2,3})\s*cm\s+(\d{1,3})\s/
  );

  let name = "";
  let heightCm: number | null = null;
  let age: number | null = null;
  let measurementDate: Date | null = null;

  if (headerMatch) {
    measurementDate = parseDate(headerMatch[1].replace(/\//g, "."));
    name = headerMatch[2].trim();
    heightCm = parseFloat(headerMatch[3]);
    age = parseInt(headerMatch[4], 10);
  }

  // Weight: first occurrence of "NN.NN kg"
  const weight = extractFloat(text, /\b(\d{2,3}\.\d{1,2})\s*kg\b/);

  // Fat %: first occurrence of "NN.NN %"
  const fatPercent = extractFloat(text, /\b(\d{1,2}\.\d{1,2})\s*%/);

  // Fat Mass: after the fat % values, look for kg values
  // Pattern: the extracted text has pairs of "value kg" for: weight, weight(dup), then fat mass, fat mass(dup), then fat-free mass, fat-free mass(dup)
  const kgValues: number[] = [];
  const kgRegex = /(\d{1,3}\.\d{1,2})\s*kg/g;
  let kgMatch;
  while ((kgMatch = kgRegex.exec(text)) !== null) {
    kgValues.push(parseFloat(kgMatch[1]));
  }
  // kgValues pattern: [weight, weight, fatMass, fatMass, fatFreeMass, fatFreeMass]
  const fatMass = kgValues.length >= 4 ? kgValues[2] : null;
  const fatFreeMass = kgValues.length >= 6 ? kgValues[4] : null;

  // BMI: number right after the last "kg" pair, before "Initial" or "-"
  // In the text: "59.73 kg 59.73 kg 19.90 -" → 19.90 is BMI
  const bmi = extractFloat(text, /\d+\.\d+\s*kg\s+\d+\.\d+\s*kg\s+(\d{1,2}\.\d{1,2})/);

  // Muscle Mass: not directly in this text as a separate labeled value
  // The percentage values after fat% are: fat%(result) fat%(dup) then segmental percentages
  // Muscle mass isn't directly extractable from this format — return null
  const muscleMass: number | null = null;

  // Metabolic Age: not present in this PDF format
  const metabolicAge: number | null = null;

  return {
    name,
    age,
    heightCm,
    measurementDate,
    weight,
    fatPercent,
    fatMass,
    fatFreeMass,
    muscleMass,
    bmi,
    metabolicAge,
  };
}
