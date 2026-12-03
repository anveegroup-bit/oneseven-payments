-- CreateEnum
CREATE TYPE "RequestMode" AS ENUM ('LINK', 'QR');

-- CreateEnum
CREATE TYPE "MandateFrequency" AS ENUM ('WEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "MandateStatus" AS ENUM ('REQUESTED', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "DebitStatus" AS ENUM ('SCHEDULED', 'COLLECTED', 'FAILED');

-- AlterEnum
ALTER TYPE "PaymentMethod" ADD VALUE 'NETBANKING';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "demo" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PaymentRequest" ADD COLUMN     "code" TEXT,
ADD COLUMN     "mode" "RequestMode" NOT NULL DEFAULT 'LINK',
ADD COLUMN     "payerPhone" TEXT,
ADD COLUMN     "remindedAt" TIMESTAMP(3),
ADD COLUMN     "reminders" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "Mandate" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "frequency" "MandateFrequency" NOT NULL DEFAULT 'MONTHLY',
    "instalments" INTEGER NOT NULL,
    "firstDebit" TIMESTAMP(3) NOT NULL,
    "purpose" TEXT,
    "code" TEXT NOT NULL,
    "status" "MandateStatus" NOT NULL DEFAULT 'REQUESTED',
    "upiApp" TEXT,
    "approvedAt" TIMESTAMP(3),
    "demo" BOOLEAN NOT NULL DEFAULT false,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Mandate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MandateDebit" (
    "id" TEXT NOT NULL,
    "mandateId" TEXT NOT NULL,
    "seq" INTEGER NOT NULL,
    "dueOn" TIMESTAMP(3) NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "status" "DebitStatus" NOT NULL DEFAULT 'SCHEDULED',
    "collectedAt" TIMESTAMP(3),
    "reference" TEXT,

    CONSTRAINT "MandateDebit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Mandate_code_key" ON "Mandate"("code");

-- CreateIndex
CREATE INDEX "Mandate_organizationId_status_idx" ON "Mandate"("organizationId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "MandateDebit_mandateId_seq_key" ON "MandateDebit"("mandateId", "seq");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRequest_code_key" ON "PaymentRequest"("code");

-- AddForeignKey
ALTER TABLE "Mandate" ADD CONSTRAINT "Mandate_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MandateDebit" ADD CONSTRAINT "MandateDebit_mandateId_fkey" FOREIGN KEY ("mandateId") REFERENCES "Mandate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

