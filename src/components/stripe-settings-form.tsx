"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";

export function StripeSettingsForm({
  mode,
  checkoutLabel,
  hasApiKey,
  hasWebhookSecret,
  allowPromotionCodes,
  webhookUrl,
}: {
  mode: "environment" | "off" | "stripe";
  checkoutLabel: string;
  hasApiKey: boolean;
  hasWebhookSecret: boolean;
  allowPromotionCodes: boolean;
  webhookUrl: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  return (
    <section
      className="panel stack admin-stripe-settings"
      aria-labelledby="stripe-settings-heading"
    >
      <div className="admin-stripe-heading">
        <h2 id="stripe-settings-heading">Stripe payments</h2>
        <span className="admin-role">{checkoutLabel}</span>
      </div>
      <div className="admin-stripe-webhook">
        <label>
          Webhook URL
          <input
            value={webhookUrl}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
        <p className="small muted">
          Add this URL in Stripe and subscribe to checkout.session.completed,
          checkout.session.async_payment_succeeded, and
          checkout.session.expired.
        </p>
      </div>
      <form
        className="stack"
        method="post"
        autoComplete="off"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const values = new FormData(form);
          const submittedMode = values.get("mode");
          setBusy(true);
          setSaved(false);
          setError("");
          try {
            await api("settings/stripe", {
              mode: submittedMode,
              secretKey: values.get("secretKey"),
              webhookSecret: values.get("webhookSecret"),
              allowPromotionCodes: values.has("allowPromotionCodes"),
            });
            for (const name of ["secretKey", "webhookSecret"]) {
              const field = form.elements.namedItem(name);
              if (field instanceof HTMLInputElement) field.value = "";
            }
            setSaved(true);
            router.refresh();
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : "Could not save Stripe settings.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset className="stack" disabled={busy}>
          <label>
            Checkout mode
            <select name="mode" defaultValue={mode}>
              <option value="environment">Use hosting payment mode</option>
              <option value="off">Disable new paid checkouts</option>
              <option value="stripe">Enable Stripe Checkout</option>
            </select>
          </label>
          <div className="admin-stripe-credentials">
            <label>
              Stripe API key
              <input
                name="secretKey"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                maxLength={512}
                placeholder={
                  hasApiKey ? "Configured" : "sk_live_… or rk_live_…"
                }
              />
            </label>
            <label>
              Webhook signing secret
              <input
                name="webhookSecret"
                type="password"
                autoComplete="new-password"
                spellCheck={false}
                maxLength={512}
                placeholder={hasWebhookSecret ? "Configured" : "whsec_…"}
              />
            </label>
          </div>
          <p className="small muted">
            Leave configured fields blank to keep the current credentials.
          </p>
          <div className="admin-stripe-promotion">
            <label>
              <input
                type="checkbox"
                name="allowPromotionCodes"
                defaultChecked={allowPromotionCodes}
              />
              Allow coupon codes
            </label>
            <p className="small muted">
              Create coupons and promotion codes in Stripe. Learners can enter a
              code when they open a new Stripe checkout.
            </p>
          </div>
          <div className="row">
            <button className="button small-button" type="submit">
              {busy ? "Saving…" : "Save payment settings"}
            </button>
            {saved && (
              <span role="status" className="small">
                Payment settings saved.
              </span>
            )}
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </fieldset>
      </form>
    </section>
  );
}
