-- Photos on a day; the files themselves are in the R2 bucket.
CREATE TABLE "photo" (
    "id" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,

    CONSTRAINT "photo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "photo_userId_idx" ON "photo"("userId");

-- CreateIndex
CREATE INDEX "photo_sessionId_idx" ON "photo"("sessionId");

-- AddForeignKey
ALTER TABLE "photo" ADD CONSTRAINT "photo_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo" ADD CONSTRAINT "photo_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "daily_session"("id") ON DELETE CASCADE ON UPDATE CASCADE;
