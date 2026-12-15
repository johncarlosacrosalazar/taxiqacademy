import { taxRules } from "./rules";
import type { normalizeInputs } from "./validation";

type Inputs = ReturnType<typeof normalizeInputs>;

function selfEmploymentTax(profit: number, socialSecurityWages: number) {
  const earnings = Math.round(profit * 0.9235);
  if (earnings < 40_000) return 0;
  const socialSecurityBase = Math.max(0, 18_450_000 - socialSecurityWages);
  return Math.round(Math.min(earnings, socialSecurityBase) * 0.124 + earnings * 0.029);
}

const earnedIncomeCreditRates = [
  { maximum: 664, rate: 0.0765, phaseoutRate: 0.0765, singleStart: 10_860, jointStart: 18_140, singleEnd: 19_540, jointEnd: 26_820 },
  { maximum: 4427, rate: 0.34, phaseoutRate: 0.1598, singleStart: 23_890, jointStart: 31_160, singleEnd: 51_593, jointEnd: 58_863 },
  { maximum: 7316, rate: 0.40, phaseoutRate: 0.2106, singleStart: 23_890, jointStart: 31_160, singleEnd: 58_629, jointEnd: 65_899 },
  { maximum: 8231, rate: 0.45, phaseoutRate: 0.2106, singleStart: 23_890, jointStart: 31_160, singleEnd: 62_974, jointEnd: 70_244 },
] as const;

function earnedIncomeCredit(group: number, income: number, joint: boolean) {
  const rule = earnedIncomeCreditRates[group - 1];
  if (!rule || income <= 0) return 0;
  if (income >= (joint ? rule.jointEnd : rule.singleEnd) * 100) return 0;
  const excess = Math.max(0, income - (joint ? rule.jointStart : rule.singleStart) * 100);
  return Math.round(Math.max(0, Math.min(income * rule.rate, rule.maximum * 100 - excess * rule.phaseoutRate)));
}

function dependentCareRate(agi: number, joint: boolean) {
  const firstReduction = Math.min(15, Math.ceil(Math.max(0, agi - 1_500_000) / 200_000));
  const secondReduction = Math.min(15, Math.ceil(Math.max(0, agi - (joint ? 15_000_000 : 7_500_000)) / (joint ? 400_000 : 200_000)));
  return (50 - firstReduction - secondReduction) / 100;
}

export function calculateTax(input: Inputs) {
  const rules = taxRules.statuses[input.status];
  const credit = taxRules.childCredit;
  const wages = input.wages + input.spouseWages;
  const withholding = input.withheld + input.spouseWithheld;
  const joint = input.status === "joint";
  const businessProfit = input.businessProfit + input.spouseBusinessProfit;
  const filerSeTax = selfEmploymentTax(input.businessProfit, input.socialSecurityWages);
  const spouseSeTax = selfEmploymentTax(input.spouseBusinessProfit, input.spouseSocialSecurityWages);
  const seTax = filerSeTax + spouseSeTax;
  const seDeduction = Math.round(filerSeTax / 2) + Math.round(spouseSeTax / 2);
  const agi = wages + businessProfit - seDeduction;
  const deduction = rules.deduction * 100;
  const beforeQbi = Math.max(0, agi - deduction);
  const qbi = Math.max(0, businessProfit - seDeduction);
  const qbiOutsideScope = qbi > 0 && beforeQbi > (joint ? 40_350_000 : 20_175_000);
  const qbiDeduction = qbiOutsideScope ? 0 : Math.min(beforeQbi, Math.max(
    Math.round(Math.min(qbi, beforeQbi) * 0.20), qbi >= 100_000 ? 40_000 : 0,
  ));
  const taxableIncome = beforeQbi - qbiDeduction;
  let taxHundredthsOfCent = 0;
  let lower = 0;
  taxRules.rates.forEach((rate, index) => {
    const ceiling = (rules.ceilings[index] ?? Infinity) * 100;
    taxHundredthsOfCent += Math.max(0, Math.min(taxableIncome, ceiling) - lower) * rate;
    lower = ceiling;
  });
  const taxBeforeCredits = Math.round(taxHundredthsOfCent / 100);
  const children = input.childEligibility ? input.children : 0;
  const excess = Math.max(0, agi - rules.phaseout * 100);
  const phaseout = Math.ceil(excess / (credit.phaseoutIncrement * 100)) * credit.phaseoutReduction * 100;
  const childCredit = Math.max(0, children * credit.maximum * 100 - phaseout);
  const filerEarned = input.wages + input.businessProfit - Math.round(filerSeTax / 2);
  const spouseEarned = input.spouseWages + input.spouseBusinessProfit - Math.round(spouseSeTax / 2);
  const careEarnedLimit = Math.max(0, joint ? Math.min(filerEarned, spouseEarned) : filerEarned);
  const eligibleCareCosts = Math.min(input.careExpenses, input.carePeople * 300_000, careEarnedLimit);
  const careCredit = Math.min(taxBeforeCredits, Math.round(eligibleCareCosts * dependentCareRate(agi, joint)));
  const nonrefundable = Math.min(childCredit, taxBeforeCredits - careCredit);
  const earnedIncomeLimit = Math.round(Math.max(0, agi - credit.earnedIncomeFloor * 100) * credit.refundableRate / 100);
  const refundable = Math.min(childCredit - nonrefundable, children * credit.refundableMaximum * 100, earnedIncomeLimit);
  const taxAfterCredits = taxBeforeCredits - careCredit - nonrefundable;
  const eitc = earnedIncomeCredit(input.eitcGroup, agi, joint);
  const taxLiability = taxAfterCredits + seTax;
  return {
    year: input.year, version: taxRules.version, wages, businessProfit, agi, deduction,
    seTax, seDeduction, qbiDeduction, qbiOutsideScope, taxableIncome, taxLiability,
    taxBeforeCredits, careCredit, nonrefundable, refundable, eitc, taxAfterCredits, withholding,
    estimatedPayments: input.estimatedPayments,
    net: withholding + input.estimatedPayments + refundable + eitc - taxLiability,
  };
}

export type Breakdown = ReturnType<typeof calculateTax>;
