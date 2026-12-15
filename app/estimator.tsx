"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Breakdown } from "@/lib/tax/calculate";
import { scope, taxRules } from "@/lib/tax/rules";
import { cents, contactSchema, taxSchema, type Contact, type TaxInputs } from "@/lib/tax/validation";

const emptyContact: Contact = { name: "", email: "", marketing: false };
const emptyTax: TaxInputs = {
  year: taxRules.year, status: "single", wages: "", withheld: "",
  children: "0", childEligibility: false, householdEligibility: false, inScope: false,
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
  const status = useWatch({ control: taxForm.control, name: "status" });
  const children = useWatch({ control: taxForm.control, name: "children" });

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
  const moneyField = (name: "wages" | "withheld" | "spouseWages" | "spouseWithheld", label: string, help?: string) => (
    <Field name={name} label={label} help={help} error={taxErrors[name]?.message}>
      {(describedBy) => <div className="money"><span aria-hidden="true">$</span>
        <input id={name} {...taxForm.register(name)} inputMode="decimal" placeholder="0.00" required
          maxLength={24} aria-invalid={!!taxErrors[name]} aria-describedby={describedBy} />
      </div>}
    </Field>
  );
  const checkTax = (name: "childEligibility" | "householdEligibility" | "inScope", copy: ReactNode) => (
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
    <div className="estimator">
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
            "Use the combined amounts from all of your 2026 W-2s." : `Tax year ${taxRules.year}`}</p>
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
              <p className="privacy">Your details and results are saved when you calculate your estimate.</p>
            </div>
          </form>
        )}
        {stage === "tax" && (
          <form noValidate onSubmit={taxForm.handleSubmit(calculate)}>
            <fieldset disabled={waiting} className="fields">
              <Field name="status" label="Filing status">
                {(id) => <select id="status" {...taxForm.register("status")} aria-describedby={id}>
                  {Object.entries(taxRules.statuses).map(([key, value]) => <option value={key} key={key}>{value.label}</option>)}
                </select>}
              </Field>
              {status === "household" && checkTax("householdEligibility", "I was unmarried on the last day of 2026, paid more than half the cost of keeping up my home, and my qualifying child lived with me for more than half the year and is my dependent. Other head-of-household situations are outside this estimate.")}
              <div className="pair">
                {moneyField("wages", status === "joint" ? "Your W-2 wages" : "Total annual W-2 wages", "Add W-2 Box 1 amounts from all jobs.")}
                {moneyField("withheld", status === "joint" ? "Your federal withholding" : "Federal income tax withheld", "Use federal income tax withheld from W-2 Box 2. Do not include Social Security, Medicare, or state withholding.")}
              </div>
              {status === "joint" && <div className="pair">
                {moneyField("spouseWages", "Spouse’s W-2 wages", "Add W-2 Box 1 amounts, or enter 0.")}
                {moneyField("spouseWithheld", "Spouse’s federal withholding", "Add W-2 Box 2 amounts, or enter 0.")}
              </div>}
              <Field name="children" label="Children who qualify for the Child Tax Credit"
                help="Exclude other dependents.">
                {(id) => <select id="children" {...taxForm.register("children")} aria-describedby={id}>
                  <option value="0">None</option><option value="1">1 child</option><option value="2">2 children</option>
                  <option value="3+">3+ children</option>
                </select>}
              </Field>
              {children === "3+" && (
                <Field name="childCount" label="Total qualifying children" error={taxErrors.childCount?.message}>
                  {(id) => <input id="childCount" inputMode="numeric" required maxLength={6}
                    {...taxForm.register("childCount")} aria-invalid={!!taxErrors.childCount} aria-describedby={id} />}
                </Field>
              )}
              {children !== "0" && <div className="scope-box">
                <p>Count a child if they are under 17 at year-end, meet the IRS relationship test, lived with you for over half the year, provided at most half their own support, and are claimed as your dependent. They must be a U.S. citizen, national, or resident alien, and file no joint return except to claim a refund of withholding or estimated tax.</p>
                <p>Each counted child and at least one filer need an employment-valid Social Security number issued by the filing deadline, including extensions. On a joint return the other spouse also needs a timely SSN or ITIN.</p>
                {checkTax("childEligibility", "Every child counted meets these rules, and the required taxpayer identification was issued on time or is expected by the filing deadline.")}
              </div>}
              <div className="scope-box">
                <p>{scope}</p>
                {checkTax("inScope", "This describes my return. Each filer is a U.S. citizen or national living in the 50 states or D.C., was born on or after January 2, 1962, is not blind, and cannot be claimed as a dependent. I am eligible for the basic standard deduction.")}
              </div>
            </fieldset>
            <p className="save-notice">When you click Calculate Estimate, Tax IQ Academy stores your name, email, marketing choice, tax inputs, and results.</p>
            <div className="actions">
              <button className="secondary" type="button" disabled={waiting} onClick={() => go("contact")}>Back</button>
              <button className="text-button" type="button" disabled={waiting} onClick={() => taxForm.reset(emptyTax)}>Reset</button>
              <button className="primary push" type="submit" disabled={waiting}>{waiting ? "Calculating…" : "Calculate Estimate"}</button>
            </div>
          </form>
        )}
        {stage === "result" && result && (
          <>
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
  const label = b.net > 0 ? "Estimated federal refund" : b.net < 0 ? "Estimated federal balance due" : "Estimated federal result";
  const lines = [
    ["Total wages", b.wages], ["Standard deduction", b.deduction], ["Taxable income", b.taxableIncome],
    ["Federal income tax before credits", b.taxBeforeCredits], ["Nonrefundable Child Tax Credit", b.nonrefundable],
    ["Federal income tax after credits", b.taxAfterCredits], ["Refundable Additional Child Tax Credit", b.refundable],
    ["Federal withholding", b.withholding], [label, Math.abs(b.net)],
  ] as const;
  return <>
    <div className="result-hero">
      <p>{label}</p><strong>{format(Math.abs(b.net))}</strong>
      {b.net === 0 && <p>Estimated refund and balance due are both zero.</p>}
    </div>
    <div className="result-inputs">
      <h3>Filing details</h3>
      <dl className="filing-details">
        <div><dt>Filing status</dt><dd>{taxRules.statuses[inputs.status].label}</dd></div>
        <div><dt>Qualifying children</dt><dd>{inputs.children}</dd></div>
      </dl>
      {inputs.status === "joint" && <p>Your wages and withholding: {format(b.wages - moneyCents(inputs.spouseWages))} / {format(b.withholding - moneyCents(inputs.spouseWithheld))}. Spouse: {format(moneyCents(inputs.spouseWages))} / {format(moneyCents(inputs.spouseWithheld))}.</p>}
    </div>
    <h3 className="print-breakdown-title">Calculation breakdown</h3>
    <dl className="breakdown">{lines.map(([name, amount]) => <div key={name}><dt>{name}</dt><dd>{format(amount)}</dd></div>)}</dl>
    <div className="result-explanation">
      <h3>How we calculated it</h3>
      <p>We subtract the standard deduction from wages and tax the remaining income in brackets. The Child Tax Credit can reduce that tax to zero. We add your federal withholding and any refundable child credit, then subtract the remaining tax.</p>
      <p>{scope}</p>
      <p>Assumes each filer meets the residency, age, blindness and dependency requirements confirmed in the form. {inputs.householdEligibility && "Head of household eligibility confirmed. "}{inputs.childEligibility && "Child credit eligibility confirmed. "}Rule version {b.version}.</p>
    </div>
  </>;
}

function moneyCents(value?: string) {
  return cents(value?.trim() || "0");
}
