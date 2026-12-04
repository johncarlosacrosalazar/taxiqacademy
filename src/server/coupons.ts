import Stripe from "stripe";
import { z } from "zod";
import { AppError } from "./access";
import { recordActivity } from "./audit";
import { db } from "./db";
import { getPaymentSettings } from "./payment-settings";
import {
  courseStripeProductId,
  ensureCourseStripeProduct,
  stripeClient,
} from "./stripe-client";

const managedBy = "tax-iq-academy";
export const promotionIdSchema = z
  .string()
  .regex(/^promo_[A-Za-z0-9]+$/)
  .max(100);
export const couponInputSchema = z
  .object({
    requestId: z.uuid(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(
        /^[A-Z0-9][A-Z0-9-]{1,39}$/,
        "Use 2–40 letters, numbers, or hyphens for the code.",
      ),
    discountType: z.enum(["percentage", "fixed"]),
    amount: z
      .string()
      .regex(
        /^\d{1,6}(?:\.\d{1,2})?$/,
        "Enter a discount with up to two decimal places.",
      ),
    courseId: z.string().max(200),
    maxRedemptions: z.number().int().min(1).max(1_000_000).optional(),
    expiresAt: z.iso.datetime().optional(),
  })
  .refine(
    ({ discountType, amount }) =>
      Number(amount) > 0 && (discountType === "fixed" || Number(amount) <= 100),
    "Enter a positive discount. Percentage discounts cannot exceed 100%.",
  );

function manageError(error: unknown): never {
  if (
    error instanceof Stripe.errors.StripePermissionError ||
    error instanceof Stripe.errors.StripeAuthenticationError
  )
    throw new AppError(
      502,
      "Check the Stripe API key and its permissions for coupons, promotion codes, and products.",
    );
  if (error instanceof Stripe.errors.StripeInvalidRequestError)
    throw new AppError(
      400,
      "Stripe rejected the coupon settings. Check the code, discount, expiry, and usage limit.",
    );
  throw new AppError(502, "Could not update coupons in Stripe. Try again.");
}

async function configuredStripe() {
  const config = await getPaymentSettings();
  if (!config.stripeReady)
    throw new AppError(
      409,
      "Configure Stripe in Admin settings before managing coupons.",
    );
  return stripeClient(config.secretKey);
}

export async function listAcademyCoupons(key: string, after?: string) {
  const page = await stripeClient(key).promotionCodes.list({
    limit: 50,
    starting_after: after,
    expand: ["data.promotion.coupon"],
  });
  return {
    next: page.has_more ? page.data.at(-1)?.id : undefined,
    coupons: page.data.filter(
      (promotion) => promotion.metadata?.managed_by === managedBy,
    ),
  };
}

export async function createAcademyCoupon(
  actorId: string,
  input: z.infer<typeof couponInputSchema>,
) {
  const expiresAt = input.expiresAt
    ? Math.floor(Date.parse(input.expiresAt) / 1000)
    : undefined;
  if (expiresAt && expiresAt <= Math.floor(Date.now() / 1000))
    throw new AppError(400, "Choose an expiration date in the future.");
  const stripe = await configuredStripe();
  const course = input.courseId
    ? await db.course.findUnique({
        where: { id: input.courseId, status: "PUBLISHED" },
        select: { id: true, publishedRevision: { select: { title: true } } },
      })
    : null;
  if (input.courseId && !course?.publishedRevision)
    throw new AppError(404, "Choose a published course.");

  const couponId = `academy_${input.requestId}`;
  const amount = Number(input.amount);
  let promotion: Stripe.PromotionCode;
  try {
    const existing = await stripe.promotionCodes.list({
      code: input.code,
      active: true,
      limit: 1,
    });
    const match = existing.data[0];
    if (match && match.promotion.coupon !== couponId)
      throw new AppError(
        409,
        "That promotion code is already active in Stripe.",
      );
    if (match) return { ok: true };

    const product = course?.publishedRevision
      ? await ensureCourseStripeProduct(
          stripe,
          courseStripeProductId(course.id),
          course.publishedRevision.title,
        )
      : null;
    const coupon = await stripe.coupons.create(
      {
        id: couponId,
        name: input.code,
        duration: "once",
        ...(input.discountType === "percentage"
          ? { percent_off: amount }
          : { amount_off: Math.round(amount * 100), currency: "usd" }),
        ...(product ? { applies_to: { products: [product.id] } } : {}),
      },
      { idempotencyKey: `${couponId}_coupon` },
    );
    promotion = await stripe.promotionCodes.create(
      {
        code: input.code,
        promotion: { type: "coupon", coupon: coupon.id },
        expires_at: expiresAt,
        max_redemptions: input.maxRedemptions,
        metadata: {
          managed_by: managedBy,
          course_id: course?.id ?? "",
          course_title: course?.publishedRevision?.title ?? "",
        },
      },
      { idempotencyKey: `${couponId}_promotion` },
    );
  } catch (error) {
    if (error instanceof AppError) throw error;
    manageError(error);
  }
  await recordActivity(db, {
    actorId,
    action: "COUPON_CREATED",
    targetId: promotion.id,
    detail: input.code,
  });
  return { ok: true };
}

export async function deactivateAcademyCoupon(actorId: string, id: string) {
  const stripe = await configuredStripe();
  let promotion: Stripe.PromotionCode;
  try {
    promotion = await stripe.promotionCodes.retrieve(id);
    if (promotion.metadata?.managed_by !== managedBy)
      throw new AppError(404, "Coupon not found.");
    if (!promotion.active) return { ok: true };
    await stripe.promotionCodes.update(id, { active: false });
  } catch (error) {
    if (error instanceof AppError) throw error;
    manageError(error);
  }
  await recordActivity(db, {
    actorId,
    action: "COUPON_DEACTIVATED",
    targetId: id,
    detail: promotion.code,
  });
  return { ok: true };
}
