// Comprehensive seed for a presentation-ready database.
// Wipes domain data (sessions, athletes, groups, measurements, conditions,
// notifications, nutrition) and rebuilds a rich dataset:
//   • 1 admin, 1 head coach
//   • 6 groups (U13 White, U13 Red, U15, U17, U19, Senior)
//   • ~32 athletes
//   • 12 sessions per group across 90 days (TRAINING / MATCH / TEST mix)
//   • 3 measurements per athlete (growth/composition trend)
//   • 2-3 wellness conditions per athlete
//   • Latest nutrition recommendation per athlete
//   • 8-12 unread notifications for the coach
//
// Run:  docker compose exec app npx tsx prisma/seed-presentation.ts

import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { scrypt, randomBytes } from "crypto";

function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, 64, { N: 16384, r: 16, p: 1, maxmem: 128 * 16384 * 16 * 2 }, (err, key) => {
      if (err) reject(err);
      else resolve(`${salt}:${key.toString("hex")}`);
    });
  });
}

const ATHLETE_PASSWORD = "Athlete123!";
const COACH_EMAIL    = "coach@athleteflow.com";
const COACH_PASSWORD = "Coach123!";
const ADMIN_EMAIL    = "admin@athleteflow.com";
const ADMIN_PASSWORD = "Admin123!";

// Popescu (athleteId hardcoded in wristband firmware) gets a short login.
const ATHLETE_OVERRIDES: Record<string, { email: string; password: string }> = {
  "alexandru.popescu": { email: "athlete@athlete.com", password: "athlete" },
};

function athleteCredentials(firstName: string, lastName: string) {
  const key = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;
  const o = ATHLETE_OVERRIDES[key];
  return {
    email: o?.email ?? `${key}@athleteflow.local`,
    password: o?.password ?? ATHLETE_PASSWORD,
  };
}

const adapter = new PrismaPg({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public",
});
const prisma = new PrismaClient({ adapter });

// ─── helpers ────────────────────────────────────────────────────────────────

function rand(min: number, max: number, dec = 1) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(dec));
}
function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
function pick<T>(arr: T[]): T { return arr[randInt(0, arr.length - 1)]; }
function daysAgo(n: number, hour = 10): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 0, 0, 0);
  return d;
}
function birthDate(year: number) { return new Date(year, randInt(0, 11), randInt(1, 28)); }

// ─── profiles per age group ─────────────────────────────────────────────────

type Profile = {
  hrAvg: [number, number]; hrMax: [number, number]; hrv: [number, number];
  distance: [number, number]; sprints: [number, number]; speed: [number, number];
  cardio: [number, number]; muscle: [number, number]; vo2: [number, number]; tl: [number, number];
};

const profiles: Record<string, Profile> = {
  U13:    { hrAvg:[150,170], hrMax:[172,194], hrv:[58,82], distance:[5.5,7.5], sprints:[6,14], speed:[20,26], cardio:[150,300], muscle:[100,240], vo2:[42,52], tl:[260,500] },
  U15:    { hrAvg:[148,168], hrMax:[170,192], hrv:[55,80], distance:[6.5,9.0], sprints:[8,18], speed:[22,29], cardio:[180,350], muscle:[120,280], vo2:[44,55], tl:[300,550] },
  U17:    { hrAvg:[150,170], hrMax:[172,193], hrv:[52,75], distance:[7.5,10.0],sprints:[10,22],speed:[24,31], cardio:[220,420], muscle:[150,320], vo2:[48,58], tl:[350,650] },
  U19:    { hrAvg:[152,172], hrMax:[174,195], hrv:[48,72], distance:[8.5,11.0],sprints:[12,26],speed:[26,33], cardio:[260,480], muscle:[180,360], vo2:[50,62], tl:[400,720] },
  SENIOR: { hrAvg:[154,174], hrMax:[175,196], hrv:[42,68], distance:[9.5,12.5],sprints:[14,30],speed:[27,35], cardio:[300,550], muscle:[200,400], vo2:[52,65], tl:[450,800] },
};

function genAthleteData(p: Profile, sessionIndex: number, totalSessions: number) {
  // Cumulative fatigue arc: easy → progressive load → peak → taper.
  const phase = sessionIndex / totalSessions;
  const fatigue = 0.92 + Math.sin(phase * Math.PI) * 0.18;  // 0.92..1.10

  const cardioLoad = rand(p.cardio[0], p.cardio[1]) * fatigue;
  const muscleLoad = rand(p.muscle[0], p.muscle[1]) * fatigue;

  // Body temp: baseline 36.6-37.0, occasional thermal stress.
  let tempBase = rand(36.6, 37.0, 2);
  const r = Math.random();
  if (r < 0.04)      tempBase = rand(37.8, 38.3, 2);       // mild heat stress
  else if (r < 0.07) tempBase = rand(36.0, 36.4, 2);       // cool morning

  let alertLevel: "NORMAL" | "ACCUMULATION" | "SYSTEMIC_ALERT" | "CRITICAL" = "NORMAL";
  const loadRatio = cardioLoad / p.cardio[1];
  if (loadRatio > 0.98 && tempBase > 37.6)  alertLevel = "CRITICAL";
  else if (loadRatio > 0.95)                alertLevel = "SYSTEMIC_ALERT";
  else if (loadRatio > 0.85)                alertLevel = "ACCUMULATION";

  return {
    hrAvg:       rand(p.hrAvg[0], p.hrAvg[1]) * fatigue,
    hrMax:       rand(p.hrMax[0], p.hrMax[1]),
    hrv:         rand(p.hrv[0] / fatigue, p.hrv[1] / fatigue),
    distance:    rand(p.distance[0], p.distance[1]),
    sprintCount: randInt(p.sprints[0], p.sprints[1]),
    maxSpeed:    rand(p.speed[0], p.speed[1]),
    cardioLoad,
    muscleLoad,
    vo2max:      rand(p.vo2[0], p.vo2[1]),
    vo2maxLevel: rand(0.8, 1.2, 2),
    tlScore:     rand(p.tl[0], p.tl[1]) * fatigue,
    avgBodyTemp: tempBase,
    alertLevel,
  };
}

// ─── group + roster definitions ─────────────────────────────────────────────

type RosterEntry = { firstName: string; lastName: string; year: number; height: number; weight: number };

const GROUPS: { name: string; ageCategory: "U13" | "U15" | "U17" | "U19" | "SENIOR"; description: string; athletes: RosterEntry[] }[] = [
  {
    name: "U13 Tigers", ageCategory: "U13", description: "Echipa de juniori, copii născuți în 2013-2014.",
    athletes: [
      { firstName: "Alexandru", lastName: "Popescu",   year: 2010, height: 165, weight: 54 },  // kept for hardware override
      { firstName: "Matei",     lastName: "Sandu",     year: 2013, height: 152, weight: 44 },
      { firstName: "Luca",      lastName: "Vasile",    year: 2014, height: 148, weight: 42 },
      { firstName: "David",     lastName: "Iliescu",   year: 2013, height: 154, weight: 45 },
      { firstName: "Eric",      lastName: "Niculae",   year: 2014, height: 150, weight: 43 },
    ],
  },
  {
    name: "U15 Lions", ageCategory: "U15", description: "Categoria de mijloc, focus pe tehnică.",
    athletes: [
      { firstName: "Andrei",    lastName: "Ionescu",   year: 2011, height: 163, weight: 52 },
      { firstName: "Bogdan",    lastName: "Popa",      year: 2010, height: 167, weight: 56 },
      { firstName: "Cristian",  lastName: "Gheorghe",  year: 2011, height: 161, weight: 51 },
      { firstName: "Daniel",    lastName: "Moldovan",  year: 2010, height: 168, weight: 57 },
      { firstName: "Razvan",    lastName: "Lazar",     year: 2011, height: 165, weight: 54 },
    ],
  },
  {
    name: "U17 Eagles", ageCategory: "U17", description: "Echipa pregătită pentru tranziția la juniori mari.",
    athletes: [
      { firstName: "Florin",   lastName: "Stan",       year: 2008, height: 174, weight: 65 },
      { firstName: "George",   lastName: "Stoian",     year: 2009, height: 172, weight: 63 },
      { firstName: "Ioan",     lastName: "Constantin", year: 2008, height: 176, weight: 68 },
      { firstName: "Mihai",    lastName: "Dumitru",    year: 2009, height: 173, weight: 64 },
      { firstName: "Nicolae",  lastName: "Marin",      year: 2008, height: 170, weight: 62 },
      { firstName: "Radu",     lastName: "Nistor",     year: 2009, height: 175, weight: 67 },
    ],
  },
  {
    name: "U19 Wolves", ageCategory: "U19", description: "Echipa de elită, foc pre-seniori.",
    athletes: [
      { firstName: "Stefan",   lastName: "Dinu",       year: 2006, height: 179, weight: 72 },
      { firstName: "Tudor",    lastName: "Barbu",      year: 2007, height: 177, weight: 70 },
      { firstName: "Vlad",     lastName: "Draghici",   year: 2006, height: 181, weight: 74 },
      { firstName: "Marian",   lastName: "Lupu",       year: 2007, height: 178, weight: 71 },
      { firstName: "Adrian",   lastName: "Oprea",      year: 2006, height: 180, weight: 73 },
      { firstName: "Sebastian",lastName: "Vasilescu",  year: 2007, height: 183, weight: 75 },
    ],
  },
  {
    name: "Seniori A", ageCategory: "SENIOR", description: "Lotul de bază, ligă regională.",
    athletes: [
      { firstName: "Cosmin",  lastName: "Ungureanu",   year: 1999, height: 183, weight: 78 },
      { firstName: "Dragos",  lastName: "Matei",       year: 2001, height: 181, weight: 76 },
      { firstName: "Emil",    lastName: "Niculescu",   year: 1998, height: 185, weight: 80 },
      { firstName: "Gabriel", lastName: "Toma",        year: 2002, height: 179, weight: 74 },
      { firstName: "Mihai",   lastName: "Petrescu",    year: 1997, height: 182, weight: 77 },
      { firstName: "Andrei",  lastName: "Costache",    year: 2000, height: 184, weight: 79 },
    ],
  },
  {
    name: "Seniori B (rezerve)", ageCategory: "SENIOR", description: "Lotul de rezerve și reveniri din accidentare.",
    athletes: [
      { firstName: "Iulian",   lastName: "Antonescu", year: 1996, height: 180, weight: 77 },
      { firstName: "Petre",    lastName: "Stanciu",   year: 2003, height: 178, weight: 74 },
      { firstName: "Lucian",   lastName: "Voinea",    year: 1999, height: 186, weight: 81 },
      { firstName: "Razvan",   lastName: "Manea",     year: 2002, height: 181, weight: 75 },
    ],
  },
];

// 12 sessions over the last 90 days (mix of types & weather).
const SESSIONS = [
  { offset: 88, type: "TRAINING" as const, duration: 75,  weather: "CLEAR"        as const, temp: 14 },
  { offset: 82, type: "TRAINING" as const, duration: 90,  weather: "CLOUDY"       as const, temp: 12 },
  { offset: 75, type: "MATCH"    as const, duration: 95,  weather: "CLEAR"        as const, temp: 16 },
  { offset: 68, type: "TRAINING" as const, duration: 90,  weather: "WIND"         as const, temp: 11 },
  { offset: 60, type: "TRAINING" as const, duration: 85,  weather: "CLEAR"        as const, temp: 19 },
  { offset: 52, type: "TEST"     as const, duration: 60,  weather: "CLEAR"        as const, temp: 21 },
  { offset: 45, type: "TRAINING" as const, duration: 95,  weather: "CLOUDY"       as const, temp: 17 },
  { offset: 38, type: "MATCH"    as const, duration: 100, weather: "RAIN"         as const, temp: 9  },
  { offset: 30, type: "TRAINING" as const, duration: 90,  weather: "CLEAR"        as const, temp: 22 },
  { offset: 21, type: "TRAINING" as const, duration: 95,  weather: "EXTREME_HEAT" as const, temp: 31 },
  { offset: 12, type: "MATCH"    as const, duration: 100, weather: "CLEAR"        as const, temp: 24 },
  { offset: 4,  type: "TRAINING" as const, duration: 85,  weather: "CLOUDY"       as const, temp: 18 },
];

const NUTRITION_FOCUSES = [
  "Recuperare post-antrenament",
  "Încărcare carbohidrați pre-meci",
  "Hidratare și electroliți",
  "Sinteză proteică, masă musculară",
  "Reducere oboseală cronică",
];

const COND_NOTES = [
  "Oboseală musculară pe coapse, somn 6h.",
  "Stare generală bună, motivație ridicată.",
  "Durere ușoară gleznă dreaptă, monitorizare.",
  "Recuperare bună după meci, HRV revenită.",
  "Stres pre-examen, somn fragmentat.",
];

// ─── wipe domain data ──────────────────────────────────────────────────────

async function wipe() {
  console.log("🧹 Wiping domain data...");
  // Order respects FK dependencies (cascades handle the rest).
  await prisma.athleteSessionData.deleteMany({});
  await prisma.trainingSession.deleteMany({});
  await prisma.athleteCondition.deleteMany({});
  await prisma.athleteMeasurement.deleteMany({});
  await prisma.nutritionRecommendation.deleteMany({});
  await prisma.notification.deleteMany({});
  await prisma.athlete.deleteMany({});
  await prisma.group.deleteMany({});
  // Delete athlete-role users (cascade removes their accounts/sessions).
  await prisma.user.deleteMany({ where: { role: "ATHLETE" } });
  console.log("✅ Wipe done.\n");
}

// ─── main ───────────────────────────────────────────────────────────────────

async function ensureCredentialAccount(userId: string, password: string) {
  const existing = await prisma.account.findFirst({ where: { userId, providerId: "credential" } });
  if (existing) return;
  await prisma.account.create({
    data: {
      id: crypto.randomUUID(), accountId: userId, providerId: "credential",
      userId, password: await hashPassword(password),
      createdAt: new Date(), updatedAt: new Date(),
    },
  });
}

async function main() {
  console.log("🌱 Presentation seed starting...\n");
  await wipe();

  // Admin
  const adminUser = await prisma.user.upsert({
    where:  { email: ADMIN_EMAIL },
    create: { email: ADMIN_EMAIL, name: "Club Admin", firstName: "Club", lastName: "Admin", role: "ADMIN", emailVerified: true },
    update: { role: "ADMIN" },
  });
  await ensureCredentialAccount(adminUser.id, ADMIN_PASSWORD);
  await prisma.admin.upsert({
    where: { userId: adminUser.id }, create: { userId: adminUser.id, superAdmin: true }, update: {},
  });
  console.log(`✅ Admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);

  // Coach
  const coachUser = await prisma.user.upsert({
    where:  { email: COACH_EMAIL },
    create: { email: COACH_EMAIL, name: "Head Coach", firstName: "Head", lastName: "Coach", role: "COACH", emailVerified: true },
    update: { role: "COACH" },
  });
  await ensureCredentialAccount(coachUser.id, COACH_PASSWORD);
  const coach = await prisma.coach.upsert({
    where: { userId: coachUser.id }, create: { userId: coachUser.id }, update: {},
  });
  console.log(`✅ Coach: ${COACH_EMAIL} / ${COACH_PASSWORD}\n`);

  let totalAthletes = 0;
  let totalSessions = 0;
  let totalSessionData = 0;

  for (const g of GROUPS) {
    const group = await prisma.group.create({
      data: { name: g.name, ageCategory: g.ageCategory, sport: "Football", description: g.description, coachId: coach.id },
    });
    console.log(`📁 ${g.name} (${g.ageCategory})`);

    const athleteIds: number[] = [];
    for (const a of g.athletes) {
      const { email, password } = athleteCredentials(a.firstName, a.lastName);

      const user = await prisma.user.create({
        data: {
          email,
          name: `${a.firstName} ${a.lastName}`,
          firstName: a.firstName, lastName: a.lastName,
          role: "ATHLETE", emailVerified: false,
          dateOfBirth: birthDate(a.year), gender: "MALE",
        },
      });
      await ensureCredentialAccount(user.id, password);

      const athlete = await prisma.athlete.create({
        data: {
          userId: user.id, coachId: coach.id, groupId: group.id,
          ageCategory: g.ageCategory,
          age: new Date().getFullYear() - a.year,
        },
      });

      // 3 measurements: 90d, 30d, 5d ago — show progression.
      function bodyComp(weight: number, height: number) {
        const fatPct     = rand(9, 17, 1);
        const fatMass    = parseFloat((weight * fatPct / 100).toFixed(2));
        const fatFree    = parseFloat((weight - fatMass).toFixed(2));
        const muscleMass = parseFloat((fatFree * rand(0.72, 0.78, 3)).toFixed(2));
        const bmi        = parseFloat((weight / ((height / 100) ** 2)).toFixed(2));
        return { fatPercent: fatPct, fatMass, fatFreeMass: fatFree, muscleMass, bmi, metabolicAge: randInt(12, 22) };
      }
      const w1 = parseFloat((a.weight - rand(0.5, 2.5)).toFixed(1));
      const w2 = parseFloat((a.weight + rand(-1.0, 0.5)).toFixed(1));
      const w3 = a.weight;
      await prisma.athleteMeasurement.createMany({
        data: [
          { athleteId: athlete.id, date: daysAgo(85), height: a.height - 1, weight: w1, ...bodyComp(w1, a.height - 1) },
          { athleteId: athlete.id, date: daysAgo(45), height: a.height,     weight: w2, ...bodyComp(w2, a.height)     },
          { athleteId: athlete.id, date: daysAgo(5),  height: a.height,     weight: w3, ...bodyComp(w3, a.height)     },
        ],
      });

      // 2-3 wellness conditions per athlete.
      // muscleData uses the SVG muscle IDs (quads/hamstrings/calves/glutes/lowerback/...).
      // Values must be "sore" | "injured" (matches MuscleState in BodyMap.tsx).
      const MUSCLE_POOL = [
        "quads", "hamstrings", "calves", "glutes", "lowerback",
        "chest", "biceps", "triceps", "shoulders", "abdominals", "lats",
      ];
      const condCount = randInt(2, 3);
      for (let c = 0; c < condCount; c++) {
        const flagged: Record<string, "sore" | "injured"> = {};
        const k = randInt(1, 4);
        const picked = [...MUSCLE_POOL].sort(() => Math.random() - 0.5).slice(0, k);
        for (const m of picked) {
          flagged[m] = Math.random() < 0.18 ? "injured" : "sore";
        }
        await prisma.athleteCondition.create({
          data: {
            athleteId: athlete.id,
            date: daysAgo(randInt(3, 80)),
            muscleData: flagged,
            fatigueLevel: randInt(1, 5),
            notes: pick(COND_NOTES),
            seenByCoach: Math.random() > 0.4,
          },
        });
      }

      // Nutrition rec (most recent).
      const cardioBase = rand(280, 460);
      await prisma.nutritionRecommendation.create({
        data: {
          athleteId: athlete.id,
          calories: randInt(2400, 3500),
          protein:  randInt(110, 170),
          carbs:    randInt(320, 480),
          fat:      randInt(60, 100),
          hydration: rand(2.2, 3.6, 1),
          focus: pick(NUTRITION_FOCUSES),
          preMeal:  "Ovăz, fructe, miere — 90 min înainte de antrenament.",
          postMeal: "Shake proteic + banană + orez brun + piept de pui.",
          notes:    "Hidratare cu electroliți pe parcursul ședinței.",
          basedOnLoad: cardioBase,
          alertLevel: cardioBase > 400 ? "ACCUMULATION" : "NORMAL",
        },
      });

      athleteIds.push(athlete.id);
      totalAthletes++;
      console.log(`   👤 ${a.firstName} ${a.lastName}  (${email})`);
    }

    // 12 sessions per group.
    const profile = profiles[g.ageCategory];
    for (let i = 0; i < SESSIONS.length; i++) {
      const s = SESSIONS[i];
      const dataArr = athleteIds.map(() => genAthleteData(profile, i, SESSIONS.length));
      const avg = (fn: (d: ReturnType<typeof genAthleteData>) => number) =>
        parseFloat((dataArr.reduce((sum, d) => sum + fn(d), 0) / dataArr.length).toFixed(1));

      const session = await prisma.trainingSession.create({
        data: {
          groupId:          group.id,
          type:             s.type,
          date:             daysAgo(s.offset),
          duration:         s.duration,
          weatherCondition: s.weather,
          temperature:      s.temp,
          avgCardioLoad:    avg(d => d.cardioLoad),
          avgMuscleLoad:    avg(d => d.muscleLoad),
          avgHrPercent:     avg(d => d.hrAvg / 196 * 100),
          avgDistance:      avg(d => d.distance),
          avgHrv:           avg(d => d.hrv),
          createdById:      coachUser.id,
          notes: s.type === "MATCH" ? "Meci oficial competițional." :
                 s.type === "TEST"  ? "Test fizic baseline." : null,
        },
      });

      await prisma.athleteSessionData.createMany({
        data: athleteIds.map((athleteId, j) => {
          const d = dataArr[j];
          return {
            sessionId:   session.id,
            athleteId,
            hrAvg:       parseFloat(d.hrAvg.toFixed(1)),
            hrMax:       parseFloat(d.hrMax.toFixed(1)),
            hrv:         parseFloat(d.hrv.toFixed(1)),
            distance:    parseFloat(d.distance.toFixed(2)),
            sprintCount: d.sprintCount,
            maxSpeed:    parseFloat(d.maxSpeed.toFixed(1)),
            cardioLoad:  parseFloat(d.cardioLoad.toFixed(1)),
            muscleLoad:  parseFloat(d.muscleLoad.toFixed(1)),
            vo2max:      parseFloat(d.vo2max.toFixed(1)),
            vo2maxLevel: d.vo2maxLevel,
            tlScore:     parseFloat(d.tlScore.toFixed(1)),
            avgBodyTemp: parseFloat(d.avgBodyTemp.toFixed(2)),
            alertLevel:  d.alertLevel,
          };
        }),
      });

      totalSessions++;
      totalSessionData += athleteIds.length;
    }
    console.log(`   📅 12 sesiuni × ${athleteIds.length} sportivi = ${SESSIONS.length * athleteIds.length} înregistrări\n`);
  }

  // Notifications for the coach.
  const allAthletes = await prisma.athlete.findMany({ include: { user: true } });
  const notifMessages: { message: string; type: string; offset: number; read: boolean }[] = [
    { message: "Alertă termică: Cosmin Ungureanu — temperatură 38.2°C în sesiunea de azi.", type: "alert",     offset: 0, read: false },
    { message: "Sesiune încheiată: U19 Wolves, 12 sportivi, durata 100 min.",                  type: "session",   offset: 1, read: false },
    { message: "Stefan Dinu a raportat oboseală musculară crescută (nivel 7/10).",             type: "wellness",  offset: 1, read: false },
    { message: "Recomandare nutrițională regenerată pentru lotul U17.",                        type: "nutrition", offset: 2, read: false },
    { message: "ACCUMULATION: 4 sportivi din Seniori A în zona de încărcare ridicată.",        type: "alert",     offset: 2, read: false },
    { message: "Andrei Costache a finalizat sesiunea live (90 min, distanță 11.2 km).",        type: "session",   offset: 3, read: false },
    { message: "Test fizic U15 finalizat — 5 sportivi, VO2max mediu 50.4 ml/kg/min.",          type: "session",   offset: 5, read: false },
    { message: "Sistem: 2 dispozitive wristband au pierdut conexiunea în sesiunea precedentă.",type: "system",    offset: 6, read: true  },
    { message: "Stefan Dinu — HRV în scădere 3 sesiuni consecutive, monitorizare recomandată.",type: "wellness",  offset: 8, read: true  },
    { message: "Sesiune programată confirmată: U19 Wolves, mâine 17:00.",                       type: "system",    offset: 10, read: true },
  ];
  for (const n of notifMessages) {
    await prisma.notification.create({
      data: {
        userId: coachUser.id,
        type: n.type,
        message: n.message,
        read: n.read,
        createdAt: daysAgo(n.offset, randInt(8, 22)),
      },
    });
  }

  console.log("\n──────────────────────────────────────────────");
  console.log(`✅ Seed complete!`);
  console.log(`   ${GROUPS.length} grupe`);
  console.log(`   ${totalAthletes} sportivi`);
  console.log(`   ${totalSessions} sesiuni`);
  console.log(`   ${totalSessionData} înregistrări de date`);
  console.log(`   ${notifMessages.length} notificări coach`);
  console.log("──────────────────────────────────────────────");
  console.log(`\nLogin:`);
  console.log(`   admin@athleteflow.com / Admin123!`);
  console.log(`   coach@athleteflow.com / Coach123!`);
  console.log(`   athlete@athlete.com    / athlete   (Popescu, hardware)`);
  console.log(`   <firstname>.<lastname>@athleteflow.local / Athlete123!`);
}

main()
  .catch((e) => {
    console.error("\n❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
