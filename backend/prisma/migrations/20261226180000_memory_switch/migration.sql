-- Lets someone turn memory off: nothing new is saved and interviews don't use what's there.
ALTER TABLE "user" ADD COLUMN "memoryEnabled" BOOLEAN NOT NULL DEFAULT true;
