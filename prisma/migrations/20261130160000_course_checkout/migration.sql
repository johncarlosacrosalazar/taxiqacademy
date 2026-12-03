CREATE TABLE "CourseCheckout" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "courseId" TEXT NOT NULL,
  "revisionId" TEXT NOT NULL,
  "amountCents" INTEGER NOT NULL,
  "provider" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "stripeSessionId" TEXT,
  "runId" TEXT,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CourseCheckout_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CourseCheckout_revisionId_fkey" FOREIGN KEY ("revisionId") REFERENCES "CourseRevision"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "CourseCheckout_stripeSessionId_key" ON "CourseCheckout"("stripeSessionId");
CREATE INDEX "CourseCheckout_courseId_status_expiresAt_idx" ON "CourseCheckout"("courseId", "status", "expiresAt");
CREATE INDEX "CourseCheckout_userId_courseId_status_idx" ON "CourseCheckout"("userId", "courseId", "status");
