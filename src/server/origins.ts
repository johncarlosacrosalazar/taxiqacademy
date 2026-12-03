/** One exact allowlist for authentication and application mutations. */
export function getOriginConfig(
  env: Record<string, string | undefined> = process.env,
) {
  const base = new URL(env.BETTER_AUTH_URL ?? "http://localhost:3000");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(base.hostname);
  const development = env.NODE_ENV === "development";

  // Next.js sets PORT to the actual listening port, including its fallback
  // when the requested development port is occupied.
  if (development && local && env.PORT) {
    const port = Number(env.PORT);
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error("PORT must be an integer between 1 and 65535.");
    base.port = String(port);
  }

  const trustedOrigins = new Set([base.origin]);
  if (development && local) {
    for (const hostname of ["localhost", "127.0.0.1", "[::1]"]) {
      const alias = new URL(base.origin);
      alias.hostname = hostname;
      trustedOrigins.add(alias.origin);
    }
  }

  return { baseURL: base.origin, trustedOrigins: [...trustedOrigins] };
}

export function isTrustedOrigin(origin: string | null) {
  return origin !== null && getOriginConfig().trustedOrigins.includes(origin);
}
