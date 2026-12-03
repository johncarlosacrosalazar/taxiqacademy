import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { hashPassword } from "better-auth/crypto";
import { auth } from "../../src/server/auth";
import { db } from "../../src/server/db";
import { getOriginConfig } from "../../src/server/origins";

function cookies(response: Response, previous = "") {
  const result = new Map(
    previous
      .split("; ")
      .filter(Boolean)
      .map((pair) => {
        const separator = pair.indexOf("=");
        return [pair.slice(0, separator), pair.slice(separator + 1)];
      }),
  );
  for (const entry of response.headers.getSetCookie()) {
    const pair = entry.split(";", 1)[0];
    const separator = pair.indexOf("=");
    result.set(pair.slice(0, separator), pair.slice(separator + 1));
  }
  return [...result].map(([key, value]) => `${key}=${value}`).join("; ");
}

test("only an admin can switch into an active learner and return to the original session", async () => {
  const adminId = randomUUID();
  const learnerId = randomUUID();
  const deletedId = randomUUID();
  const ids = [adminId, learnerId, deletedId];
  const email = (id: string) => `${id}@theacademy.local`;
  const password = randomUUID();
  const origin = getOriginConfig().baseURL;
  const headers = (cookie = "", requestOrigin = origin) =>
    new Headers({ origin: requestOrigin, cookie });
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(
      new URL(process.env.DATABASE_URL!).hostname,
    ),
  );

  try {
    const hash = await hashPassword(password);
    for (const id of ids) {
      await db.user.create({
        data: {
          id,
          email: email(id),
          emailVerified: true,
          name: "Account test",
          roles: id === adminId ? ["ADMIN"] : ["STUDENT"],
          deletedAt: id === deletedId ? new Date() : null,
          accounts: {
            create: {
              id: randomUUID(),
              accountId: id,
              providerId: "credential",
              password: hash,
            },
          },
        },
      });
    }
    const signIn = async (id: string) => {
      const response = await auth.api.signInEmail({
        body: { email: email(id), password },
        headers: headers(),
        asResponse: true,
      });
      assert.equal(response.status, 200);
      return cookies(response);
    };
    const learnerCookie = await signIn(learnerId);
    const adminCookie = await signIn(adminId);
    const original = await auth.api.getSession({
      headers: headers(adminCookie),
    });
    const switchTo = (userId: string, cookie: string, requestOrigin?: string) =>
      auth.api.logInAs({
        body: { userId },
        headers: headers(cookie, requestOrigin),
        asResponse: true,
      });
    assert.equal((await switchTo(learnerId, learnerCookie)).status, 403);
    assert.equal((await switchTo(adminId, adminCookie)).status, 403);
    assert.equal((await switchTo(deletedId, adminCookie)).status, 404);
    assert.equal(
      (await switchTo(learnerId, adminCookie, "https://example.invalid"))
        .status,
      403,
    );

    const switched = await switchTo(learnerId, adminCookie);
    assert.equal(switched.status, 200);
    const switchedCookie = cookies(switched, adminCookie);
    const session = await auth.api.getSession({
      headers: headers(switchedCookie),
    });
    assert.equal(session?.user.id, learnerId);
    assert.equal(session.session.impersonatedBy, adminId);
    assert.ok(session.session.expiresAt.getTime() <= Date.now() + 3600_000);
    assert.equal((await switchTo(learnerId, switchedCookie)).status, 403);
    const updateHeaders = headers(switchedCookie);
    updateHeaders.set("Content-Type", "application/json");
    const update = await auth.handler(
      new Request(`${origin}/api/auth/update-user`, {
        method: "POST",
        headers: updateHeaders,
        body: JSON.stringify({ name: "Changed" }),
      }),
    );
    assert.equal(update.status, 403);
    assert.equal(
      (
        await auth.api.returnToAdmin({
          headers: headers(learnerCookie),
          asResponse: true,
        })
      ).status,
      403,
    );

    const returned = await auth.api.returnToAdmin({
      headers: headers(switchedCookie),
      asResponse: true,
    });
    assert.equal(returned.status, 200);
    const restored = await auth.api.getSession({
      headers: headers(cookies(returned, switchedCookie)),
    });
    assert.equal(restored?.user.id, adminId);
    assert.equal(restored.session.id, original?.session.id);
    assert.equal(
      await db.session.count({ where: { id: session.session.id } }),
      0,
    );
    assert.equal(
      await db.auditLog.count({
        where: {
          actorId: adminId,
          subjectId: learnerId,
          action: { in: ["IMPERSONATION_STARTED", "IMPERSONATION_ENDED"] },
        },
      }),
      2,
    );
  } finally {
    await db.auditLog.deleteMany({ where: { actorId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
  }
});
