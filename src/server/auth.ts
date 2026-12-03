import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { recordActivity } from "./audit";
import { db } from "./db";
import { sendMail } from "./mail";
import { getOriginConfig } from "./origins";
const origins = getOriginConfig();
function recordAuthActivity(userId: string, action: string) {
  return recordActivity(db, { actorId: userId, action, targetId: userId });
}
export const auth = betterAuth({
  database: prismaAdapter(db, { provider: "postgresql" }),
  baseURL: origins.baseURL,
  trustedOrigins: origins.trustedOrigins,
  databaseHooks: {
    user: {
      create: {
        after: async (user) =>
          recordAuthActivity(user.id, "ACCOUNT_REGISTERED"),
      },
      update: {
        after: async (user, context) => {
          if (context?.path === "/update-user" && user.id)
            await recordAuthActivity(user.id, "PROFILE_UPDATED");
        },
      },
    },
    session: {
      create: {
        after: async (session) =>
          recordAuthActivity(session.userId, "SIGNED_IN"),
      },
      delete: {
        after: async (session, context) => {
          if (context?.path === "/sign-out")
            await recordAuthActivity(session.userId, "SIGNED_OUT");
        },
      },
    },
    account: {
      update: {
        after: async (account, context) => {
          if (context?.path === "/change-password" && account.userId)
            await recordAuthActivity(account.userId, "PASSWORD_CHANGED");
        },
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    requireEmailVerification: true,
    sendResetPassword: async ({ user, url }) =>
      sendMail(
        user.email,
        "Reset your TAX IQ ACADEMY password",
        `Reset your password: ${url}`,
      ),
    onPasswordReset: async ({ user }) =>
      recordAuthActivity(user.id, "PASSWORD_RESET"),
    revokeSessionsOnPasswordReset: true,
  },
  emailVerification: {
    sendOnSignUp: true,
    afterEmailVerification: async (user) =>
      recordAuthActivity(user.id, "EMAIL_VERIFIED"),
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) =>
      sendMail(
        user.email,
        "Verify your TAX IQ ACADEMY account",
        `Verify your email: ${url}`,
      ),
  },
  rateLimit: { enabled: true, window: 60, max: 30 },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
});
