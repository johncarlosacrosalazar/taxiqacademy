import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { authFetch } from "./http";

const base = new URL(process.env.TEST_BASE_URL ?? "http://localhost:3000");
if (!["localhost", "127.0.0.1"].includes(base.hostname))
  throw new Error(
    "Origin regression checks require the local development server.",
  );

test("admin sign-in and authenticated API requests accept both local browser addresses", async () => {
  const { password } = JSON.parse(
    readFileSync(".local/demo-accounts.json", "utf8"),
  );
  for (const hostname of ["localhost", "127.0.0.1"]) {
    const url = new URL(base);
    url.hostname = hostname;
    const origin = url.origin;
    const login = await authFetch(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: origin },
      body: JSON.stringify({ email: "admin@theacademy.local", password }),
    });
    assert.equal(login.status, 200, `Sign-in failed from ${origin}`);
    const cookie = login.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    assert.ok(cookie);
    const mutation = await fetch(
      `${origin}/api/v1/courses/origin-test-missing-course/enroll`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: origin,
          Cookie: cookie,
        },
        body: "{}",
      },
    );
    // The missing course is intentional: 404 proves that origin validation and
    // authentication passed without modifying a learner's enrollment.
    assert.equal(mutation.status, 404);

    const foreignOrigin = "https://untrusted.example";
    const rejected = await fetch(
      `${origin}/api/v1/courses/origin-test-missing-course/enroll`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Origin: foreignOrigin,
          Cookie: cookie,
        },
        body: "{}",
      },
    );
    assert.equal(rejected.status, 403);
    const authRejected = await authFetch(`${origin}/api/auth/sign-in/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: foreignOrigin,
        Cookie: cookie,
      },
      body: JSON.stringify({ email: "admin@theacademy.local", password }),
    });
    assert.equal(authRejected.status, 403);
    assert.equal((await authRejected.json()).code, "INVALID_ORIGIN");
  }
});
