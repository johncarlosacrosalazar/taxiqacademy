import { calculateTax } from "@/lib/tax/calculate";
import { normalizeInputs, taxSchema } from "@/lib/tax/validation";
import { mutationError, readPayload, reply } from "@/lib/server/request";

export async function POST(request: Request) {
  const error = mutationError(request);
  if (error) return error;
  const payload = await readPayload(request).catch(() => null);
  const parsed = taxSchema.safeParse(payload);
  if (!parsed.success) return reply({ error: "Review your amounts and confirm your eligibility." }, 400);
  return reply(calculateTax(normalizeInputs(parsed.data)));
}
