import { PrismaClient } from "@prisma/client";

const globalDb = globalThis as typeof globalThis & { taxDb?: PrismaClient };
export const db = globalDb.taxDb ?? new PrismaClient({ log: [] });
if (process.env.NODE_ENV !== "production") globalDb.taxDb = db;
