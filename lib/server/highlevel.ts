import type { Contact } from "../tax/validation";

export async function syncHighLevelContact(contact: Pick<Contact, "name" | "email">) {
  const token = process.env.GHL_PRIVATE_INTEGRATION_TOKEN?.trim();
  const locationId = process.env.GHL_LOCATION_ID?.trim();
  if (!token || !locationId) {
    if (token || locationId) console.warn("HighLevel contact sync requires both environment variables.");
    return;
  }

  try {
    const response = await fetch("https://services.leadconnectorhq.com/contacts/upsert", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Version: "v3",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        locationId,
        name: contact.name,
        email: contact.email,
        source: "Tax IQ Refund Estimator",
      }),
      redirect: "error",
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) console.warn("HighLevel contact sync rejected the request.", response.status);
    await response.body?.cancel();
  } catch {
    console.warn("HighLevel contact sync could not reach the API.");
  }
}
