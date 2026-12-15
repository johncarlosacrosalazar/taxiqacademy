import { z } from "zod";
import { taxRules } from "./rules";

export const contactSchema = z.strictObject({
  name: z.string().trim().min(2, "Enter your full name.").max(100, "Use 100 characters or fewer."),
  email: z.string().trim().max(254).pipe(z.email("Enter a valid email address.")),
  marketing: z.boolean(),
});

const money = z.string().trim().max(24).regex(
  /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/,
  "Enter a nonnegative dollar amount with up to two decimal places.",
).refine((value) => cents(value) <= 100_000_000, "Enter an amount of $1,000,000 or less.");

export function cents(value: string) {
  const [whole, fraction = ""] = value.replaceAll(",", "").split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export const taxSchema = z.strictObject({
  year: z.literal(taxRules.year),
  status: z.enum(["single", "joint", "household"]),
  wages: money,
  withheld: money,
  spouseWages: z.string().optional(),
  spouseWithheld: z.string().optional(),
  children: z.enum(["0", "1", "2", "3+"]),
  childCount: z.string().optional(),
  childEligibility: z.boolean(),
  householdEligibility: z.boolean(),
  inScope: z.boolean().refine(Boolean, "Confirm the estimator's eligibility requirements to continue."),
}).superRefine((value, ctx) => {
  const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
  if (value.status === "joint") {
    for (const field of ["spouseWages", "spouseWithheld"] as const) {
      const parsed = money.safeParse(value[field]?.trim() || undefined);
      if (!parsed.success) {
        issue(field, value[field]?.trim() ? parsed.error.issues[0].message : "Enter an amount, or 0.");
      }
    }
  }
  if (value.status === "household" && !value.householdEligibility) {
    issue("householdEligibility", "Confirm you meet the head of household rules shown.");
  }
  if (value.children !== "0" && !value.childEligibility) {
    issue("childEligibility", "Confirm the credit rules for every child counted.");
  }
  if (value.children === "3+" && !/^(?:[3-9]|[1-9]\d{1,5})$/.test(value.childCount ?? "")) {
    issue("childCount", "Enter the total number of qualifying children, at least 3.");
  }
});

export const saveSchema = z.strictObject({ contact: contactSchema, inputs: taxSchema, key: z.uuid() });
export type Contact = z.infer<typeof contactSchema>;
export type TaxInputs = z.infer<typeof taxSchema>;

export function normalizeInputs(input: TaxInputs) {
  const joint = input.status === "joint";
  return {
    year: input.year,
    status: input.status,
    wages: cents(input.wages),
    withheld: cents(input.withheld),
    spouseWages: joint ? cents(input.spouseWages?.trim() ?? "0") : 0,
    spouseWithheld: joint ? cents(input.spouseWithheld?.trim() ?? "0") : 0,
    children: Number(input.children === "3+" ? input.childCount : input.children),
    childEligibility: input.children !== "0" && input.childEligibility,
    householdEligibility: input.status === "household" && input.householdEligibility,
    inScope: input.inScope,
  };
}
