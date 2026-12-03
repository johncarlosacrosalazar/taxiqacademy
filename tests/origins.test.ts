import { test } from "node:test";
import assert from "node:assert/strict";
import { getOriginConfig } from "../src/server/origins";

test("local development supports browser loopback aliases on the current port", () => {
  const config = getOriginConfig({
    NODE_ENV: "development",
    BETTER_AUTH_URL: "http://localhost:3000",
    PORT: "3000",
  });
  assert.deepEqual(config.trustedOrigins, [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://[::1]:3000",
  ]);
});

test("Next.js fallback port also updates callback URLs and the allowlist", () => {
  const config = getOriginConfig({
    NODE_ENV: "development",
    BETTER_AUTH_URL: "http://localhost:3000",
    PORT: "3001",
  });
  assert.equal(config.baseURL, "http://localhost:3001");
  assert.ok(config.trustedOrigins.includes("http://127.0.0.1:3001"));
  for (const origin of [
    "http://localhost:3000",
    "https://untrusted.example",
    "http://localhost.evil.test:3001",
    "null",
  ])
    assert.ok(!config.trustedOrigins.includes(origin));
});

test("production does not inherit development aliases or internal listening ports", () => {
  const config = getOriginConfig({
    NODE_ENV: "production",
    BETTER_AUTH_URL: "https://academy.example",
    PORT: "8080",
  });
  assert.equal(config.baseURL, "https://academy.example");
  assert.deepEqual(config.trustedOrigins, ["https://academy.example"]);
  assert.deepEqual(
    getOriginConfig({
      NODE_ENV: "production",
      BETTER_AUTH_URL: "http://localhost:3000",
    }).trustedOrigins,
    ["http://localhost:3000"],
  );
});

test("non-loopback development URLs stay explicitly configured", () => {
  assert.deepEqual(
    getOriginConfig({
      NODE_ENV: "development",
      BETTER_AUTH_URL: "https://academy.example",
      PORT: "3001",
    }).trustedOrigins,
    ["https://academy.example"],
  );
});
