-- CreateTable
CREATE TABLE "AiEvent" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL,
    "error" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "ms" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiImage" (
    "id" TEXT NOT NULL,
    "productId" TEXT,
    "sourceUrl" TEXT,
    "style" TEXT NOT NULL,
    "note" TEXT,
    "model" TEXT NOT NULL,
    "data" BYTEA NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "usedUrl" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AiEvent_createdAt_idx" ON "AiEvent"("createdAt");

-- CreateIndex
CREATE INDEX "AiEvent_kind_createdAt_idx" ON "AiEvent"("kind", "createdAt");

-- CreateIndex
CREATE INDEX "AiImage_createdAt_idx" ON "AiImage"("createdAt");

-- CreateIndex
CREATE INDEX "AiImage_productId_createdAt_idx" ON "AiImage"("productId", "createdAt");
