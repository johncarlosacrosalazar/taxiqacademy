import assert from "node:assert/strict";
import test from "node:test";
import { syncHighLevelContact } from "../lib/server/highlevel";

test("upserts only the contact fields when HighLevel is configured", async (t) => {
  const previousToken = process.env.GHL_PRIVATE_INTEGRATION_TOKEN;
  const previousLocation = process.env.GHL_LOCATION_ID;
  t.after(() => {
    if (previousToken === undefined) delete process.env.GHL_PRIVATE_INTEGRATION_TOKEN;
    else process.env.GHL_PRIVATE_INTEGRATION_TOKEN = previousToken;
    if (previousLocation === undefined) delete process.env.GHL_LOCATION_ID;
    else process.env.GHL_LOCATION_ID = previousLocation;
  });

  const contact = { name: "Synthetic Person", email: "sample@example.test", marketing: false };
  const mockedFetch = t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 201 }));

  delete process.env.GHL_PRIVATE_INTEGRATION_TOKEN;
  delete process.env.GHL_LOCATION_ID;
  await syncHighLevelContact(contact);
  assert.equal(mockedFetch.mock.callCount(), 0);

  process.env.GHL_PRIVATE_INTEGRATION_TOKEN = "test-token";
  process.env.GHL_LOCATION_ID = "test-location";
  await syncHighLevelContact(contact);
  assert.equal(mockedFetch.mock.callCount(), 1);
  const [url, options] = mockedFetch.mock.calls[0].arguments as unknown as [string, RequestInit];
  assert.equal(url, "https://services.leadconnectorhq.com/contacts/upsert");
  assert.equal(options.method, "POST");
  assert.equal(new Headers(options.headers).get("authorization"), "Bearer test-token");
  assert.equal(new Headers(options.headers).get("version"), "v3");
  assert.deepEqual(JSON.parse(String(options.body)), {
    locationId: "test-location",
    name: contact.name,
    email: contact.email,
    source: "Tax IQ Refund Estimator",
  });

  const warning = t.mock.method(console, "warn", () => {});
  mockedFetch.mock.mockImplementation(async () => new Response(null, { status: 503 }));
  await syncHighLevelContact(contact);
  assert.equal(warning.mock.callCount(), 1);
});
