import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient } from "../src/generated/prisma/client";
import { demoAccounts } from "./demo-accounts";

if (process.env.SEED_DEMO_ACCOUNTS !== "true") {
  console.log("Hosted demo account seeding is disabled.");
  process.exit(0);
}

const password = process.env.DEMO_ACCOUNT_PASSWORD;
const connectionString = process.env.DATABASE_URL;
if (!connectionString || !password || password.length < 24) {
  console.error("Demo seeding requires DATABASE_URL and a random DEMO_ACCOUNT_PASSWORD of at least 24 characters.");
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

try {
  const passwordHash = await hashPassword(password);
  await db.$transaction(
    demoAccounts.map((user) =>
      db.user.upsert({
        where: { id: user.id },
        update: {},
        create: {
          ...user,
          emailVerified: true,
          accounts: {
            create: {
              id: `account-${user.id}`,
              providerId: "credential",
              accountId: user.id,
              password: passwordHash,
            },
          },
        },
      }),
    ),
  );
  console.log("Hosted demo accounts are ready. Existing accounts were preserved.");
} finally {
  await db.$disconnect();
}
