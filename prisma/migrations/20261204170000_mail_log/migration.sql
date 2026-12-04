BEGIN;
CREATE TYPE "MailStatus" AS ENUM ('PENDING', 'ACCEPTED', 'FAILED', 'LOCAL');
CREATE TABLE "MailEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "recipient" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "status" "MailStatus" NOT NULL DEFAULT 'PENDING',
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MailEvent_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MailEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "MailEvent_userId_idx" ON "MailEvent"("userId");
CREATE INDEX "MailEvent_createdAt_id_idx" ON "MailEvent"("createdAt", "id");
CREATE INDEX "MailEvent_status_createdAt_idx" ON "MailEvent"("status", "createdAt");
COMMIT;
