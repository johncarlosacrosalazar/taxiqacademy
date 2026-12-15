import { mutationError, readPayload, reply, trustedIp } from "@/lib/server/request";
import { syncHighLevelContact } from "@/lib/server/highlevel";
import { saveEstimate, takeSaveSlot } from "@/lib/server/save";
import { saveSchema } from "@/lib/tax/validation";

export async function POST(request: Request) {
  const error = mutationError(request);
  if (error) return error;
  const payload = await readPayload(request).catch(() => null);
  const parsed = saveSchema.safeParse(payload);
  if (!parsed.success) return reply({ error: "Review your contact and estimate information." }, 400);
  try {
    if (!await takeSaveSlot(trustedIp(request))) {
      return reply({ error: "Too many save attempts. Please try again in a few minutes." }, 429);
    }
    if (await saveEstimate(parsed.data) === "conflict") {
      return reply({ error: "This estimate changed. Return to your inputs and calculate again." }, 409);
    }
    await syncHighLevelContact(parsed.data.contact);
    return reply({ saved: true });
  } catch {
    return reply({ error: "We couldn't save your estimate. Please try again." }, 503);
  }
}
