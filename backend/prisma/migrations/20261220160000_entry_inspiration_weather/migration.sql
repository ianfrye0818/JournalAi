-- A quote or Bible verse and the weather on each entry, and the settings behind them.
CREATE TYPE "InspirationMode" AS ENUM ('off', 'quote', 'verse', 'either');

-- CreateEnum
CREATE TYPE "TemperatureUnit" AS ENUM ('fahrenheit', 'celsius');

-- AlterTable
ALTER TABLE "user" ADD COLUMN "inspirationMode" "InspirationMode" NOT NULL DEFAULT 'either',
ADD COLUMN "weatherPlace" TEXT,
ADD COLUMN "weatherLatitude" DOUBLE PRECISION,
ADD COLUMN "weatherLongitude" DOUBLE PRECISION,
ADD COLUMN "temperatureUnit" "TemperatureUnit" NOT NULL DEFAULT 'fahrenheit';

-- AlterTable
ALTER TABLE "entry" ADD COLUMN "inspiration" JSONB,
ADD COLUMN "weather" JSONB;
