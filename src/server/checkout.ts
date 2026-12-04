import { recordActivity } from "./audit";
import Stripe from "stripe";
import type { User } from "@/generated/prisma/client";
import { readCourseSettings } from "@/lib/course-settings";
import { AppError } from "./access";
import { db } from "./db";
import { checkEnrollmentCapacity, createEnrollment } from "./enrollment";
import { getOriginConfig } from "./origins";
import { getPaymentSettings } from "./payment-settings";
import {
  courseStripeProductId,
  ensureCourseStripeProduct,
  stripeClient,
} from "./stripe-client";
import { lock } from "./services";

export async function paymentMode() {
  return (await getPaymentSettings()).checkoutMode;
}

const stripeProvider = (live: boolean) => (live ? "STRIPE" : "STRIPE_TEST");

function checkoutComplete(session: Stripe.Checkout.Session) {
  return (
    session.status === "complete" &&
    (session.payment_status === "paid" ||
      (session.amount_total === 0 &&
        session.payment_status === "no_payment_required"))
  );
}

export async function startCheckout(
  user: User,
  courseId: string,
  simulate: boolean,
) {
  const {
    checkoutMode: mode,
    secretKey,
    live,
    allowPromotionCodes,
  } = await getPaymentSettings();
  if (mode === "off")
    throw new AppError(503, "Online payments are currently unavailable.");
  if (simulate !== (mode === "mock"))
    throw new AppError(
      409,
      "Payment mode changed. Reload this course and try again.",
    );
  const provider = mode === "mock" ? "MOCK" : stripeProvider(live);

  const result = await db.$transaction(async (tx) => {
    await lock(tx, courseId);
    const course = await tx.course.findUnique({
      where: { id: courseId },
      include: { publishedRevision: true },
    });
    const revision = course?.publishedRevision;
    if (course?.status !== "PUBLISHED" || !revision)
      throw new AppError(404, "This course is not available.");
    const enrollment = await tx.enrollment.findUnique({
      where: { userId_courseId: { userId: user.id, courseId } },
      include: { runs: { orderBy: { number: "desc" }, take: 1 } },
    });
    if (enrollment) {
      if (
        enrollment.status !== "ACTIVE" ||
        (enrollment.expiresAt && enrollment.expiresAt <= new Date())
      )
        throw new AppError(
          403,
          "This enrollment is inactive. Contact your academy administrator.",
        );
      return { runId: enrollment.runs[0].id };
    }
    const { enrollmentOpen, priceCents } = readCourseSettings(
      revision.settings,
    );
    if (!enrollmentOpen || !priceCents)
      throw new AppError(409, "This course is not open for paid checkout.");

    const pending = await tx.courseCheckout.findFirst({
      where: { userId: user.id, courseId, status: "PENDING" },
      include: { revision: true },
    });
    if (pending) {
      if (mode !== "stripe" || pending.provider !== provider)
        throw new AppError(409, "A different checkout is already in progress.");
      if (
        pending.amountCents !== priceCents ||
        pending.revisionId !== revision.id
      )
        throw new AppError(
          409,
          "The course has changed. Try again after the previous checkout expires.",
        );
      return { order: pending, slug: course.slug };
    }

    await checkEnrollmentCapacity(tx, revision);
    const order = await tx.courseCheckout.create({
      data: {
        userId: user.id,
        courseId,
        revisionId: revision.id,
        amountCents: priceCents,
        allowPromotionCodes: mode === "stripe" && allowPromotionCodes,
        stripeProductId:
          mode === "stripe" && allowPromotionCodes
            ? courseStripeProductId(courseId)
            : null,
        provider,
        expiresAt: new Date(Math.floor(Date.now() / 1000) * 1000 + 60 * 60_000),
      },
      include: { revision: true },
    });
    await recordActivity(tx, {
      actorId: user.id,
      action: "CHECKOUT_STARTED",
      targetId: order.id,
    });
    if (mode !== "mock") return { order, slug: course.slug };
    const { runId } = await createEnrollment(tx, user.id, revision);
    await tx.courseCheckout.update({
      where: { id: order.id },
      data: { status: "PAID", runId },
    });
    await recordActivity(tx, {
      actorId: user.id,
      action: "CHECKOUT_PAID",
      targetId: order.id,
      detail: runId,
    });
    return { runId };
  });
  if (!result.order) return { runId: result.runId };

  const { order, slug } = result;
  const stripe = stripeClient(secretKey);
  const page = `${getOriginConfig().baseURL}/courses/${slug}`;
  let session: Stripe.Checkout.Session;
  if (order.stripeSessionId) {
    session = await stripe.checkout.sessions.retrieve(order.stripeSessionId);
  } else {
    try {
      if (order.stripeProductId)
        await ensureCourseStripeProduct(
          stripe,
          order.stripeProductId,
          order.revision.title,
        );
      session = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          ...(order.allowPromotionCodes ? { allow_promotion_codes: true } : {}),
          allowed_payment_method_types: ["card"],
          expires_at: Math.floor(order.expiresAt.getTime() / 1000),
          success_url: page + "?checkout=returned",
          cancel_url: page,
          client_reference_id: order.id,
          metadata: { academy_checkout: order.id },
          adaptive_pricing: { enabled: false },
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: "usd",
                unit_amount: order.amountCents,
                ...(order.stripeProductId
                  ? { product: order.stripeProductId }
                  : { product_data: { name: order.revision.title } }),
              },
            },
          ],
        },
        { idempotencyKey: order.id },
      );
    } catch (error) {
      if (
        error instanceof Stripe.errors.StripeInvalidRequestError &&
        error.type === "StripeInvalidRequestError" &&
        error.param === "expires_at"
      ) {
        await db.$transaction(async (tx) => {
          const updated = await tx.courseCheckout.updateMany({
            where: { id: order.id, status: "PENDING", stripeSessionId: null },
            data: { status: "EXPIRED" },
          });
          if (updated.count)
            await recordActivity(tx, {
              actorId: "STRIPE",
              subjectId: order.userId,
              action: "CHECKOUT_EXPIRED",
              targetId: order.id,
            });
        });
      }
      throw error;
    }
    await db.courseCheckout.updateMany({
      where: { id: order.id, status: "PENDING", stripeSessionId: null },
      data: { stripeSessionId: session.id },
    });
  }
  if (session.status === "expired") {
    await settleStripeSession(session, true);
    throw new AppError(409, "The checkout expired. Start a new checkout.");
  }
  if (checkoutComplete(session)) {
    await settleStripeSession(session, false);
    const paid = await db.courseCheckout.findUnique({
      where: { id: order.id },
    });
    if (paid?.runId) return { runId: paid.runId };
  }
  if (!session.url || session.status !== "open")
    throw new AppError(
      409,
      "Payment confirmation is pending. Check My learning shortly.",
    );
  return { checkoutUrl: session.url };
}

async function settleStripeSession(
  session: Stripe.Checkout.Session,
  expired: boolean,
) {
  const id = session.metadata?.academy_checkout;
  if (!id || session.client_reference_id !== id) return;
  const order = await db.courseCheckout.findUnique({ where: { id } });
  if (!order || order.provider !== stripeProvider(session.livemode)) return;
  const discount = session.total_details?.amount_discount ?? 0;
  const validAmount = order.allowPromotionCodes
    ? session.amount_subtotal === order.amountCents &&
      Number.isSafeInteger(discount) &&
      discount >= 0 &&
      discount <= order.amountCents &&
      session.amount_total === order.amountCents - discount
    : session.amount_total === order.amountCents;
  if (
    session.mode !== "payment" ||
    !validAmount ||
    session.currency !== "usd" ||
    (expired ? session.status !== "expired" : !checkoutComplete(session))
  )
    return;

  await db.$transaction(async (tx) => {
    await lock(tx, order.courseId);
    const current = await tx.courseCheckout.findUnique({
      where: { id },
      include: { revision: true },
    });
    if (
      current?.status !== "PENDING" ||
      (current.stripeSessionId && current.stripeSessionId !== session.id)
    )
      return;
    if (expired) {
      await tx.courseCheckout.update({
        where: { id },
        data: { status: "EXPIRED", stripeSessionId: session.id },
      });
      await recordActivity(tx, {
        actorId: "STRIPE",
        subjectId: current.userId,
        action: "CHECKOUT_EXPIRED",
        targetId: id,
      });
      return;
    }
    const { runId } = await createEnrollment(
      tx,
      current.userId,
      current.revision,
    );
    await tx.courseCheckout.update({
      where: { id },
      data: { status: "PAID", stripeSessionId: session.id, runId },
    });
    await recordActivity(tx, {
      actorId: "STRIPE",
      subjectId: current.userId,
      action: "CHECKOUT_PAID",
      targetId: id,
      detail: runId,
    });
  });
}

export async function handleStripeEvent(payload: Buffer, signature: string) {
  const { secretKey, webhookSecret, live } = await getPaymentSettings();
  if (!secretKey || !webhookSecret)
    throw new AppError(503, "Stripe is not configured.");
  let event: Stripe.Event;
  try {
    event = stripeClient(secretKey).webhooks.constructEvent(
      payload,
      signature,
      webhookSecret,
    );
  } catch {
    throw new AppError(400, "Invalid Stripe webhook signature.");
  }
  if (event.livemode !== live) return;
  if (!event.livemode && process.env.NODE_ENV === "production") return;
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  )
    await settleStripeSession(event.data.object, false);
  if (event.type === "checkout.session.expired")
    await settleStripeSession(event.data.object, true);
}
