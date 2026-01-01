-- DropForeignKey
ALTER TABLE "Athlete" DROP CONSTRAINT "Athlete_coachId_fkey";

-- AlterTable
ALTER TABLE "Athlete" ALTER COLUMN "coachId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Athlete" ADD CONSTRAINT "Athlete_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE SET NULL ON UPDATE CASCADE;
