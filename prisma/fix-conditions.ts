// Rewrite athlete_conditions.muscleData with proper SVG muscle IDs and
// sore/injured states (instead of numbers), and clamp fatigueLevel to 1-5.
import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public",
});
const prisma = new PrismaClient({ adapter });

const MUSCLE_POOL = [
  "quads", "hamstrings", "calves", "glutes", "lowerback",
  "chest", "biceps", "triceps", "shoulders", "abdominals", "lats",
];

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function main() {
  const conditions = await prisma.athleteCondition.findMany();
  console.log(`Rewriting ${conditions.length} conditions...`);

  for (const c of conditions) {
    const flagged: Record<string, "sore" | "injured"> = {};
    const k = randInt(1, 4);
    const picked = [...MUSCLE_POOL].sort(() => Math.random() - 0.5).slice(0, k);
    for (const m of picked) {
      flagged[m] = Math.random() < 0.18 ? "injured" : "sore";
    }
    await prisma.athleteCondition.update({
      where: { id: c.id },
      data: {
        muscleData: flagged,
        fatigueLevel: randInt(1, 5),
      },
    });
  }
  console.log("✅ Done.");
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
