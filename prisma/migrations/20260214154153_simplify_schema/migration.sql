/*
  Warnings:

  - You are about to drop the column `hrZone1` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `hrZone2` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `hrZone3` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `hrZone4` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `hrZone5` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `powerZone1` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `powerZone2` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `powerZone3` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `powerZone4` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `powerZone5` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `speedZone1` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `speedZone2` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `speedZone3` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `speedZone4` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the column `speedZone5` on the `AthleteSessionData` table. All the data in the column will be lost.
  - You are about to drop the `ClassificationThreshold` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Injury` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `WellnessEntry` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "Injury" DROP CONSTRAINT "Injury_athleteId_fkey";

-- DropForeignKey
ALTER TABLE "WellnessEntry" DROP CONSTRAINT "WellnessEntry_athleteId_fkey";

-- AlterTable
ALTER TABLE "AthleteSessionData" DROP COLUMN "hrZone1",
DROP COLUMN "hrZone2",
DROP COLUMN "hrZone3",
DROP COLUMN "hrZone4",
DROP COLUMN "hrZone5",
DROP COLUMN "powerZone1",
DROP COLUMN "powerZone2",
DROP COLUMN "powerZone3",
DROP COLUMN "powerZone4",
DROP COLUMN "powerZone5",
DROP COLUMN "speedZone1",
DROP COLUMN "speedZone2",
DROP COLUMN "speedZone3",
DROP COLUMN "speedZone4",
DROP COLUMN "speedZone5";

-- DropTable
DROP TABLE "ClassificationThreshold";

-- DropTable
DROP TABLE "Injury";

-- DropTable
DROP TABLE "WellnessEntry";
