-- DropIndex
DROP INDEX "PropagationGuide_speciesId_method_key";

-- AlterTable
ALTER TABLE "Diagnosis" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'es';

-- AlterTable
ALTER TABLE "PropagationGuide" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'es';

-- AlterTable
ALTER TABLE "Species" ADD COLUMN     "commonNamesEn" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "profileEn" JSONB,
ADD COLUMN     "profileEnVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "language" TEXT NOT NULL DEFAULT 'es';

-- CreateIndex
CREATE UNIQUE INDEX "PropagationGuide_speciesId_method_language_key" ON "PropagationGuide"("speciesId", "method", "language");
