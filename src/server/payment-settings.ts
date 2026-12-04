import { z } from "zod";
import { AppError } from "./access";
import { recordActivity } from "./audit";
import { db } from "./db";
import { getOriginConfig } from "./origins";

import { decryptSetting, encryptSetting } from "./settings-encryption";

const id = "stripe";
const namespace = "tax-iq-academy/stripe-settings/v1";
const stripeKey = /^(sk|rk)_(live|test)_[A-Za-z0-9_]+$/;
export const stripeSettingsSchema = z.object({
  mode: z.enum(["environment", "off", "stripe"]),
  allowPromotionCodes: z.boolean().optional(),
  secretKey: z
    .string()
    .trim()
    .max(512)
    .refine(
      (key) => !key || stripeKey.test(key),
      "Enter a Stripe secret or restricted API key.",
    ),
  webhookSecret: z
    .string()
    .trim()
    .max(512)
    .refine(
      (secret) => !secret || /^whsec_[A-Za-z0-9_]+$/.test(secret),
      "Enter the webhook signing secret starting with whsec_.",
    ),
});

function resolve(
  settings: {
    mode: string;
    allowPromotionCodes: boolean;
    secretKey: string | null;
    webhookSecret: string | null;
  } | null,
) {
  const secretKey = settings?.secretKey
    ? decryptSetting(settings.secretKey, namespace)
    : (process.env.STRIPE_SECRET_KEY ?? "");
  const webhookSecret = settings?.webhookSecret
    ? decryptSetting(settings.webhookSecret, namespace)
    : (process.env.STRIPE_WEBHOOK_SECRET ?? "");
  const mode =
    settings?.mode === "stripe" || settings?.mode === "off"
      ? settings.mode
      : "environment";
  const requestedMode =
    mode === "environment" ? process.env.PAYMENTS_MODE : mode;
  const live = /^(sk|rk)_live_/.test(secretKey);
  const test = /^(sk|rk)_test_/.test(secretKey);
  const stripeReady = Boolean(
    webhookSecret && (live || (test && process.env.NODE_ENV !== "production")),
  );
  const mock =
    requestedMode === "demo" ||
    (requestedMode === "mock" &&
      process.env.NODE_ENV === "development" &&
      ["localhost", "127.0.0.1", "[::1]"].includes(
        new URL(getOriginConfig().baseURL).hostname,
      ));
  const checkoutMode = mock
    ? "mock"
    : requestedMode === "stripe" && stripeReady
      ? "stripe"
      : "off";
  return {
    mode,
    checkoutMode,
    secretKey,
    webhookSecret,
    live,
    test,
    stripeReady,
    allowPromotionCodes: settings?.allowPromotionCodes ?? false,
  } as const;
}

export async function getPaymentSettings() {
  return resolve(await db.stripeSettings.findUnique({ where: { id } }));
}

export async function saveStripeSettings(
  actorId: string,
  input: z.infer<typeof stripeSettingsSchema>,
) {
  const secretKey = input.secretKey
    ? encryptSetting(input.secretKey, namespace)
    : undefined;
  const webhookSecret = input.webhookSecret
    ? encryptSetting(input.webhookSecret, namespace)
    : undefined;
  await db.$transaction(
    async (tx) => {
      const previous = await tx.stripeSettings.findUnique({ where: { id } });
      const next = {
        mode: input.mode,
        allowPromotionCodes:
          input.allowPromotionCodes ?? previous?.allowPromotionCodes ?? false,
        secretKey: secretKey ?? previous?.secretKey ?? null,
        webhookSecret: webhookSecret ?? previous?.webhookSecret ?? null,
      };
      const config = resolve(next);
      if (input.mode === "stripe" && !config.stripeReady)
        throw new AppError(
          400,
          "Stripe checkout requires an API key and webhook signing secret. Use live keys in production.",
        );
      await tx.stripeSettings.upsert({
        where: { id },
        create: { id, ...next },
        update: {
          mode: input.mode,
          allowPromotionCodes: next.allowPromotionCodes,
          secretKey,
          webhookSecret,
        },
      });
      await recordActivity(tx, {
        actorId,
        action: "STRIPE_SETTINGS_UPDATED",
        targetId: id,
        detail: `${input.mode}, promotion codes ${next.allowPromotionCodes ? "enabled" : "disabled"}`,
      });
    },
    { isolationLevel: "Serializable" },
  );
}
