-- AlterTable
ALTER TABLE "User" ADD COLUMN     "diagnosisCredits" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "premiumProduct" TEXT,
ADD COLUMN     "premiumUntil" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "BillingGrant" (
    "id" TEXT NOT NULL,
    "userId" UUID NOT NULL,
    "productId" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BillingGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BillingGrant_userId_idx" ON "BillingGrant"("userId");

-- AddForeignKey
ALTER TABLE "BillingGrant" ADD CONSTRAINT "BillingGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
