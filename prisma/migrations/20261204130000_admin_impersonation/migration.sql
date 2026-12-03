BEGIN;
ALTER TABLE "session" ADD COLUMN "impersonatedBy" TEXT;
ALTER TABLE "session" ADD CONSTRAINT "session_impersonatedBy_fkey"
  FOREIGN KEY ("impersonatedBy") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE INDEX "session_impersonatedBy_idx" ON "session"("impersonatedBy");
COMMIT;
