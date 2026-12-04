import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import nodemailer from "nodemailer";
import type { MailStatus } from "@/generated/prisma/client";
import { db } from "./db";
import { getSavedSmtpSettings, smtpPassword } from "./smtp-settings";

async function sendSmtpMail(
  to: string,
  subject: string,
  text: string,
  saved: Awaited<ReturnType<typeof getSavedSmtpSettings>>,
) {
  const host = saved?.host ?? process.env.SMTP_HOST?.trim();
  const user = saved?.username ?? process.env.SMTP_USER?.trim();
  const pass = saved ? smtpPassword(saved.password) : process.env.SMTP_PASSWORD;
  const port = saved?.port ?? Number(process.env.SMTP_PORT || "465");
  if (saved && !pass)
    throw new Error("Re-enter the saved SMTP password in Admin settings.");
  if (!host || !user || !pass)
    throw new Error("SMTP requires SMTP_HOST, SMTP_USER, and SMTP_PASSWORD.");
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("SMTP_PORT must be a valid port number.");

  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  let accepted: unknown[];
  try {
    const result = await transport.sendMail({
      from: (saved ? saved.fromAddress : process.env.MAIL_FROM?.trim()) || user,
      to,
      subject,
      text,
    });
    accepted = result.accepted;
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? error.code
        : undefined;
    if (code === "EAUTH")
      throw new Error(
        "SMTP authentication failed. Check the mailbox username and password.",
      );
    if (code === "ETIMEDOUT")
      throw new Error(
        "The SMTP connection or send timed out. Acceptance is unknown.",
      );
    if (code === "ETLS")
      throw new Error("SMTP TLS negotiation failed. Check the host and port.");
    if (code === "ECONNECTION" || code === "ESOCKET" || code === "EDNS")
      throw new Error(
        "Could not connect to the SMTP host. Check the host, port, and outbound access.",
      );
    if (code === "EENVELOPE")
      throw new Error(
        "The SMTP server rejected the sender or recipient address.",
      );
    throw new Error(
      "The SMTP server did not confirm acceptance of the message.",
    );
  }
  if (accepted.length === 0)
    throw new Error("The SMTP server did not accept the recipient.");
}

export async function sendMail(
  to: string,
  subject: string,
  text: string,
  userId?: string,
) {
  let smtp = false;
  let eventId: string | undefined;
  try {
    const event = await db.mailEvent.create({
      data: { userId, recipient: to, subject },
      select: { id: true },
    });
    eventId = event.id;
  } catch {
    console.error("Could not create mail log entry");
  }

  async function recordResult(status: MailStatus, detail?: string) {
    if (!eventId) return;
    try {
      await db.mailEvent.updateMany({
        where: { id: eventId },
        data: { status, detail },
      });
    } catch {
      console.error("Could not update mail log entry");
    }
  }

  let failure = "Could not load the email settings.";
  try {
    const settings = await getSavedSmtpSettings();
    const saved = settings?.enabled ? settings : null;
    smtp = Boolean(saved) || process.env.MAIL_MODE === "smtp";
    const local =
      !smtp &&
      process.env.MAIL_MODE === "local" &&
      process.env.NODE_ENV !== "production";
    if (local) {
      failure = "Could not write to the local outbox.";
      const folder = path.join(process.cwd(), ".local", "mail");
      await mkdir(folder, { recursive: true });
      await writeFile(
        path.join(folder, `${Date.now()}-${randomUUID()}.json`),
        JSON.stringify({ to, subject, text }, null, 2),
        { mode: 0o600 },
      );
      await recordResult("LOCAL");
      return;
    }
    if (smtp) {
      await sendSmtpMail(to, subject, text, saved);
      await recordResult("ACCEPTED");
      return;
    }
    if (!process.env.MAIL_API_URL || !process.env.MAIL_API_KEY) {
      failure = "Email delivery is not configured.";
      throw new Error(failure);
    }
    failure = "Could not reach the email provider.";
    const response = await fetch(process.env.MAIL_API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.MAIL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.MAIL_FROM,
        to: [to],
        subject,
        text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      failure = `Email provider returned HTTP ${response.status}.`;
      throw new Error("Email delivery failed.");
    }
    await recordResult("ACCEPTED");
  } catch (error) {
    if (smtp && error instanceof Error) failure = error.message;
    else if (error instanceof Error && error.name === "TimeoutError")
      failure = "The email provider request timed out. Acceptance is unknown.";
    await recordResult("FAILED", failure);
    throw error;
  }
}
