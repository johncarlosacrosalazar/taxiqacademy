import { Prisma } from "@prisma/client";
import { takeRateSlot } from "./rate-limit";
import { calculateTax } from "../tax/calculate";
import { taxRules } from "../tax/rules";
import { normalizeInputs, saveSchema } from "../tax/validation";
import { db } from "./db";

export const ruleMetadata = {
  version: taxRules.version, year: taxRules.year, verifiedOn: taxRules.verifiedOn, sources: taxRules.sources,
};

export function takeSaveSlot(clientIp?: string) {
  return takeRateSlot("", clientIp, 10, clientIp ? 180 : 30);
}

export async function saveEstimate(payload: unknown) {
  const { key, inputs: raw, contact } = saveSchema.parse(payload);
  const inputs = normalizeInputs(raw);
  const breakdown = calculateTax(inputs);
  try {
    // The nested write is atomic, including when two requests race on the key.
    await db.savedEstimate.create({
      data: {
        key, taxYear: breakdown.year, inputs, breakdown,
        rule: { connect: { version: breakdown.version } },
        contact: { create: {
          name: contact.name, email: contact.email, marketingConsent: contact.marketing,
          marketingConsentAt: contact.marketing ? new Date() : null,
        } },
      },
      select: { key: true },
    });
    return "saved";
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    const existing = await db.savedEstimate.findUnique({ where: { key }, include: { contact: true } });
    const original = existing?.inputs as Record<string, unknown> | undefined;
    const legacy = existing?.ruleVersion === "us-federal-2026-v1";
    if (existing && (existing.ruleVersion === breakdown.version || legacy) && original &&
        Object.entries(inputs).every(([field, value]) =>
          original[field] === value || (legacy && original[field] === undefined && value === 0)) &&
        existing.contact.name === contact.name && existing.contact.email === contact.email &&
        existing.contact.marketingConsent === contact.marketing) return "saved";
    return "conflict";
  }
}
