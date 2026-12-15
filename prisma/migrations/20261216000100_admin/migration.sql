CREATE TABLE "AdminUser" (
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    CONSTRAINT "AdminUser_pkey" PRIMARY KEY ("username")
);

CREATE TABLE "AdminSession" (
    "tokenHash" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "AdminSession_pkey" PRIMARY KEY ("tokenHash")
);

CREATE INDEX "AdminSession_username_idx" ON "AdminSession"("username");
CREATE INDEX "AdminSession_expiresAt_idx" ON "AdminSession"("expiresAt");
ALTER TABLE "AdminSession" ADD CONSTRAINT "AdminSession_username_fkey"
    FOREIGN KEY ("username") REFERENCES "AdminUser"("username") ON DELETE CASCADE ON UPDATE CASCADE;
