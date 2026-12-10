import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { WordPressUser } from "./wordpress";

const cookieName = "tiqa_session";
const maxAge = 8 * 60 * 60;

export function sessionSecret() {
  const secret = process.env.AUTH_SESSION_SECRET;
  return secret && Buffer.byteLength(secret) >= 32 ? secret : null;
}

function signature(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest();
}

export async function createSession(user: WordPressUser, secret: string) {
  const expires = Math.floor(Date.now() / 1000) + maxAge;
  const payload = Buffer.from(JSON.stringify({ ...user, expires })).toString("base64url");
  const cookieStore = await cookies();
  cookieStore.set(cookieName, `${payload}.${signature(payload, secret).toString("base64url")}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  });
}

export async function readSession(): Promise<WordPressUser | null> {
  await connection();
  const secret = sessionSecret();
  const token = (await cookies()).get(cookieName)?.value;
  if (!secret || !token) return null;

  const [payload, tag, extra] = token.split(".");
  if (!payload || !tag || extra !== undefined) return null;
  const actual = Buffer.from(tag, "base64url");
  const expected = signature(payload, secret);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return null;
  }

  try {
    const { id, displayName, expires } = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof id !== "string" || typeof displayName !== "string" ||
        typeof expires !== "number" || expires <= Math.floor(Date.now() / 1000)) {
      return null;
    }
    return { id, displayName };
  } catch {
    return null;
  }
}

export async function clearSession() {
  (await cookies()).delete(cookieName);
}
