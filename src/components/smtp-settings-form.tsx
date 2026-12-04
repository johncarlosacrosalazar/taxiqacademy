"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";

export function SmtpSettingsForm({
  settings,
}: {
  settings: {
    enabled: boolean;
    host: string;
    port: number;
    username: string;
    fromAddress: string;
    hasPassword: boolean;
  };
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  return (
    <section
      className="panel stack admin-stripe-settings"
      aria-labelledby="smtp-heading"
    >
      <div className="admin-stripe-heading">
        <h2 id="smtp-heading">SMTP email</h2>
        <span className="admin-role">
          {settings.enabled ? "Saved SMTP settings" : "Hosting configuration"}
        </span>
      </div>
      <form
        className="stack"
        method="post"
        autoComplete="off"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const values = new FormData(form);
          setBusy(true);
          setError("");
          setNotice("");
          try {
            await api(
              "settings/smtp",
              enabled
                ? {
                    enabled,
                    host: String(values.get("host")).trim(),
                    port: Number(values.get("port")),
                    username: values.get("username"),
                    password: values.get("password"),
                    fromAddress: values.get("fromAddress"),
                  }
                : { enabled },
            );
            const password = form.elements.namedItem("password");
            if (password instanceof HTMLInputElement) password.value = "";
            setNotice("Mail settings saved.");
            router.refresh();
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : "Could not save SMTP settings.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="admin-stripe-promotion">
          <label>
            <input
              type="checkbox"
              checked={enabled}
              disabled={busy}
              onChange={(event) => setEnabled(event.currentTarget.checked)}
            />
            Use saved SMTP settings for site email
          </label>
          <p className="muted small">
            Turn this off to use your hosting environment’s mail settings.
          </p>
        </div>
        <fieldset
          disabled={busy || !enabled}
          className="admin-stripe-credentials"
        >
          <label>
            SMTP host
            <input
              name="host"
              defaultValue={settings.host}
              placeholder="mail.example.com"
              required
              maxLength={253}
            />
          </label>
          <label>
            SMTP port
            <input
              name="port"
              type="number"
              defaultValue={settings.port}
              min={1}
              max={65535}
              required
            />
          </label>
          <label>
            SMTP username
            <input
              name="username"
              defaultValue={settings.username}
              required
              maxLength={254}
            />
          </label>
          <label>
            SMTP password
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              maxLength={1024}
              placeholder={
                settings.hasPassword
                  ? "Saved password"
                  : "Enter mailbox password"
              }
            />
          </label>
          <label>
            From email (optional)
            <input
              name="fromAddress"
              type="email"
              defaultValue={settings.fromAddress}
              maxLength={254}
              placeholder="Defaults to the SMTP username"
            />
          </label>
        </fieldset>
        {enabled && (
          <p className="muted small">
            Leave the password blank to keep it for the same mailbox. Port 465
            uses implicit TLS. Other ports require STARTTLS.
          </p>
        )}
        <div className="row">
          <button className="button small-button" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save email settings"}
          </button>
          {notice && (
            <span className="small" role="status">
              {notice}
            </span>
          )}
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
