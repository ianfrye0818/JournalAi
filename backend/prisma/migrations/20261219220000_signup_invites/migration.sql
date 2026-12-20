-- Invite-only sign-up.
CREATE TABLE "signup_invite" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,

    CONSTRAINT "signup_invite_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "signup_invite_tokenHash_key" ON "signup_invite"("tokenHash");

-- CreateIndex
CREATE INDEX "signup_invite_userId_idx" ON "signup_invite"("userId");

-- AddForeignKey
ALTER TABLE "signup_invite" ADD CONSTRAINT "signup_invite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
