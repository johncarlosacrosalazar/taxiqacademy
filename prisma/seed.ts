import { db } from "../lib/server/db";
import { ruleMetadata } from "../lib/server/save";

async function seed() {
  await db.taxRule.upsert({
    where: { version: ruleMetadata.version },
    create: ruleMetadata,
    update: {},
  });
  console.log(`Loaded tax rules ${ruleMetadata.version}`);
}

seed().catch(() => {
  console.error("Could not load the tax configuration. Check DATABASE_URL and apply migrations.");
  process.exitCode = 1;
}).finally(() => db.$disconnect());
