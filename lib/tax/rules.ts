export const taxRules = {
  year: 2026,
  version: "us-federal-2026-v2",
  verifiedOn: "2026-12-16",
  sources: {
    adjustments: "https://www.irs.gov/irb/2025-45_IRB",
    schedule8812: "https://www.irs.gov/pub/irs-pdf/f1040s8.pdf",
    childEligibility: "https://www.irs.gov/credits-deductions/individuals/child-tax-credit",
    publicBenefit: "https://www.irs.gov/irb/2026-38_irb",
    filingStatus: "https://www.irs.gov/publications/p501",
    selfEmployment: "https://www.irs.gov/pub/irs-pdf/f1040sse.pdf",
    earnedIncomeCredit: "https://www.irs.gov/publications/p596",
    dependentCareCredit: "https://www.irs.gov/credits-deductions/individuals/child-and-dependent-care-credit-information",
    qualifiedBusinessIncome: "https://www.irs.gov/pub/irs-dft/i8995--dft.pdf",
  },
  rates: [10, 12, 22, 24, 32, 35, 37],
  statuses: {
    single: { label: "Single", deduction: 16100, ceilings: [12400, 50400, 105700, 201775, 256225, 640600], phaseout: 200000 },
    joint: { label: "Married filing jointly", deduction: 32200, ceilings: [24800, 100800, 211400, 403550, 512450, 768700], phaseout: 400000 },
    household: { label: "Head of household", deduction: 24150, ceilings: [17700, 67450, 105700, 201750, 256200, 640600], phaseout: 200000 },
  },
  childCredit: {
    maximum: 2200, refundableMaximum: 1700, earnedIncomeFloor: 2500,
    refundableRate: 15, phaseoutIncrement: 1000, phaseoutReduction: 50,
  },
} as const;

export const scope = "This estimate covers W-2 wages, active domestic Schedule C businesses, the basic standard deduction, and the credits shown. It excludes other income, other deductions and credits, state taxes, and federal taxes beyond regular income and self-employment tax. It uses the earned-income method for the refundable child credit; the alternative payroll-tax method for three or more children is outside its scope. Business inputs assume fully deductible expenses and no prior business losses or other business-related adjustments.";
export const disclaimer = "For educational purposes only. Your actual federal refund or balance due may differ. Use IRS guidance or consult a tax professional when preparing your return.";
