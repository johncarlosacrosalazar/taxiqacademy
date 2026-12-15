import { isIP } from "node:net";

export function mutationError(request: Request) {
  const configuredOrigin = process.env.APP_ORIGIN?.trim() ||
    (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
  const allowedOrigin = configuredOrigin.replace(/\/$/, "");
  if (!allowedOrigin || request.headers.get("origin") !== allowedOrigin ||
      request.headers.get("sec-fetch-site") === "cross-site") {
    return reply({ error: "This request must come from the estimator website." }, 403);
  }
  if (request.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    return reply({ error: "Send JSON data." }, 415);
  }
}

export function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readPayload(request: Request): Promise<unknown> {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("No body");
  const decoder = new TextDecoder();
  let size = 0;
  let json = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        throw new Error("Body too large");
      }
      json += decoder.decode(value, { stream: true });
    }
    return JSON.parse(json + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

export function trustedIp(request: Request) {
  const name = process.env.TRUSTED_CLIENT_IP_HEADER;
  const value = name ? request.headers.get(name)?.trim() : undefined;
  return value && isIP(value) ? value : undefined;
}
