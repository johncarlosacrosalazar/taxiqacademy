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

export const additionalChildCounts = ["3", "4", "5", "6", "7", "8", "9", "10"] as const;
const additionalChildCount = z.enum(additionalChildCounts);
const optionalMoney = z.union([money, z.literal("")]).optional();

export const taxSchema = z.strictObject({
  year: z.literal(taxRules.year),
  status: z.enum(["single", "joint", "household"]),
  wages: money,
  withheld: money,
  spouseWages: z.string().optional(),
  spouseWithheld: z.string().optional(),
  businessReceipts: optionalMoney,
  businessExpenses: optionalMoney,
  socialSecurityWages: optionalMoney,
  spouseBusinessReceipts: optionalMoney,
  spouseBusinessExpenses: optionalMoney,
  spouseSocialSecurityWages: optionalMoney,
  estimatedPayments: optionalMoney,
  eitcChildren: z.enum(["", "0", "1", "2", "3+"]).optional(),
  eitcEligible: z.boolean().optional(),
  carePeople: z.enum(["", "1", "2+"]).optional(),
  careExpenses: optionalMoney,
  careEligible: z.boolean().optional(),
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
  if (value.children === "3+" && !additionalChildCount.safeParse(value.childCount).success) {
    issue("childCount", "Select a total from 3 to 10 qualifying children.");
  }
  if (value.eitcChildren && !value.eitcEligible) {
    issue("eitcEligible", "Confirm the Earned Income Tax Credit eligibility requirements.");
  }
  if (value.carePeople) {
    if (!value.careEligible) issue("careEligible", "Confirm the dependent care credit eligibility requirements.");
    if (!value.careExpenses || cents(value.careExpenses) === 0) {
      issue("careExpenses", "Enter the eligible care expenses you paid.");
    }
  }
  for (const person of [
    { wages: value.wages, receipts: value.businessReceipts, expenses: value.businessExpenses, box3: value.socialSecurityWages, field: "socialSecurityWages" },
    ...(value.status === "joint" ? [{
      wages: value.spouseWages, receipts: value.spouseBusinessReceipts, expenses: value.spouseBusinessExpenses,
      box3: value.spouseSocialSecurityWages, field: "spouseSocialSecurityWages",
    }] : []),
  ]) {
    if (optionalCents(person.wages) > 0 && optionalCents(person.receipts) > optionalCents(person.expenses) && !person.box3) {
      issue(person.field, "Enter W-2 Box 3 wages, or 0 if none.");
    }
  }
});

export const saveSchema = z.strictObject({ contact: contactSchema, inputs: taxSchema, key: z.uuid() });
export type Contact = z.infer<typeof contactSchema>;
export type TaxInputs = z.infer<typeof taxSchema>;

function optionalCents(value?: string) {
  return cents(value?.trim() || "0");
}

export function normalizeInputs(input: TaxInputs) {
  const joint = input.status === "joint";
  return {
    year: input.year,
    status: input.status,
    wages: cents(input.wages),
    withheld: cents(input.withheld),
    spouseWages: joint ? cents(input.spouseWages?.trim() ?? "0") : 0,
    spouseWithheld: joint ? cents(input.spouseWithheld?.trim() ?? "0") : 0,
    businessProfit: optionalCents(input.businessReceipts) - optionalCents(input.businessExpenses),
    businessReceipts: optionalCents(input.businessReceipts),
    businessExpenses: optionalCents(input.businessExpenses),
    socialSecurityWages: optionalCents(input.socialSecurityWages),
    spouseBusinessProfit: joint ? optionalCents(input.spouseBusinessReceipts) - optionalCents(input.spouseBusinessExpenses) : 0,
    spouseBusinessReceipts: joint ? optionalCents(input.spouseBusinessReceipts) : 0,
    spouseBusinessExpenses: joint ? optionalCents(input.spouseBusinessExpenses) : 0,
    spouseSocialSecurityWages: joint ? optionalCents(input.spouseSocialSecurityWages) : 0,
    estimatedPayments: optionalCents(input.estimatedPayments),
    eitcGroup: input.eitcChildren && input.eitcEligible ? Number(input.eitcChildren[0]) + 1 : 0,
    carePeople: input.carePeople && input.careEligible ? Number(input.carePeople[0]) : 0,
    careExpenses: input.carePeople && input.careEligible ? optionalCents(input.careExpenses) : 0,
    children: Number(input.children === "3+" ? input.childCount : input.children),
    childEligibility: input.children !== "0" && input.childEligibility,
    householdEligibility: input.status === "household" && input.householdEligibility,
    inScope: input.inScope,
  };
}
