import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import type { MailStatus } from "@/generated/prisma/client";
import { db } from "./db";

export async function sendMail(
  to: string,
  subject: string,
  text: string,
  userId?: string,
) {
  const local =
    process.env.MAIL_MODE === "local" && process.env.NODE_ENV !== "production";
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

  let failure = local
    ? "Could not write to the local outbox."
    : "Could not reach the email provider.";
  try {
    if (local) {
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
    if (!process.env.MAIL_API_URL || !process.env.MAIL_API_KEY) {
      failure = "Email delivery is not configured.";
      throw new Error(failure);
    }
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
    if (error instanceof Error && error.name === "TimeoutError")
      failure = "The email provider request timed out. Acceptance is unknown.";
    await recordResult("FAILED", failure);
    throw error;
  }
}
