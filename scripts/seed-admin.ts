import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const [email, verification, ...extra] = process.argv.slice(2);
const verifyEmail = verification === "--verify-email";

if (!email || !email.includes("@") || (verification && !verifyEmail) || extra.length) {
  console.error("Usage: npm run db:seed:admin -- <registered-email> [--verify-email]");
  process.exit(1);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error("DATABASE_URL is required.");
  process.exit(1);
}

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

try {
  const updated = await db.$executeRaw`
    UPDATE "user"
    SET roles = CASE WHEN 'ADMIN' = ANY(roles) THEN roles ELSE array_append(roles, 'ADMIN') END,
        "emailVerified" = "emailVerified" OR ${verifyEmail},
        "updatedAt" = CURRENT_TIMESTAMP
    WHERE email = ${email.trim().toLowerCase()}
  `;
  if (updated !== 1) {
    console.error("No user matched that email. Register the account first and check DATABASE_URL.");
    process.exitCode = 1;
  } else {
    console.log("Admin role granted.", verifyEmail ? "Email marked verified." : "");
  }
} catch {
  console.error("Could not update the account. Check the database connection and migrations.");
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
