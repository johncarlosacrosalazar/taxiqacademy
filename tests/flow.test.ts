import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { POST as calculate } from "../app/api/calculate/route";
import { POST as save } from "../app/api/save/route";
import { db } from "../lib/server/db";
import { contactSchema, type TaxInputs } from "../lib/tax/validation";

const origin = "http://localhost:3000";
const inputs: TaxInputs = {
  year: 2026, status: "single", wages: "28500", withheld: "1500", children: "0",
  childEligibility: false, householdEligibility: false, inScope: true,
};

function request(path: string, payload: object, sender = origin, headers = {}) {
  return new Request(origin + path, {
    method: "POST",
    headers: { origin: sender, "content-type": "application/json", ...headers },
    body: JSON.stringify(payload),
  });
}

test("contact to estimate, server validation, and cross-origin protection", async () => {
  process.env.APP_ORIGIN = `${origin}/`;
  assert.equal(contactSchema.safeParse({ name: "Synthetic Person", email: "sample@example.test", marketing: false }).success, true);
  const calculated = await calculate(request("/api/calculate", inputs));
  assert.equal(calculated.status, 200);
  assert.equal((await calculated.json()).net, 26000);
  assert.equal((await calculate(request("/api/calculate", { ...inputs, wages: "-100" }))).status, 400);
  assert.equal((await save(request("/api/save", {}, "https://unrelated.test"))).status, 403);
  assert.equal((await save(request("/api/save", {}, origin, { "sec-fetch-site": "cross-site" }))).status, 403);
  assert.equal((await save(request("/api/save", { test: "x".repeat(4100) }))).status, 400);
});

test("PostgreSQL save recalculates, deduplicates concurrent requests, and records consent", {
  skip: process.env.RUN_DB_TESTS !== "1" && "Set RUN_DB_TESTS=1 with a disposable migrated, seeded PostgreSQL database",
}, async () => {
  const key = randomUUID();
  const email = `${key}@example.test`;
  const consentKey = randomUUID();
  const contact = { name: "Synthetic Person", email, marketing: false };
  const payload = { contact, key, inputs };
  process.env.APP_ORIGIN = origin;
  try {
    assert.equal(await db.contact.count({ where: { email } }), 0);
    assert.equal((await calculate(request("/api/calculate", inputs))).status, 200);
    assert.equal(await db.contact.count({ where: { email } }), 0);
    assert.equal((await save(request("/api/save", { ...payload, net: 999999 }))).status, 400);
    const responses = await Promise.all(Array.from({ length: 3 }, () => save(request("/api/save", payload))));
    assert.deepEqual(responses.map((response) => response.status), [200, 200, 200]);
    assert.equal(await db.contact.count({ where: { email } }), 1);
    const record = await db.savedEstimate.findUniqueOrThrow({ where: { key }, include: { contact: true, rule: true } });
    assert.equal(record.taxYear, 2026);
    assert.equal(record.rule.version, "us-federal-2026-v2");
    assert.equal((record.breakdown as { net: number }).net, 26000);
    assert.equal(record.contact.marketingConsent, false);
    assert.equal(record.contact.marketingConsentAt, null);
    assert.equal((await save(request("/api/save", { ...payload, inputs: { ...inputs, wages: "100" } }))).status, 409);
    assert.equal((await save(request("/api/save", { ...payload, key: consentKey, contact: { ...contact, marketing: true } }))).status, 200);
    const consenting = await db.savedEstimate.findUniqueOrThrow({ where: { key: consentKey }, include: { contact: true } });
    assert.ok(consenting.contact.marketingConsentAt instanceof Date);
  } finally {
    await db.contact.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
