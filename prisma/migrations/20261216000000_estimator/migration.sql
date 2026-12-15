-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Contact" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "marketingConsent" BOOLEAN NOT NULL,
    "marketingConsentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Contact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaxRule" (
    "version" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "verifiedOn" TEXT NOT NULL,
    "sources" JSONB NOT NULL,

    CONSTRAINT "TaxRule_pkey" PRIMARY KEY ("version")
);

-- CreateTable
CREATE TABLE "SavedEstimate" (
    "key" UUID NOT NULL,
    "contactId" TEXT NOT NULL,
    "taxYear" INTEGER NOT NULL,
    "ruleVersion" TEXT NOT NULL,
    "inputs" JSONB NOT NULL,
    "breakdown" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedEstimate_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "RateLimit" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE INDEX "SavedEstimate_contactId_idx" ON "SavedEstimate"("contactId");

-- CreateIndex
CREATE INDEX "RateLimit_expiresAt_idx" ON "RateLimit"("expiresAt");

-- AddForeignKey
ALTER TABLE "SavedEstimate" ADD CONSTRAINT "SavedEstimate_contactId_fkey" FOREIGN KEY ("contactId") REFERENCES "Contact"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedEstimate" ADD CONSTRAINT "SavedEstimate_ruleVersion_fkey" FOREIGN KEY ("ruleVersion") REFERENCES "TaxRule"("version") ON DELETE RESTRICT ON UPDATE CASCADE;
