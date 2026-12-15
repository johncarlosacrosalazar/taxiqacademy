import { taxRules } from "./rules";
import type { normalizeInputs } from "./validation";

type Inputs = ReturnType<typeof normalizeInputs>;

export function calculateTax(input: Inputs) {
  const rules = taxRules.statuses[input.status];
  const credit = taxRules.childCredit;
  const wages = input.wages + input.spouseWages;
  const withholding = input.withheld + input.spouseWithheld;
  const deduction = rules.deduction * 100;
  const taxableIncome = Math.max(0, wages - deduction);
  let taxHundredthsOfCent = 0;
  let lower = 0;
  taxRules.rates.forEach((rate, index) => {
    const ceiling = (rules.ceilings[index] ?? Infinity) * 100;
    taxHundredthsOfCent += Math.max(0, Math.min(taxableIncome, ceiling) - lower) * rate;
    lower = ceiling;
  });
  const taxBeforeCredits = Math.round(taxHundredthsOfCent / 100);
  const children = input.childEligibility ? input.children : 0;
  const excess = Math.max(0, wages - rules.phaseout * 100);
  const phaseout = Math.ceil(excess / (credit.phaseoutIncrement * 100)) * credit.phaseoutReduction * 100;
  const childCredit = Math.max(0, children * credit.maximum * 100 - phaseout);
  const nonrefundable = Math.min(childCredit, taxBeforeCredits);
  const earnedIncomeLimit = Math.round(Math.max(0, wages - credit.earnedIncomeFloor * 100) * credit.refundableRate / 100);
  const refundable = Math.min(childCredit - nonrefundable, children * credit.refundableMaximum * 100, earnedIncomeLimit);
  const taxAfterCredits = taxBeforeCredits - nonrefundable;
  return {
    year: input.year, version: taxRules.version, wages, deduction, taxableIncome,
    taxBeforeCredits, nonrefundable, refundable, taxAfterCredits, withholding,
    net: withholding + refundable - taxAfterCredits,
  };
}

export type Breakdown = ReturnType<typeof calculateTax>;
