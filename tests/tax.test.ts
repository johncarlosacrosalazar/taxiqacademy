import assert from "node:assert/strict";
import test from "node:test";
import { calculateTax } from "../lib/tax/calculate";
import { cents, contactSchema, normalizeInputs, taxSchema, type TaxInputs } from "../lib/tax/validation";

export const base: TaxInputs = {
  year: 2026, status: "single", wages: "0", withheld: "0",
  children: "0", childEligibility: false, householdEligibility: false, inScope: true,
};
const estimate = (changes: Partial<TaxInputs> = {}) =>
  calculateTax(normalizeInputs(taxSchema.parse({ ...base, ...changes })));

test("applies marginal rates to the cents on either side of each single bracket", () => {
  const brackets = [
    [12400, 1240, .10, .12], [50400, 5800, .12, .22], [105700, 17966, .22, .24],
    [201775, 41024, .24, .32], [256225, 58448, .32, .35], [640600, 192979.25, .35, .37],
  ];
  for (const [boundary, tax, below, above] of brackets) {
    const wages = 16100 + boundary;
    assert.equal(estimate({ wages: String(wages) }).taxBeforeCredits, tax * 100);
    assert.equal(estimate({ wages: String(wages - 1) }).taxBeforeCredits, Math.round((tax - below) * 100));
    assert.equal(estimate({ wages: String(wages + 1) }).taxBeforeCredits, Math.round((tax + above) * 100));
  }
});

test("supports the basic deductions for all three statuses and combines both spouses' W-2s", () => {
  assert.equal(estimate().deduction, 1610000);
  const joint = estimate({ status: "joint", wages: "25000", spouseWages: "32000", spouseWithheld: "125" });
  assert.equal(joint.wages, 5700000);
  assert.equal(joint.deduction, 3220000);
  assert.equal(joint.withholding, 12500);
  assert.equal(joint.taxBeforeCredits, 248000);
  const household = estimate({ status: "household", householdEligibility: true, wages: "41851" });
  assert.equal(household.deduction, 2415000);
  assert.equal(household.taxBeforeCredits, 177012);
});

test("handles zero income, refunds, and balance due", () => {
  assert.equal(estimate().net, 0);
  assert.equal(estimate({ wages: "28500", withheld: "1500" }).net, 26000);
  assert.equal(estimate({ wages: "28500" }).net, -124000);
});

test("calculates Schedule C profit, self-employment tax, deductions, and payments", () => {
  const result = estimate({ businessReceipts: "12000", businessExpenses: "2000", estimatedPayments: "1000" });
  assert.equal(result.businessProfit, 1_000_000);
  assert.equal(result.seTax, 141_296);
  assert.equal(result.seDeduction, 70_648);
  assert.equal(result.agi, 929_352);
  assert.equal(result.net, -41_296);
  assert.equal(estimate({ businessReceipts: "400" }).seTax, 0);
  assert.equal(estimate({ wages: "30000", businessExpenses: "1000" }).agi, 2_900_000);
  assert.equal(estimate({ wages: "30000", businessReceipts: "10000", socialSecurityWages: "30000" }).qbiDeduction, 185_870);
  assert.equal(estimate({ wages: "190000", businessReceipts: "10000", socialSecurityWages: "190000" }).seTax, 26_782);
  assert.throws(() => estimate({ wages: "30000", businessReceipts: "10000" }));
});

test("estimates the refundable Earned Income Tax Credit using a separate child count", () => {
  const eitc = { eitcChildren: "1", eitcEligible: true } as const;
  assert.equal(estimate({ ...eitc, wages: "2000", withheld: "1000" }).net, 168_000);
  assert.equal(estimate({ ...eitc, wages: "15000" }).eitc, 442_700);
  assert.equal(estimate({ ...eitc, wages: "51593" }).eitc, 0);
  assert.throws(() => estimate({ eitcChildren: "1", wages: "15000" }));
});

test("caps the care credit by eligible expenses, each spouse's earnings, and tax", () => {
  const care = { carePeople: "1", careExpenses: "5000", careEligible: true } as const;
  assert.equal(estimate({ ...care, wages: "45000" }).careCredit, 105_000);
  assert.equal(estimate({ ...care, wages: "75001" }).careCredit, 102_000);
  assert.equal(estimate({ ...care, wages: "25000", children: "1", childEligibility: true }).nonrefundable, 0);
  assert.equal(estimate({ ...care, status: "joint", wages: "45000", spouseWages: "1000", spouseWithheld: "0" }).careCredit, 35_000);
  assert.throws(() => estimate({ ...care, careEligible: false }));
});

test("matches the reference's joint W-2 refund example", () => {
  const result = estimate({
    status: "joint", wages: "52000", spouseWages: "38000", withheld: "7400", spouseWithheld: "0",
    children: "2", childEligibility: true,
  });
  assert.equal(result.taxBeforeCredits, 644_000);
  assert.equal(result.taxLiability, 204_000);
  assert.equal(result.net, 536_000);
});

test("requires eligibility before allowing a qualifying child count", () => {
  assert.throws(() => estimate({ children: "1" }));
  assert.equal(estimate({ childEligibility: true, wages: "60000" }).nonrefundable, 0);
  assert.equal(estimate({ children: "1", childEligibility: true, wages: "60000" }).nonrefundable, 220000);
});

test("requires and uses the exact count when three or more children qualify", () => {
  const input = { children: "3+", childEligibility: true, wages: "100000" } as const;
  assert.throws(() => estimate(input));
  assert.throws(() => estimate({ ...input, childCount: "2" }));
  assert.throws(() => estimate({ ...input, childCount: "11" }));
  assert.equal(normalizeInputs(taxSchema.parse({ ...base, ...input, childCount: "10" })).children, 10);
  assert.equal(estimate({ ...input, childCount: "3" }).nonrefundable, 660000);
  assert.equal(estimate({ ...input, childCount: "4" }).nonrefundable, 880000);
  assert.equal(estimate({ ...input, children: "2", childCount: "4" }).nonrefundable, 440000);
});

test("rounds child credit phaseout up per $1,000 over both MAGI thresholds", () => {
  const child = { children: "1", childEligibility: true } as const;
  assert.equal(estimate({ ...child, wages: "200000" }).nonrefundable, 220000);
  assert.equal(estimate({ ...child, wages: "200000.01" }).nonrefundable, 215000);
  assert.equal(estimate({ ...child, wages: "244000" }).nonrefundable, 0);
  assert.equal(estimate({ ...child, status: "joint", wages: "220000", spouseWages: "180000.01", spouseWithheld: "0" }).nonrefundable, 215000);
});

test("caps nonrefundable and refundable child credits independently", () => {
  const one = { children: "1", childEligibility: true } as const;
  assert.equal(estimate({ ...one, wages: "2500" }).refundable, 0);
  assert.equal(estimate({ ...one, wages: "6500" }).refundable, 60000);
  assert.equal(estimate({ ...one, wages: "15000" }).refundable, 170000);
  assert.equal(estimate({ ...one, wages: "25000" }).nonrefundable, 89000);
  assert.equal(estimate({ ...one, wages: "25000" }).taxAfterCredits, 0);
  assert.equal(estimate({ ...one, wages: "25000" }).refundable, 131000);
  assert.equal(estimate({ children: "2", childEligibility: true, wages: "26000" }).refundable, 340000);
});

test("rejects invalid inputs and ignores stale spouse values on non-joint estimates", () => {
  for (const wages of ["", "-1", "NaN", "1e4", "1,00", "2.001", "1000001"]) {
    assert.equal(taxSchema.safeParse({ ...base, wages }).success, false);
  }
  assert.equal(cents("1,234.59"), 123459);
  for (const change of [{ year: 2025 }, { inScope: false }, { children: "3" }, { status: "joint" }, { status: "household" }]) {
    assert.equal(taxSchema.safeParse({ ...base, ...change }).success, false);
  }
  assert.equal(estimate({ spouseWages: "25000" }).wages, 0);
  assert.equal(contactSchema.safeParse({ name: "Test Person", email: "invalid", marketing: false }).success, false);
});
