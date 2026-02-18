-- CreateEnum
CREATE TYPE "AgeCategory" AS ENUM ('U15', 'U17', 'U19', 'SENIOR');

-- CreateEnum
CREATE TYPE "SessionType" AS ENUM ('TRAINING', 'MATCH', 'TEST');

-- CreateEnum
CREATE TYPE "WeatherCondition" AS ENUM ('CLEAR', 'CLOUDY', 'RAIN', 'SNOW', 'WIND', 'EXTREME_HEAT', 'EXTREME_COLD');

-- CreateEnum
CREATE TYPE "AlertLevel" AS ENUM ('NORMAL', 'ACCUMULATION', 'SYSTEMIC_ALERT', 'CRITICAL');

-- AlterTable
ALTER TABLE "Athlete" ADD COLUMN     "ageCategory" "AgeCategory";

-- CreateTable
CREATE TABLE "Group" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "ageCategory" "AgeCategory" NOT NULL,
    "sport" TEXT NOT NULL DEFAULT 'Football',
    "description" TEXT,
    "coachId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Group_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GroupAthlete" (
    "id" SERIAL NOT NULL,
    "groupId" INTEGER NOT NULL,
    "athleteId" INTEGER NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leftAt" TIMESTAMP(3),

    CONSTRAINT "GroupAthlete_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TrainingSession" (
    "id" SERIAL NOT NULL,
    "groupId" INTEGER NOT NULL,
    "type" "SessionType" NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "duration" INTEGER NOT NULL,
    "context" TEXT,
    "temperature" DOUBLE PRECISION,
    "weatherCondition" "WeatherCondition",
    "notes" TEXT,
    "avgCardioLoad" DOUBLE PRECISION,
    "avgMuscleLoad" DOUBLE PRECISION,
    "avgHrPercent" DOUBLE PRECISION,
    "avgDistance" DOUBLE PRECISION,
    "avgHrv" DOUBLE PRECISION,
    "staffConclusions" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TrainingSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AthleteSessionData" (
    "id" SERIAL NOT NULL,
    "sessionId" INTEGER NOT NULL,
    "athleteId" INTEGER NOT NULL,
    "cardioLoad" DOUBLE PRECISION,
    "muscleLoad" DOUBLE PRECISION,
    "tlScore" DOUBLE PRECISION,
    "distance" DOUBLE PRECISION,
    "maxSpeed" DOUBLE PRECISION,
    "sprintCount" INTEGER,
    "hrAvg" DOUBLE PRECISION,
    "hrMax" DOUBLE PRECISION,
    "hrv" DOUBLE PRECISION,
    "vo2max" DOUBLE PRECISION,
    "vo2maxLevel" DOUBLE PRECISION,
    "hrZone1" INTEGER,
    "hrZone2" INTEGER,
    "hrZone3" INTEGER,
    "hrZone4" INTEGER,
    "hrZone5" INTEGER,
    "speedZone1" DOUBLE PRECISION,
    "speedZone2" DOUBLE PRECISION,
    "speedZone3" DOUBLE PRECISION,
    "speedZone4" DOUBLE PRECISION,
    "speedZone5" DOUBLE PRECISION,
    "powerZone1" INTEGER,
    "powerZone2" INTEGER,
    "powerZone3" INTEGER,
    "powerZone4" INTEGER,
    "powerZone5" INTEGER,
    "alertLevel" "AlertLevel",
    "conclusion" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AthleteSessionData_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClassificationThreshold" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "metricType" TEXT NOT NULL,
    "ageCategory" "AgeCategory" NOT NULL,
    "minValue" DOUBLE PRECISION,
    "maxValue" DOUBLE PRECISION,
    "label" TEXT NOT NULL,
    "description" TEXT,
    "displayOrder" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClassificationThreshold_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WellnessEntry" (
    "id" SERIAL NOT NULL,
    "athleteId" INTEGER NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "sleepHours" DOUBLE PRECISION,
    "sleepQuality" INTEGER,
    "rpe" INTEGER,
    "mood" INTEGER,
    "fatigue" INTEGER,
    "soreness" INTEGER,
    "stress" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WellnessEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Injury" (
    "id" SERIAL NOT NULL,
    "athleteId" INTEGER NOT NULL,
    "type" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "description" TEXT,
    "occurredAt" TIMESTAMP(3) NOT NULL,
    "expectedRecovery" TIMESTAMP(3),
    "returnedAt" TIMESTAMP(3),
    "severity" INTEGER,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Injury_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "GroupAthlete_groupId_athleteId_key" ON "GroupAthlete"("groupId", "athleteId");

-- CreateIndex
CREATE UNIQUE INDEX "AthleteSessionData_sessionId_athleteId_key" ON "AthleteSessionData"("sessionId", "athleteId");

-- CreateIndex
CREATE UNIQUE INDEX "WellnessEntry_athleteId_date_key" ON "WellnessEntry"("athleteId", "date");

-- AddForeignKey
ALTER TABLE "Group" ADD CONSTRAINT "Group_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupAthlete" ADD CONSTRAINT "GroupAthlete_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GroupAthlete" ADD CONSTRAINT "GroupAthlete_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingSession" ADD CONSTRAINT "TrainingSession_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TrainingSession" ADD CONSTRAINT "TrainingSession_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AthleteSessionData" ADD CONSTRAINT "AthleteSessionData_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "TrainingSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AthleteSessionData" ADD CONSTRAINT "AthleteSessionData_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WellnessEntry" ADD CONSTRAINT "WellnessEntry_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Injury" ADD CONSTRAINT "Injury_athleteId_fkey" FOREIGN KEY ("athleteId") REFERENCES "Athlete"("id") ON DELETE CASCADE ON UPDATE CASCADE;
