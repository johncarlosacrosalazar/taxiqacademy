ALTER TABLE "AuditLog" ADD COLUMN "subjectId" TEXT;

UPDATE "AuditLog" SET "subjectId" = "targetId"
WHERE "action" IN ('MANUAL_ENROLLMENT', 'ADMIN_INSTRUCTOR', 'ADMIN_STUDENT', 'ADMIN_RESTART', 'ADMIN_RESTORE');

UPDATE "AuditLog" AS audit SET "subjectId" = application."userId"
FROM "InstructorApplication" AS application
WHERE audit."action" IN ('APPLICATION_APPROVE', 'APPLICATION_REJECT') AND audit."targetId" = application.id;

UPDATE "AuditLog" AS audit SET "subjectId" = enrollment."userId"
FROM "Enrollment" AS enrollment
WHERE audit."action" = 'ENROLLMENT_REVOKED' AND audit."targetId" = enrollment.id;

CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");
CREATE INDEX "AuditLog_subjectId_createdAt_idx" ON "AuditLog"("subjectId", "createdAt");
