import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
const globalDb = globalThis as unknown as {
  academyDb?: PrismaClient;
  academyDbSchemaVersion?: number;
};
// Refresh the cached client after Prisma schema changes.
const schemaVersion = 10;
if (globalDb.academyDb && globalDb.academyDbSchemaVersion !== schemaVersion) {
  void globalDb.academyDb.$disconnect();
  globalDb.academyDb = undefined;
}
export const db =
  globalDb.academyDb ??
  new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
if (process.env.NODE_ENV !== "production") {
  globalDb.academyDb = db;
  globalDb.academyDbSchemaVersion = schemaVersion;
}
