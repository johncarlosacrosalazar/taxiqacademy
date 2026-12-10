"use server";

import { redirect } from "next/navigation";
import { authenticateWordPress } from "./wordpress";
import { clearSession, createSession, sessionSecret } from "./session";

const invalid = "That username, email, or password is incorrect.";
const unavailable = "Sign-in is temporarily unavailable.";
const attempts = new Map<string, number>();
let windowEnds = 0;
let totalAttempts = 0;

function allowAttempt(identifier: string) {
  const now = Date.now();
  if (now >= windowEnds) {
    attempts.clear();
    totalAttempts = 0;
    windowEnds = now + 60_000;
  }

  const key = identifier.toLowerCase();
  const count = attempts.get(key) ?? 0;
  if (count >= 6 || totalAttempts >= 90) return false;
  attempts.set(key, count + 1);
  totalAttempts++;
  return true;
}

export async function login(_previous: string | null, formData: FormData) {
  const identifier = formData.get("identifier");
  const password = formData.get("password");
  if (typeof identifier !== "string" || !identifier.trim() || identifier.length > 100 ||
      typeof password !== "string" || !password || Buffer.byteLength(password) > 4096) {
    return invalid;
  }

  const account = identifier.trim();
  if (!allowAttempt(account)) return "Too many sign-in attempts. Try again in a minute.";
  const secret = sessionSecret();
  if (!secret) return unavailable;

  try {
    const user = await authenticateWordPress(account, password);
    if (!user) return invalid;
    await createSession(user, secret);
  } catch {
    return unavailable;
  }
  redirect("/login");
}

export async function logout() {
  await clearSession();
  redirect("/login");
}
