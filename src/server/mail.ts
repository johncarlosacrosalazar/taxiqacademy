import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
export async function sendMail(to: string, subject: string, text: string) {
  if (
    process.env.MAIL_MODE === "local" &&
    process.env.NODE_ENV !== "production"
  ) {
    const folder = path.join(process.cwd(), ".local", "mail");
    await mkdir(folder, { recursive: true });
    await writeFile(
      path.join(folder, `${Date.now()}-${randomUUID()}.json`),
      JSON.stringify({ to, subject, text }, null, 2),
      { mode: 0o600 },
    );
    return;
  }
  if (!process.env.MAIL_API_URL || !process.env.MAIL_API_KEY)
    throw new Error("Email delivery is not configured.");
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
  if (!response.ok) throw new Error("Email delivery failed.");
}
