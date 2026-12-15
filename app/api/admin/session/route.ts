import { cookies } from "next/headers";
import { z } from "zod";
import { adminCookie, signInAdmin, signOutAdmin } from "@/lib/server/admin";
import { mutationError, readPayload, reply, trustedIp } from "@/lib/server/request";
import { takeRateSlot } from "@/lib/server/rate-limit";

const credentials = z.strictObject({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  const error = mutationError(request);
  if (error) return error;
  const parsed = credentials.safeParse(await readPayload(request).catch(() => null));
  if (!parsed.success) return reply({ error: "Enter your username and password." }, 400);
  try {
    const ip = trustedIp(request);
    if (!await takeRateSlot("admin:", ip, 5, ip ? 50 : 10)) {
      return reply({ error: "Too many sign-in attempts. Try again in a few minutes." }, 429);
    }
    const session = await signInAdmin(parsed.data.username, parsed.data.password);
    if (!session) return reply({ error: "Invalid username or password." }, 401);
    const jar = await cookies();
    await signOutAdmin(jar.get(adminCookie)?.value);
    jar.set(adminCookie, session.token, {
      httpOnly: true, secure: process.env.NODE_ENV === "production",
      sameSite: "strict", path: "/", expires: session.expiresAt,
    });
    return reply({ signedIn: true });
  } catch {
    return reply({ error: "Sign-in is temporarily unavailable." }, 503);
  }
}

export async function DELETE(request: Request) {
  const error = mutationError(request);
  if (error) return error;
  try {
    const jar = await cookies();
    await signOutAdmin(jar.get(adminCookie)?.value);
    jar.delete(adminCookie);
    return reply({ signedOut: true });
  } catch {
    return reply({ error: "Sign-out is temporarily unavailable. Try again." }, 503);
  }
}
