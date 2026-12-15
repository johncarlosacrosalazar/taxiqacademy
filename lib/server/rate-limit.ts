import { createHash } from "node:crypto";
import { db } from "./db";

export async function takeRateSlot(namespace: string, clientIp: string | undefined, perClient: number, global: number) {
  const windowMs = 10 * 60_000;
  const now = new Date();
  const window = Math.floor(now.getTime() / windowMs);
  const expires = new Date((window + 1) * windowMs);
  const client = clientIp && createHash("sha256").update(`${window}:${clientIp}`).digest("hex");
  const limits = client ? [[client, perClient], ["global", global]] as const : [["global", global]] as const;
  return db.$transaction(async (tx) => {
    for (const [identity, limit] of limits) {
      const key = `${namespace}${window}:${identity}`;
      const rows = await tx.$queryRaw<{ count: number }[]>`
        INSERT INTO "RateLimit" ("key", "count", "expiresAt") VALUES (${key}, 1, ${expires})
        ON CONFLICT ("key") DO UPDATE SET "count" = "RateLimit"."count" + 1
        WHERE "RateLimit"."count" < ${limit} RETURNING "count"
      `;
      if (!rows.length) return false;
    }
    await tx.rateLimit.deleteMany({ where: { expiresAt: { lt: now } } });
    return true;
  });
}
