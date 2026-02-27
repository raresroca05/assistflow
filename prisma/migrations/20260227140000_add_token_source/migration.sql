-- CreateEnum
CREATE TYPE "TokenSource" AS ENUM ('CHAT', 'WORKFLOW');

-- Drop old unique index
DROP INDEX "TokenUsage_userId_year_month_key";

-- Add source column with default CHAT for existing rows
ALTER TABLE "TokenUsage" ADD COLUMN "source" "TokenSource" NOT NULL DEFAULT 'CHAT';

-- Create new unique constraint including source
CREATE UNIQUE INDEX "TokenUsage_userId_year_month_source_key" ON "TokenUsage"("userId", "year", "month", "source");
