import { z } from "zod";
import { AppError } from "./access";
import { recordActivity } from "./audit";
import { db } from "./db";
import { decryptSetting, encryptSetting } from "./settings-encryption";

const id = "smtp";
const namespace = "tax-iq-academy/smtp-settings/v1";

export const smtpSettingsSchema = z.discriminatedUnion("enabled", [
  z.object({ enabled: z.literal(false) }),
  z.object({
    enabled: z.literal(true),
    host: z.hostname(),
    port: z.number().int().min(1).max(65535),
    username: z.string().trim().min(1).max(254),
    password: z.string().max(1024),
    fromAddress: z
      .string()
      .trim()
      .max(254)
      .refine(
        (value) => !value || z.email().safeParse(value).success,
        "Enter a valid sender email address.",
      ),
  }),
]);

export async function getSavedSmtpSettings() {
  return db.smtpSettings.findUnique({ where: { id } });
}

export function smtpPassword(value: string) {
  return decryptSetting(value, namespace);
}

export async function saveSmtpSettings(
  actorId: string,
  input: z.infer<typeof smtpSettingsSchema>,
) {
  await db.$transaction(
    async (tx) => {
      if (!input.enabled) {
        await tx.smtpSettings.updateMany({
          where: { id },
          data: { enabled: false },
        });
      } else {
        const { host, port, username, fromAddress } = input;
        const existing = await tx.smtpSettings.findUnique({ where: { id } });
        const sameMailbox =
          existing &&
          existing.host === host &&
          existing.port === port &&
          existing.username === username;
        const storedPassword =
          sameMailbox && smtpPassword(existing.password)
            ? existing.password
            : "";
        if (!input.password && !storedPassword)
          throw new AppError(
            400,
            "Enter the SMTP password when setting up or changing the SMTP host, port, or username.",
          );
        const password = input.password
          ? encryptSetting(input.password, namespace)
          : storedPassword;
        const fields = {
          enabled: true,
          host,
          port,
          username,
          fromAddress,
          password,
        };
        await tx.smtpSettings.upsert({
          where: { id },
          create: { id, ...fields },
          update: fields,
        });
      }
      await recordActivity(tx, {
        actorId,
        action: "SMTP_SETTINGS_UPDATED",
        targetId: id,
        detail: input.enabled
          ? "Saved SMTP settings enabled"
          : "Hosting mail configuration enabled",
      });
    },
    { isolationLevel: "Serializable" },
  );
}
