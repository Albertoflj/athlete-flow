-- AlterEnum
-- This must be in a separate transaction from using the enum value
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'UNDETERMINED';

