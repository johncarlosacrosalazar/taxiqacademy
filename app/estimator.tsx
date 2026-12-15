"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { calculateTax, type Breakdown } from "@/lib/tax/calculate";
import { scope, taxRules } from "@/lib/tax/rules";
import { additionalChildCounts, cents, contactSchema, normalizeInputs, taxSchema, type Contact, type TaxInputs } from "@/lib/tax/validation";

const emptyContact: Contact = { name: "", email: "", marketing: false };
const emptyTax: TaxInputs = {
  year: taxRules.year, status: "single", wages: "", withheld: "",
  children: "0", childEligibility: false, householdEligibility: false, inScope: false,
  businessReceipts: "", businessExpenses: "", socialSecurityWages: "",
  spouseBusinessReceipts: "", spouseBusinessExpenses: "", spouseSocialSecurityWages: "",
  estimatedPayments: "", eitcChildren: "", eitcEligible: false,
  carePeople: "", careExpenses: "", careEligible: false,
};
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const format = (value: number) => usd.format(value / 100);
const subscribeToHydration = () => () => {};
type Estimate = { inputs: TaxInputs; breakdown: Breakdown; key: string };

async function post<T>(endpoint: string, payload: object): Promise<T> {
  const response = await fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || "Something went wrong. Please try again.");
  return data as T;
}

function Field({ name, label, help, error, children }: {
  name: string; label: string; help?: string; error?: string;
  children: (describedBy: string | undefined) => ReactNode;
}) {
  const describedBy = [help && `${name}-help`, error && `${name}-error`].filter(Boolean).join(" ") || undefined;
  return <div className="field">
    <label htmlFor={name}>{label}</label>
    {children(describedBy)}
    {help && <p className="help" id={`${name}-help`}>{help}</p>}
    {error && <p className="field-error" id={`${name}-error`}>{error}</p>}
  </div>;
}

export function Estimator() {
  // Keep the contact form inert until its client-only submit handler is ready.
  const hydrated = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [stage, setStage] = useState<"contact" | "tax" | "result">("contact");
  const [contact, setContact] = useState<Contact>(emptyContact);
  const [result, setResult] = useState<Estimate>();
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [saveConfirmed, setSaveConfirmed] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorBox = useRef<HTMLParagraphElement>(null);
  const previousStage = useRef(stage);
  const saving = useRef(false);
  const contactForm = useForm({ defaultValues: emptyContact, resolver: zodResolver(contactSchema) });
  const taxForm = useForm<TaxInputs>({ defaultValues: emptyTax, resolver: zodResolver(taxSchema) });
  const draft = useWatch({ control: taxForm.control });
  const { status = emptyTax.status, children = emptyTax.children } = draft;
  const parsed = stage === "tax" ? taxSchema.safeParse(draft) : undefined;
  const preview = parsed?.success ? calculateTax(normalizeInputs(parsed.data)) : undefined;

  useEffect(() => {
    if (previousStage.current !== stage) heading.current?.focus();
    previousStage.current = stage;
  }, [stage]);
  useEffect(() => { if (error) errorBox.current?.focus(); }, [error]);

  function go(next: typeof stage) {
    setError("");
    setStage(next);
  }

  function reset() {
    contactForm.reset(emptyContact);
    taxForm.reset(emptyTax);
    setContact(emptyContact);
    setResult(undefined);
    setSaveConfirmed(false);
    go("contact");
  }

  async function calculate(values: TaxInputs) {
    setError("");
    setSaveConfirmed(false);
    const inputs = { ...values };
    if (inputs.children !== "3+") delete inputs.childCount;
    if (inputs.status !== "joint") {
      delete inputs.spouseWages;
      delete inputs.spouseWithheld;
    }
    try {
      const breakdown = await post<Breakdown>("/api/calculate", inputs);
      const estimate = { inputs, breakdown, key: crypto.randomUUID() };
      setResult(estimate);
      go("result");
      await save(estimate);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not calculate your estimate.");
    }
  }

  async function save(estimate: Estimate) {
    if (saving.current) return;
    saving.current = true;
    setIsSaving(true);
    setError("");
    try {
      await post("/api/save", { inputs: estimate.inputs, key: estimate.key, contact });
      setSaveConfirmed(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not save your estimate.");
    } finally {
      saving.current = false;
      setIsSaving(false);
    }
  }

  const taxErrors = taxForm.formState.errors;
  const waiting = taxForm.formState.isSubmitting;
  const moneyField = (name: "wages" | "withheld" | "spouseWages" | "spouseWithheld" |
    "businessReceipts" | "businessExpenses" | "socialSecurityWages" | "spouseBusinessReceipts" |
    "spouseBusinessExpenses" | "spouseSocialSecurityWages" | "estimatedPayments" | "careExpenses",
    label: string, help?: string, required = true) => (
    <Field name={name} label={label} help={help} error={taxErrors[name]?.message}>
      {(describedBy) => <div className="money"><span aria-hidden="true">$</span>
        <input id={name} {...taxForm.register(name)} inputMode="decimal" placeholder="0.00" required={required}
          maxLength={24} aria-invalid={!!taxErrors[name]} aria-describedby={describedBy} />
      </div>}
    </Field>
  );
  const checkTax = (name: "childEligibility" | "householdEligibility" | "inScope" | "eitcEligible" | "careEligible", copy: ReactNode) => (
    <div className="check-group">
      <label className="check">
        <input type="checkbox" {...taxForm.register(name)} aria-invalid={!!taxErrors[name]}
          aria-describedby={taxErrors[name] ? `${name}-error` : undefined} />
        <span>{copy}</span>
      </label>
      {taxErrors[name] && <p className="field-error" id={`${name}-error`}>{taxErrors[name]?.message}</p>}
    </div>
  );

  return (
    <div className={stage === "contact" ? "estimator estimator-contact" : "estimator"}>
      <ol className="steps" aria-label="Estimator steps">
        <li className={stage === "contact" ? "active" : "complete"} aria-current={stage === "contact" ? "step" : undefined}>
          <span className="step-number">{stage === "contact" ? "1" : "✓"}</span><span>Contact information</span>
        </li>
        <li className={stage === "contact" ? "" : "active"} aria-current={stage !== "contact" ? "step" : undefined}>
          <span className="step-number">2</span><span>Your tax estimate</span>
        </li>
      </ol>
      <section className="panel" aria-labelledby="panel-title">
        <div className="panel-heading">
          <h2 id="panel-title" ref={heading} tabIndex={-1}>
            {stage === "contact" ? "Contact information" : stage === "tax" ? "Your tax information" : "Your federal tax estimate"}
          </h2>
          <p>{stage === "contact" ? "Enter your details to get started." : stage === "tax" ?
            "Enter your 2026 wages, business income, and eligible credits." : `Tax year ${taxRules.year}`}</p>
        </div>
        {error && <p className="request-error" ref={errorBox} tabIndex={-1} role="alert">{error}</p>}
        <div role="status">{saveConfirmed && <p className="save-confirmation">Your estimate was saved.</p>}</div>
        {stage === "contact" && (
          <form method="post" noValidate onSubmit={contactForm.handleSubmit((values) => { setSaveConfirmed(false); setContact(values); go("tax"); })}>
            <fieldset className="fields" disabled={!hydrated}>
              <Field name="name" label="Full name" error={contactForm.formState.errors.name?.message}>
                {(id) => <input id="name" autoComplete="name" placeholder="Enter your full name" maxLength={100} required
                  {...contactForm.register("name")} aria-invalid={!!contactForm.formState.errors.name} aria-describedby={id} />}
              </Field>
              <Field name="email" label="Email address" error={contactForm.formState.errors.email?.message}>
                {(id) => <input id="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required
                  {...contactForm.register("email")} aria-invalid={!!contactForm.formState.errors.email} aria-describedby={id} />}
              </Field>
              <label className="check marketing">
                <input type="checkbox" {...contactForm.register("marketing")} />
                <span>Email me news and updates from Tax IQ Academy <small>(optional)</small></span>
              </label>
            </fieldset>
            <div className="contact-actions">
              <button className="primary" type="submit" disabled={!hydrated}>Continue to Estimator <span aria-hidden="true">→</span></button>
              <p className="privacy">Calculating saves your estimate and may share your name and email with our contact system, HighLevel.</p>
            </div>
          </form>
        )}
        {stage === "tax" && (
          <div className="estimate-layout">
            <form noValidate onSubmit={taxForm.handleSubmit(calculate)}>
              <fieldset disabled={waiting} className="fields">
                <fieldset className="status-field tax-card">
                  <legend>Filing status</legend>
                  <div className="status-options">
                    {Object.entries(taxRules.statuses).map(([key, value]) => (
                      <label key={key}>
                        <input type="radio" value={key} {...taxForm.register("status")} />
                        <span className="status-option">
                          <strong>{value.label}</strong>
                          <small>{format(value.deduction * 100).replace(/\.00$/, "")} deduction</small>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                {status === "household" && checkTax("householdEligibility", "I was unmarried on the last day of 2026, paid more than half the cost of keeping up my home, and my qualifying child lived with me for more than half the year and is my dependent. Other head-of-household situations are outside this estimate.")}
                <fieldset className="fields tax-card">
                  <legend className="tax-section-title">W-2 income</legend>
                  <div className="pair">
                    {moneyField("wages", status === "joint" ? "Your W-2 wages" : "Total annual W-2 wages", "Add W-2 Box 1 amounts from all jobs, or enter 0.")}
                    {status === "joint" && moneyField("spouseWages", "Spouse’s W-2 wages", "Add W-2 Box 1 amounts, or enter 0.")}
                  </div>
                </fieldset>
                <fieldset className="fields tax-card">
                  <legend className="tax-section-title">Schedule C business income</legend>
                  <p>Leave blank if you have no business income or expenses. Enter your own totals for active U.S. sole proprietorships.</p>
                  <div className="pair">
                    {moneyField("businessReceipts", "Your gross business income", "Schedule C line 7, after returns and cost of goods sold.", false)}
                    {moneyField("businessExpenses", "Your deductible business expenses", "Include allowable expenses and any allowable home office deduction. Avoid counting cost of goods sold twice.", false)}
                  </div>
                  {moneyCents(draft.wages) > 0 && moneyCents(draft.businessReceipts) > moneyCents(draft.businessExpenses) &&
                    moneyField("socialSecurityWages", "Your Social Security wages", "Add W-2 Box 3 amounts from all jobs, or enter 0.")}
                  {status === "joint" && <>
                    <div className="pair">
                      {moneyField("spouseBusinessReceipts", "Spouse’s gross business income", undefined, false)}
                      {moneyField("spouseBusinessExpenses", "Spouse’s deductible business expenses", undefined, false)}
                    </div>
                    {moneyCents(draft.spouseWages) > 0 && moneyCents(draft.spouseBusinessReceipts) > moneyCents(draft.spouseBusinessExpenses) &&
                      moneyField("spouseSocialSecurityWages", "Spouse’s Social Security wages", "Add the spouse’s W-2 Box 3 amounts, or enter 0.")}
                  </>}
                </fieldset>
                <fieldset className="fields tax-card">
                  <legend className="tax-section-title">Child Tax Credit</legend>
                  <Field name="children" label="Qualifying children"
                    help="Up to 10 qualifying children. Exclude other dependents.">
                    {(id) => <select id="children" {...taxForm.register("children")} aria-describedby={id}>
                      <option value="0">None</option><option value="1">1 child</option><option value="2">2 children</option>
                      <option value="3+">3+ children</option>
                    </select>}
                  </Field>
                  {children === "3+" && (
                    <Field name="childCount" label="Total qualifying children" error={taxErrors.childCount?.message}>
                      {(id) => <select id="childCount" required defaultValue=""
                        {...taxForm.register("childCount")} aria-invalid={!!taxErrors.childCount} aria-describedby={id}>
                        <option value="" disabled>Select the total</option>
                        {additionalChildCounts.map((count) => <option key={count} value={count}>{count}</option>)}
                      </select>}
                    </Field>
                  )}
                  {children !== "0" && <div className="scope-box">
                    <p>Count a child if they are under 17 at year-end, meet the IRS relationship test, lived with you for over half the year, provided at most half their own support, and are claimed as your dependent. They must be a U.S. citizen, national, or resident alien, and file no joint return except to claim a refund of withholding or estimated tax.</p>
                    <p>Each counted child and at least one filer need an employment-valid Social Security number issued by the filing deadline, including extensions. On a joint return the other spouse also needs a timely SSN or ITIN.</p>
                    {checkTax("childEligibility", "Every child counted meets these rules, and the required taxpayer identification was issued on time or is expected by the filing deadline.")}
                  </div>}
                </fieldset>
                <fieldset className="fields tax-card">
                  <legend className="tax-section-title">Earned Income Tax Credit</legend>
                  <Field name="eitcChildren" label="Qualifying children for EITC"
                    help="EITC uses different child eligibility rules from the Child Tax Credit.">
                    {(id) => <select id="eitcChildren" {...taxForm.register("eitcChildren")} aria-describedby={id}>
                      <option value="">Skip this credit</option><option value="0">No qualifying children</option>
                      <option value="1">1 child</option><option value="2">2 children</option><option value="3+">3 or more children</option>
                    </select>}
                  </Field>
                  {draft.eitcChildren && checkTax("eitcEligible", <>
                    I meet the <a href={taxRules.sources.earnedIncomeCredit}>IRS EITC eligibility rules</a>, including timely valid Social Security numbers for the filers and children counted, the investment income limit, and the qualifying child or no-child rules.
                  </>)}
                </fieldset>
                <fieldset className="fields tax-card">
                  <legend className="tax-section-title">Child and Dependent Care Credit</legend>
                  <Field name="carePeople" label="People who qualify for the care credit"
                    help="Generally, a qualifying child under 13 or a spouse or dependent who cannot care for themselves.">
                    {(id) => <select id="carePeople" {...taxForm.register("carePeople")} aria-describedby={id}>
                      <option value="">Skip this credit</option><option value="1">1 qualifying person</option>
                      <option value="2+">2 or more qualifying people</option>
                    </select>}
                  </Field>
                  {draft.carePeople && <>
                    {moneyField("careExpenses", "Eligible care expenses you paid", "Include care that allowed you and, if married filing jointly, your spouse to work or look for work.")}
                    {checkTax("careEligible", <>
                      I meet the <a href={taxRules.sources.dependentCareCredit}>IRS dependent care credit rules</a>, can identify the eligible provider, received no employer dependent care benefits, and am not using the deemed income rules for a student or disabled spouse.
                    </>)}
                  </>}
                </fieldset>
                <fieldset className="fields tax-card">
                  <legend className="tax-section-title">Federal taxes already paid</legend>
                  <div className="pair">
                    {moneyField("withheld", status === "joint" ? "Your federal withholding" : "Federal income tax withheld", "Use W-2 Box 2, or enter 0. Exclude Social Security, Medicare, and state withholding.")}
                    {status === "joint" && moneyField("spouseWithheld", "Spouse’s federal withholding", "Add W-2 Box 2 amounts, or enter 0.")}
                  </div>
                  {moneyField("estimatedPayments", "Federal estimated tax payments", "Include payments you already made for 2026. Leave blank if none.", false)}
                </fieldset>
                <div className="scope-box">
                  <details className="scope-details">
                    <summary>What this estimate covers</summary>
                    <p>{scope}</p>
                  </details>
                  {checkTax("inScope", "This describes my return. Each filer is a U.S. citizen or national living in the 50 states or D.C., was born on or after January 2, 1962, is not blind, and cannot be claimed as a dependent. I am eligible for the basic standard deduction.")}
                </div>
              </fieldset>
              <div className="calculate-actions">
                <button className="primary" type="submit" disabled={waiting}>{waiting ? "Calculating…" : "Calculate Estimate"}</button>
                <p className="save-notice">Calculating saves your estimate and marketing choice. We may share your name and email with HighLevel.</p>
                <div className="actions">
                  <button className="secondary" type="button" disabled={waiting} onClick={() => go("contact")}>Back</button>
                  <button className="text-button" type="button" disabled={waiting} onClick={() => taxForm.reset(emptyTax)}>Reset</button>
                </div>
              </div>
            </form>
            <EstimateSummary deduction={taxRules.statuses[status].deduction * 100} breakdown={preview} />
          </div>
        )}
        {stage === "result" && result && (
          <>
            <div className="result-hero print-result">
              <p>{resultLabel(result.breakdown.net)}</p>
              <strong>{format(Math.abs(result.breakdown.net))}</strong>
            </div>
            <Results breakdown={result.breakdown} inputs={result.inputs} />
            <div className="actions result-actions">
              <button type="button" className="secondary" disabled={isSaving} onClick={() => { setResult(undefined); go("tax"); }}>Edit Inputs</button>
              <button type="button" className="text-button" disabled={isSaving} onClick={reset}>Start Over</button>
              <button type="button" className="secondary push" onClick={() => window.print()}>Print Results</button>
              {!saveConfirmed && <button type="button" className="primary" disabled={isSaving} onClick={() => save(result)}>
                {isSaving ? "Saving…" : "Retry Save"}
              </button>}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function Results({ breakdown: b, inputs }: { breakdown: Breakdown; inputs: TaxInputs }) {
  const label = resultLabel(b.net);
  const lines = [
    ["Total wages", b.wages], ["Net business profit or loss", b.businessProfit],
    ["Deduction for half of self-employment tax", b.seDeduction], ["Adjusted gross income", b.agi],
    ["Standard deduction", b.deduction], ["Qualified business income deduction", b.qbiDeduction],
    ["Taxable income", b.taxableIncome], ["Federal income tax before credits", b.taxBeforeCredits],
    ["Child and Dependent Care Credit", b.careCredit], ["Nonrefundable Child Tax Credit", b.nonrefundable],
    ["Federal income tax after nonrefundable credits", b.taxAfterCredits], ["Self-employment tax", b.seTax],
    ["Total estimated federal tax", b.taxLiability], ["Refundable Additional Child Tax Credit", b.refundable],
    ["Earned Income Tax Credit", b.eitc], ["Federal withholding", b.withholding],
    ["Federal estimated payments", b.estimatedPayments], [label, Math.abs(b.net)],
  ] as const;
  return <div className="estimate-layout result-layout">
    <div>
      <div className="result-inputs">
        <h3>Filing details</h3>
        <dl className="filing-details">
          <div><dt>Filing status</dt><dd>{taxRules.statuses[inputs.status].label}</dd></div>
          <div><dt>Qualifying children</dt><dd>{inputs.children === "3+" ? inputs.childCount : inputs.children}</dd></div>
        </dl>
        {inputs.status === "joint" && <p>Your wages and withholding: {format(b.wages - moneyCents(inputs.spouseWages))} / {format(b.withholding - moneyCents(inputs.spouseWithheld))}. Spouse: {format(moneyCents(inputs.spouseWages))} / {format(moneyCents(inputs.spouseWithheld))}.</p>}
      </div>
      <h3 className="print-breakdown-title">Calculation breakdown</h3>
      <dl className="breakdown">{lines.map(([name, amount]) => <div key={name}><dt>{name}</dt><dd>{format(amount)}</dd></div>)}</dl>
      <div className="result-explanation">
        <h3>How we calculated it</h3>
        <p>We combine wages and net business income, subtract applicable deductions, and apply nonrefundable credits against income tax. Federal payments and refundable credits offset the remaining income tax and self-employment tax.</p>
        {b.qbiOutsideScope && <p>The business income deduction is omitted because your taxable income before that deduction exceeds the estimator’s supported threshold.</p>}
        {inputs.eitcChildren && <p>The Earned Income Tax Credit uses an estimated formula. The IRS tax table may give a slightly different amount.</p>}
        <p>{scope}</p>
        <p>Assumes each filer meets the residency, age, blindness and dependency requirements confirmed in the form. {inputs.householdEligibility && "Head of household eligibility confirmed. "}{inputs.childEligibility && "Child credit eligibility confirmed. "}Rule version {b.version}.</p>
      </div>
    </div>
    <EstimateSummary deduction={b.deduction} breakdown={b} final />
  </div>;
}

function EstimateSummary({ deduction, breakdown, final = false }: {
  deduction: number; breakdown?: Breakdown; final?: boolean;
}) {
  const net = breakdown?.net;
  const label = resultLabel(net);
  const rows = [
    ["Net business profit or loss", breakdown?.businessProfit],
    ["Adjusted gross income", breakdown?.agi],
    ["Standard deduction", deduction],
    ["Taxable income", breakdown?.taxableIncome],
    ["Child tax credits", breakdown && breakdown.nonrefundable + breakdown.refundable],
    ["Child and Dependent Care Credit", breakdown?.careCredit],
    ["Earned Income Tax Credit", breakdown?.eitc],
    ["Self-employment tax", breakdown?.seTax],
    ["Total federal tax after nonrefundable credits", breakdown?.taxLiability],
    ["Federal withholding and estimated payments", breakdown && breakdown.withholding + breakdown.estimatedPayments],
  ] as const;

  return <aside className="estimate-summary" aria-label={final ? "Estimate summary" : "Estimate preview"}>
    <h3>{final ? "Estimate summary" : "Estimate preview"}</h3>
    <div className="summary-total">
      <p>{label}</p>
      <strong>{net === undefined ? "—" : format(Math.abs(net))}</strong>
    </div>
    <dl>
      {rows.map(([name, amount]) => (
        <div key={name}><dt>{name}</dt><dd>{amount === undefined ? "—" : format(amount)}</dd></div>
      ))}
    </dl>
    {!final && <p className="summary-help">{breakdown
      ? "Calculate Estimate to save your results."
      : "Complete your tax information and eligibility confirmations to see a preview."}</p>}
  </aside>;
}

function resultLabel(net = 0) {
  if (net > 0) return "Estimated federal refund";
  if (net < 0) return "Estimated federal balance due";
  return "Estimated federal result";
}

function moneyCents(value?: string) {
  return cents(value?.trim() || "0");
}
