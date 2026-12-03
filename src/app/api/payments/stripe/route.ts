import { AppError } from "@/server/access";
import { handleStripeEvent } from "@/server/checkout";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature)
    return Response.json(
      { error: "Missing Stripe signature." },
      { status: 400 },
    );
  const reader = request.body?.getReader();
  if (!reader)
    return Response.json({ error: "Missing event body." }, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 256_000) {
        await reader.cancel();
        return Response.json({ error: "Event is too large." }, { status: 413 });
      }
      chunks.push(value);
    }
    await handleStripeEvent(Buffer.concat(chunks, size), signature);
    return Response.json({ received: true });
  } catch (error) {
    if (error instanceof AppError)
      return Response.json({ error: error.message }, { status: error.status });
    console.error(
      "Stripe event handling failed",
      error instanceof Error ? error.name : "Unknown",
    );
    return Response.json(
      { error: "Event could not be processed." },
      { status: 500 },
    );
  } finally {
    reader.releaseLock();
  }
}
