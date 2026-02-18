/*
  Warnings:

  - You are about to drop the `GroupAthlete` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "GroupAthlete" DROP CONSTRAINT "GroupAthlete_athleteId_fkey";

-- DropForeignKey
ALTER TABLE "GroupAthlete" DROP CONSTRAINT "GroupAthlete_groupId_fkey";

-- AlterTable
ALTER TABLE "Athlete" ADD COLUMN     "groupId" INTEGER;

-- DropTable
DROP TABLE "GroupAthlete";

-- AddForeignKey
ALTER TABLE "Athlete" ADD CONSTRAINT "Athlete_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "Group"("id") ON DELETE SET NULL ON UPDATE CASCADE;
