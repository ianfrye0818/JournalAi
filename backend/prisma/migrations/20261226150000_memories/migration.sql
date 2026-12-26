-- Facts the AI picks out of finished days, so later interviews know about them.
CREATE TYPE "MemoryCategory" AS ENUM ('person', 'health', 'work', 'plan', 'home', 'interest', 'other');

-- CreateEnum
CREATE TYPE "MemoryStatus" AS ENUM ('active', 'resolved', 'forgotten');

-- AlterTable
ALTER TABLE "user" ADD COLUMN "memoryLockedUntil" TIMESTAMP(3),
ADD COLUMN "memoriesTidiedFor" TEXT;

-- AlterTable
ALTER TABLE "daily_session" ADD COLUMN "memorizedAt" TIMESTAMP(3);

-- Days from before this feature count as read, so deploying doesn't send the whole journal to the
-- AI. dist/backfill-memories.js reads them when someone asks for it.
UPDATE "daily_session" SET "memorizedAt" = (now() AT TIME ZONE 'UTC');

-- CreateTable
CREATE TABLE "memory" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "category" "MemoryCategory" NOT NULL,
    "status" "MemoryStatus" NOT NULL DEFAULT 'active',
    "firstMentionedOn" DATE NOT NULL,
    "lastMentionedOn" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "memory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "memory_userId_status_lastMentionedOn_idx" ON "memory"("userId", "status", "lastMentionedOn");

-- AddForeignKey
ALTER TABLE "memory" ADD CONSTRAINT "memory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
