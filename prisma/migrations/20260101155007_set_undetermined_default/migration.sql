-- AlterTable
-- This must be in a separate transaction after the enum value is added
ALTER TABLE "User" ALTER COLUMN "role" SET DEFAULT 'UNDETERMINED';

