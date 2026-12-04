import { createHash } from "node:crypto";
import Stripe from "stripe";

export function stripeClient(key: string) {
  return new Stripe(key, { maxNetworkRetries: 2, timeout: 10_000 });
}

export function courseStripeProductId(courseId: string) {
  const hash = createHash("sha256").update(courseId).digest("hex").slice(0, 32);
  return `prod_academy_${hash}`;
}

function productMissing(error: unknown) {
  return (
    error instanceof Stripe.errors.StripeInvalidRequestError &&
    error.code === "resource_missing"
  );
}

export async function ensureCourseStripeProduct(
  stripe: Stripe,
  id: string,
  name: string,
) {
  try {
    return await stripe.products.retrieve(id);
  } catch (error) {
    if (!productMissing(error)) throw error;
  }
  try {
    return await stripe.products.create({ id, name });
  } catch (error) {
    // Another request can register the same product after the initial lookup.
    if (
      !(error instanceof Stripe.errors.StripeInvalidRequestError) ||
      error.code !== "resource_already_exists"
    )
      throw error;
    return stripe.products.retrieve(id);
  }
}
