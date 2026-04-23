import { PrismaClient } from "../generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { scrypt, randomBytes } from "crypto";

// Same algorithm as better-auth's hashPassword (scrypt, N=16384, r=16, p=1, dkLen=64)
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

// Dev-convenience overrides for specific athletes. Used by the ESP32 firmware
// hardcoded to athleteId=1 (Popescu).
const ATHLETE_OVERRIDES: Record<string, { email: string; password: string }> = {
  "alexandru.popescu": { email: "athlete@athlete.com", password: "athlete" },
};

function athleteCredentials(firstName: string, lastName: string) {
  const key = `${firstName.toLowerCase()}.${lastName.toLowerCase()}`;
  const override = ATHLETE_OVERRIDES[key];
  return {
    email: override?.email ?? `${key}@athleteflow.local`,
    password: override?.password ?? ATHLETE_PASSWORD,
  };
}

const adapter = new PrismaPg({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://postgres:postgres@localhost:5432/athlete_flow?schema=public",
});
const prisma = new PrismaClient({ adapter });

const COACH_EMAIL    = "coach@athleteflow.com";
const COACH_PASSWORD = "Coach123!";
const COACH_NAME     = "Head Coach";

// ─── Helpers ────────────────────────────────────────────────────────────────

function rand(min: number, max: number, dec = 1) {
  return parseFloat((Math.random() * (max - min) + min).toFixed(dec));
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(10, 0, 0, 0);
  return d;
}

function birthDate(year: number): Date {
  return new Date(year, randInt(0, 11), randInt(1, 28));
}

// ─── Per age-group performance profiles ─────────────────────────────────────

type Profile = {
  hrAvg: [number, number];
  hrMax: [number, number];
  hrv: [number, number];
  distance: [number, number];
  sprints: [number, number];
  speed: [number, number];
  cardio: [number, number];
  muscle: [number, number];
  vo2: [number, number];
  tl: [number, number];
};

const profiles: Record<string, Profile> = {
  U15: {
    hrAvg:    [148, 168], hrMax:  [170, 192], hrv:    [55, 80],
    distance: [6.5, 9.0], sprints: [8, 18],  speed:  [22, 29],
    cardio:   [180, 350], muscle: [120, 280], vo2:    [44, 55], tl: [300, 550],
  },
  U17: {
    hrAvg:    [150, 170], hrMax:  [172, 193], hrv:    [52, 75],
    distance: [7.5, 10.0], sprints: [10, 22], speed: [24, 31],
    cardio:   [220, 420], muscle: [150, 320], vo2:   [48, 58], tl: [350, 650],
  },
  U19: {
    hrAvg:    [152, 172], hrMax:  [174, 195], hrv:   [48, 72],
    distance: [8.5, 11.0], sprints: [12, 26], speed: [26, 33],
    cardio:   [260, 480], muscle: [180, 360], vo2:   [50, 62], tl: [400, 720],
  },
  SENIOR: {
    hrAvg:    [154, 174], hrMax:  [175, 196], hrv:    [42, 68],
    distance: [9.5, 12.5], sprints: [14, 30], speed: [27, 35],
    cardio:   [300, 550], muscle: [200, 400], vo2:   [52, 65], tl: [450, 800],
  },
};

function genAthleteData(p: Profile, sessionIndex: number) {
  // Sessions 3+ can show more fatigue
  const fatigue = sessionIndex >= 2 ? 1.06 : 1.0;

  const cardioLoad = rand(p.cardio[0], p.cardio[1]) * fatigue;
  const muscleLoad = rand(p.muscle[0], p.muscle[1]) * fatigue;

  let alertLevel: "NORMAL" | "ACCUMULATION" | "SYSTEMIC_ALERT" | "CRITICAL" = "NORMAL";
  if (cardioLoad > p.cardio[1] * 0.95)      alertLevel = "SYSTEMIC_ALERT";
  else if (cardioLoad > p.cardio[1] * 0.82) alertLevel = "ACCUMULATION";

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
    alertLevel,
  };
}

// ─── Data ────────────────────────────────────────────────────────────────────

const GROUPS = [
  {
    name: "U15", ageCategory: "U15" as const, sport: "Football",
    athletes: [
      { firstName: "Alexandru", lastName: "Popescu",  year: 2010, height: 165, weight: 54 },
      { firstName: "Andrei",    lastName: "Ionescu",  year: 2011, height: 163, weight: 52 },
      { firstName: "Bogdan",    lastName: "Popa",     year: 2010, height: 167, weight: 56 },
      { firstName: "Cristian",  lastName: "Gheorghe", year: 2011, height: 161, weight: 51 },
      { firstName: "Daniel",    lastName: "Moldovan", year: 2010, height: 168, weight: 57 },
    ],
  },
  {
    name: "U17", ageCategory: "U17" as const, sport: "Football",
    athletes: [
      { firstName: "Florin",   lastName: "Stan",        year: 2008, height: 174, weight: 65 },
      { firstName: "George",   lastName: "Stoian",      year: 2009, height: 172, weight: 63 },
      { firstName: "Ioan",     lastName: "Constantin",  year: 2008, height: 176, weight: 68 },
      { firstName: "Mihai",    lastName: "Dumitru",     year: 2009, height: 173, weight: 64 },
      { firstName: "Nicolae",  lastName: "Marin",       year: 2008, height: 170, weight: 62 },
      { firstName: "Radu",     lastName: "Nistor",      year: 2009, height: 175, weight: 67 },
    ],
  },
  {
    name: "U19", ageCategory: "U19" as const, sport: "Football",
    athletes: [
      { firstName: "Stefan",   lastName: "Dinu",     year: 2006, height: 179, weight: 72 },
      { firstName: "Tudor",    lastName: "Barbu",    year: 2007, height: 177, weight: 70 },
      { firstName: "Vlad",     lastName: "Draghici", year: 2006, height: 181, weight: 74 },
      { firstName: "Marian",   lastName: "Lupu",     year: 2007, height: 178, weight: 71 },
      { firstName: "Adrian",   lastName: "Oprea",    year: 2006, height: 180, weight: 73 },
    ],
  },
  {
    name: "Senior", ageCategory: "SENIOR" as const, sport: "Football",
    athletes: [
      { firstName: "Cosmin",  lastName: "Ungureanu", year: 1999, height: 183, weight: 78 },
      { firstName: "Dragos",  lastName: "Matei",     year: 2001, height: 181, weight: 76 },
      { firstName: "Emil",    lastName: "Niculescu", year: 1998, height: 185, weight: 80 },
      { firstName: "Gabriel", lastName: "Toma",      year: 2002, height: 179, weight: 74 },
      { firstName: "Mihai",   lastName: "Petrescu",  year: 1997, height: 182, weight: 77 },
      { firstName: "Andrei",  lastName: "Costache",  year: 2000, height: 184, weight: 79 },
    ],
  },
];

const SESSIONS = [
  { offset: 28, type: "TRAINING" as const, duration: 90,  weather: "CLEAR"  as const, temp: 16 },
  { offset: 21, type: "TRAINING" as const, duration: 90,  weather: "CLOUDY" as const, temp: 13 },
  { offset: 14, type: "MATCH"    as const, duration: 100, weather: "CLEAR"  as const, temp: 18 },
  { offset: 7,  type: "TRAINING" as const, duration: 90,  weather: "RAIN"   as const, temp: 10 },
];

// ─── Main ────────────────────────────────────────────────────────────────────

const ADMIN_EMAIL    = "admin@athleteflow.com";
const ADMIN_PASSWORD = "Admin123!";

async function main() {
  console.log("🌱 Starting seed...\n");

  // 0. Seed admin user
  const adminUser = await prisma.user.upsert({
    where:  { email: ADMIN_EMAIL },
    create: {
      email: ADMIN_EMAIL,
      name: "Club Admin",
      firstName: "Club",
      lastName: "Admin",
      role: "ADMIN",
      emailVerified: true,
    },
    update: {},
  });
  const adminAccountExists = await prisma.account.findFirst({
    where: { userId: adminUser.id, providerId: "credential" },
  });
  if (!adminAccountExists) {
    await prisma.account.create({
      data: {
        id: crypto.randomUUID(),
        accountId: adminUser.id,
        providerId: "credential",
        userId: adminUser.id,
        password: await hashPassword(ADMIN_PASSWORD),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }
  await prisma.admin.upsert({
    where:  { userId: adminUser.id },
    create: { userId: adminUser.id, superAdmin: true },
    update: {},
  });
  console.log(`✅ Admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}\n`);

  // 1. Ensure the coach user + credential account + coach profile exist
  const coachUser = await prisma.user.upsert({
    where:  { email: COACH_EMAIL },
    create: {
      email: COACH_EMAIL,
      name: COACH_NAME,
      firstName: "Head",
      lastName: "Coach",
      role: "COACH",
      emailVerified: true,
    },
    update: { role: "COACH" },
  });
  const coachAccountExists = await prisma.account.findFirst({
    where: { userId: coachUser.id, providerId: "credential" },
  });
  if (!coachAccountExists) {
    await prisma.account.create({
      data: {
        id: crypto.randomUUID(),
        accountId: coachUser.id,
        providerId: "credential",
        userId: coachUser.id,
        password: await hashPassword(COACH_PASSWORD),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }
  const coach = await prisma.coach.upsert({
    where:  { userId: coachUser.id },
    create: { userId: coachUser.id },
    update: {},
  });
  console.log(`✅ Coach: ${COACH_EMAIL} / ${COACH_PASSWORD}\n`);

  // 3. Ensure all seeded athletes have credential accounts (idempotent)
  for (const g of GROUPS) {
    for (const a of g.athletes) {
      const { email, password } = athleteCredentials(a.firstName, a.lastName);
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) continue;
      const existing = await prisma.account.findFirst({ where: { userId: user.id, providerId: "credential" } });
      if (!existing) {
        await prisma.account.create({
          data: {
            id: crypto.randomUUID(), accountId: user.id, providerId: "credential",
            userId: user.id, password: await hashPassword(password),
            createdAt: new Date(), updatedAt: new Date(),
          },
        });
        console.log(`🔑 Created account for ${a.firstName} ${a.lastName}`);
      }
    }
  }

  // 4. Skip group/session creation if already seeded
  const existingGroups = await prisma.group.findMany({ where: { coachId: coach.id } });
  if (existingGroups.length > 0) {
    console.log("\n⏭️  Groups already seeded. Done.");
    return;
  }

  // 4. Create groups, athletes, sessions
  for (const g of GROUPS) {
    const group = await prisma.group.create({
      data: { name: g.name, ageCategory: g.ageCategory, sport: g.sport, coachId: coach.id },
    });
    console.log(`📁 ${g.name}`);

    // Create athlete users + profiles + measurements
    const athleteIds: number[] = [];
    for (const a of g.athletes) {
      const { email, password } = athleteCredentials(a.firstName, a.lastName);

      const user = await prisma.user.upsert({
        where: { email },
        create: {
          email,
          name: `${a.firstName} ${a.lastName}`,
          firstName: a.firstName,
          lastName: a.lastName,
          role: "ATHLETE",
          emailVerified: false,
          dateOfBirth: birthDate(a.year),
          gender: "MALE",
        },
        update: {},
      });

      // Create credential account if it doesn't exist yet
      const existingAccount = await prisma.account.findFirst({
        where: { userId: user.id, providerId: "credential" },
      });
      if (!existingAccount) {
        await prisma.account.create({
          data: {
            id:         crypto.randomUUID(),
            accountId:  user.id,
            providerId: "credential",
            userId:     user.id,
            password:   await hashPassword(password),
            createdAt:  new Date(),
            updatedAt:  new Date(),
          },
        });
      }

      const athlete = await prisma.athlete.upsert({
        where:  { userId: user.id },
        create: { userId: user.id, coachId: coach.id, groupId: group.id, ageCategory: g.ageCategory },
        update: { groupId: group.id, coachId: coach.id },
      });

      // Two measurements — one older, one recent with slight body composition shift
      function bodyComp(weight: number, height: number) {
        const fatPct     = rand(9, 17, 1);
        const fatMass    = parseFloat((weight * fatPct / 100).toFixed(2));
        const fatFree    = parseFloat((weight - fatMass).toFixed(2));
        const muscleMass = parseFloat((fatFree * rand(0.72, 0.78, 3)).toFixed(2));
        const bmi        = parseFloat((weight / ((height / 100) ** 2)).toFixed(2));
        const metAge     = randInt(12, 20);
        return { fatPercent: fatPct, fatMass, fatFreeMass: fatFree, muscleMass, bmi, metabolicAge: metAge };
      }

      const w1   = a.weight;
      const w2   = parseFloat((a.weight + rand(-1.5, 1.5)).toFixed(1));
      const bc1  = bodyComp(w1, a.height);
      const bc2  = bodyComp(w2, a.height);

      await prisma.athleteMeasurement.createMany({
        data: [
          { athleteId: athlete.id, date: daysAgo(30), height: a.height, weight: w1, ...bc1 },
          { athleteId: athlete.id, date: daysAgo(5),  height: a.height, weight: w2, ...bc2 },
        ],
      });

      athleteIds.push(athlete.id);
      console.log(`   👤 ${a.firstName} ${a.lastName}`);
    }

    // Create sessions
    const profile = profiles[g.ageCategory];
    for (let i = 0; i < SESSIONS.length; i++) {
      const s = SESSIONS[i];
      const athleteDataArr = athleteIds.map(() => genAthleteData(profile, i));

      const avg = (fn: (d: ReturnType<typeof genAthleteData>) => number) =>
        parseFloat((athleteDataArr.reduce((sum, d) => sum + fn(d), 0) / athleteDataArr.length).toFixed(1));

      const session = await prisma.trainingSession.create({
        data: {
          groupId:          group.id,
          type:             s.type,
          date:             daysAgo(s.offset),
          duration:         s.duration,
          weatherCondition: s.weather,
          temperature:      s.temp,
          avgCardioLoad:    avg((d) => d.cardioLoad),
          avgMuscleLoad:    avg((d) => d.muscleLoad),
          avgHrPercent:     avg((d) => d.hrAvg / 196 * 100),
          avgDistance:      avg((d) => d.distance),
          avgHrv:           avg((d) => d.hrv),
          createdById:      coachUser.id,
        },
      });

      await prisma.athleteSessionData.createMany({
        data: athleteIds.map((athleteId, j) => {
          const d = athleteDataArr[j];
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
            alertLevel:  d.alertLevel,
          };
        }),
      });

      console.log(`   📅 Session ${i + 1}: ${s.type} (${s.offset}d ago)`);
    }

    console.log();
  }

  console.log("✅ Seed complete!");
  console.log(`   4 groups  |  22 athletes  |  16 sessions  |  ~88 session records`);
}

main()
  .catch((e) => {
    console.error("\n❌ Seed failed:", e.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
