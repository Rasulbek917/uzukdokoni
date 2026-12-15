-- AlterTable
ALTER TABLE "User" ADD COLUMN     "onboardedAt" TIMESTAMP(3),
ADD COLUMN     "telegramId" BIGINT,
ADD COLUMN     "telegramUsername" TEXT;

-- CreateTable
CREATE TABLE "Identity" (
    "userId" TEXT NOT NULL,
    "data" TEXT NOT NULL,
    "consentAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Identity_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "TelegramLogin" (
    "id" TEXT NOT NULL,
    "startHash" TEXT NOT NULL,
    "secretHash" TEXT NOT NULL,
    "codeHash" TEXT,
    "telegramId" BIGINT,
    "username" TEXT,
    "name" TEXT,
    "phone" TEXT,
    "locale" TEXT NOT NULL DEFAULT 'uz',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "usedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TelegramLogin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TelegramLogin_startHash_key" ON "TelegramLogin"("startHash");

-- CreateIndex
CREATE UNIQUE INDEX "TelegramLogin_secretHash_key" ON "TelegramLogin"("secretHash");

-- CreateIndex
CREATE INDEX "TelegramLogin_telegramId_createdAt_idx" ON "TelegramLogin"("telegramId", "createdAt");

-- CreateIndex
CREATE INDEX "TelegramLogin_expiresAt_idx" ON "TelegramLogin"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "User_telegramId_key" ON "User"("telegramId");

-- AddForeignKey
ALTER TABLE "Identity" ADD CONSTRAINT "Identity_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

