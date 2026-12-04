CREATE TABLE "StripeSettings" (
    "id" TEXT NOT NULL,
    "mode" TEXT NOT NULL,
    "secretKey" TEXT,
    "webhookSecret" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StripeSettings_pkey" PRIMARY KEY ("id")
);
