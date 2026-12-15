import { db } from "../lib/server/db";
import { hashPassword } from "../lib/server/admin";

async function seed() {
  const username = "root";
  if (await db.adminUser.findUnique({ where: { username }, select: { username: true } })) {
    console.log("The root admin already exists.");
    return;
  }
  const password = process.env.ADMIN_ROOT_PASSWORD;
  if (!password || password.length < 16 || password.length > 128 || password === "REPLACE_WITH_A_STRONG_PASSWORD") {
    throw new Error("Set ADMIN_ROOT_PASSWORD to a unique password of 16–128 characters.");
  }
  await db.adminUser.upsert({
    where: { username },
    create: { username, passwordHash: await hashPassword(password) },
    update: {},
  });
  console.log("Root admin seeded. Sign in at /admin with your configured password.");
}

seed().catch((error: unknown) => {
  const message = error instanceof Error && error.message.startsWith("Set ADMIN_ROOT_PASSWORD")
    ? error.message : "Could not seed the root admin. Check DATABASE_URL and apply migrations.";
  console.error(message);
  process.exitCode = 1;
}).finally(() => db.$disconnect());
