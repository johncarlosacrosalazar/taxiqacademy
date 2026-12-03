import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, unlinkSync } from "node:fs";
import { PrismaClient } from "../../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { authFetch } from "./http";
const base = process.env.TEST_BASE_URL ?? "http://localhost:3000";
if (
  !["localhost", "127.0.0.1"].includes(new URL(base).hostname) ||
  process.env.MAIL_MODE !== "local"
)
  throw new Error(
    "Auth tests require a local development application and local mail delivery.",
  );
test("registration verification and password recovery use the local mail adapter", async () => {
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const email = `auth-test-${randomUUID()}@theacademy.local`;
  const password = randomUUID() + "-Test";
  const messages: string[] = [];
  const post = (path: string, body: unknown) =>
    authFetch(`${base}/api/auth/${path}`, {
      method: "POST",
      headers: { Origin: base, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const findMail = (subject: string) => {
    for (const file of readdirSync(".local/mail")) {
      const message = JSON.parse(readFileSync(`.local/mail/${file}`, "utf8"));
      if (message.to === email && message.subject === subject) {
        messages.push(file);
        return message;
      }
    }
    throw new Error(`Expected local message: ${subject}`);
  };
  try {
    const signup = await post("sign-up/email", {
      email,
      password,
      name: "Authentication test",
      callbackURL: "/dashboard",
    });
    assert.equal(signup.status, 200);
    const blocked = await post("sign-in/email", { email, password });
    assert.equal(blocked.status, 403);
    const verifyMail = findMail("Verify your TAX IQ ACADEMY account");
    const verifyUrl = verifyMail.text.match(/https?:\/\/\S+/)[0];
    assert.equal(new URL(verifyUrl).origin, base);
    const verification = await fetch(verifyUrl, { redirect: "manual" });
    assert.ok([200, 302, 303].includes(verification.status));
    assert.equal(
      (await db.user.findUniqueOrThrow({ where: { email } })).emailVerified,
      true,
    );
    const signIn = await post("sign-in/email", { email, password });
    assert.equal(signIn.status, 200);
    const cookie = signIn.headers
      .getSetCookie()
      .map((entry) => entry.split(";")[0])
      .join("; ");
    const photoUrl = base + "/api/profile-photo";
    const headers = { Origin: base, Cookie: cookie };
    const image = await sharp({
      create: { width: 8, height: 8, channels: 3, background: "#021d44" },
    })
      .png()
      .toBuffer();
    assert.equal(
      (
        await fetch(photoUrl, {
          method: "PUT",
          headers: { Origin: base },
          body: image,
        })
      ).status,
      401,
    );
    assert.equal(
      (
        await fetch(photoUrl, {
          method: "PUT",
          headers: { ...headers, Origin: "https://example.invalid" },
          body: image,
        })
      ).status,
      403,
    );
    assert.equal(
      (await fetch(photoUrl, { method: "PUT", headers, body: "not an image" }))
        .status,
      400,
    );
    assert.equal(
      (await fetch(photoUrl, { method: "PUT", headers, body: image })).status,
      204,
    );
    const dashboard = await fetch(base + "/dashboard", {
      headers: { Cookie: cookie },
    });
    assert.equal(dashboard.status, 200);
    const dashboardHtml = await dashboard.text();
    assert.ok(dashboardHtml.includes(email));
    assert.ok(dashboardHtml.includes('src="data:image/webp;base64,'));
    assert.equal(
      (await fetch(photoUrl, { method: "DELETE", headers })).status,
      204,
    );
    const updatedAccount = await db.user.findUniqueOrThrow({
      where: { email },
    });
    assert.equal(updatedAccount.profilePhoto, null);
    const signOut = await authFetch(base + "/api/auth/sign-out", {
      method: "POST",
      headers: { Origin: base, Cookie: cookie },
    });
    assert.equal(signOut.status, 200);
    const { id: accountId } = await db.user.findUniqueOrThrow({
      where: { email },
    });
    const activity = await db.auditLog.findMany({
      where: { actorId: accountId },
    });
    for (const action of [
      "ACCOUNT_REGISTERED",
      "EMAIL_VERIFIED",
      "SIGNED_IN",
      "SIGNED_OUT",
      "PROFILE_PHOTO_UPDATED",
      "PROFILE_PHOTO_REMOVED",
    ]) {
      assert.ok(
        activity.some((entry) => entry.action === action),
        "Missing " + action,
      );
    }
    assert.equal(
      (
        await post("request-password-reset", {
          email,
          redirectTo: "/reset-password",
        })
      ).status,
      200,
    );
    const resetMail = findMail("Reset your TAX IQ ACADEMY password");
    assert.ok(resetMail.text.includes("/api/auth/reset-password/"));
  } finally {
    const account = await db.user.findUnique({ where: { email } });
    if (account) {
      await db.auditLog.deleteMany({ where: { actorId: account.id } });
      await db.user.delete({ where: { id: account.id } });
    }
    for (const file of new Set(messages)) unlinkSync(`.local/mail/${file}`);
    await db.$disconnect();
  }
});
