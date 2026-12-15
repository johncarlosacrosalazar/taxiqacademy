import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { db } from "./db";

const derive = promisify(scrypt);
export const adminCookie = "tiqa_admin";
const sessionMs = 8 * 60 * 60 * 1000;
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const validToken = (token?: string): token is string => !!token && /^[a-f0-9]{64}$/.test(token);

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 64) as Buffer;
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function signInAdmin(username: string, password: string) {
  const admin = await db.adminUser.findUnique({ where: { username } });
  const [salt, expected] = (admin?.passwordHash ?? `${"0".repeat(32)}:${"0".repeat(128)}`).split(":");
  const key = await derive(password, Buffer.from(salt, "hex"), 64) as Buffer;
  const hash = Buffer.from(expected, "hex");
  if (hash.length !== key.length || !timingSafeEqual(hash, key) || !admin) return null;

  const token = randomBytes(32).toString("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + sessionMs);
  await db.$transaction(async (tx) => {
    await tx.adminSession.deleteMany({ where: { expiresAt: { lte: now } } });
    await tx.adminSession.create({ data: { tokenHash: tokenHash(token), username, expiresAt } });
  });
  return { token, expiresAt };
}

export async function readAdmin(token?: string) {
  if (!validToken(token)) return null;
  return db.adminSession.findFirst({
    where: { tokenHash: tokenHash(token), expiresAt: { gt: new Date() } },
    select: { username: true },
  });
}

export async function signOutAdmin(token?: string) {
  if (validToken(token)) await db.adminSession.deleteMany({ where: { tokenHash: tokenHash(token) } });
}
