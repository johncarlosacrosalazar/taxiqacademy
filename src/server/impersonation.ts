import type { BetterAuthPlugin } from "better-auth";
import {
  APIError,
  createAuthEndpoint,
  createAuthMiddleware,
  getSessionFromCtx,
  sessionMiddleware,
} from "better-auth/api";
import { expireCookie, setSessionCookie } from "better-auth/cookies";
import { z } from "zod";
import { recordActivity } from "./audit";
import { db } from "./db";
import { isTrustedOrigin } from "./origins";

const duration = 60 * 60;
const switchPath = "/log-in-as";
const returnPath = "/return-to-admin";
const allowedAuthPaths = new Set(["/get-session", switchPath, returnPath]);

function requireTrustedOrigin(headers?: Headers) {
  if (!isTrustedOrigin(headers?.get("origin") ?? null))
    throw new APIError("FORBIDDEN", { message: "Invalid request origin." });
}

export function impersonation() {
  return {
    id: "academy-impersonation",
    hooks: {
      before: [
        {
          matcher: (ctx) =>
            Boolean(ctx.path && !allowedAuthPaths.has(ctx.path)),
          handler: createAuthMiddleware(async (ctx) => {
            const session = await getSessionFromCtx(ctx, {
              disableRefresh: true,
            });
            if (session?.session.impersonatedBy && ctx.path === "/sign-out") {
              expireCookie(
                ctx,
                ctx.context.createAuthCookie("academy_admin_return"),
              );
              return;
            }
            if (session?.session.impersonatedBy)
              throw new APIError("FORBIDDEN", {
                message:
                  "Return to admin before changing sign-in or account settings.",
              });
          }),
        },
      ],
    },
    endpoints: {
      logInAs: createAuthEndpoint(
        switchPath,
        {
          method: "POST",
          body: z.object({ userId: z.string().min(1).max(200) }),
          use: [sessionMiddleware],
        },
        async (ctx) => {
          requireTrustedOrigin(ctx.headers);
          const current = ctx.context.session.session;
          const admin = await db.user.findUnique({
            where: {
              id: current.userId,
              deletedAt: null,
              roles: { has: "ADMIN" },
            },
            select: { id: true },
          });
          if (!admin || current.impersonatedBy)
            throw new APIError("FORBIDDEN", {
              message: "Administrator access is required.",
            });
          const target = await db.user.findUnique({
            where: { id: ctx.body.userId, deletedAt: null },
            select: { id: true, roles: true },
          });
          if (!target)
            throw new APIError("NOT_FOUND", {
              message: "Active user not found.",
            });
          if (target.roles.includes("ADMIN"))
            throw new APIError("FORBIDDEN", {
              message: "Administrator accounts cannot be used for this action.",
            });
          const targetUser = await ctx.context.internalAdapter.findUserById(
            target.id,
          );
          if (!targetUser)
            throw new APIError("NOT_FOUND", {
              message: "Active user not found.",
            });
          const session = await ctx.context.internalAdapter.createSession(
            target.id,
            true,
            {
              impersonatedBy: admin.id,
              expiresAt: new Date(
                Math.min(
                  Date.now() + duration * 1000,
                  current.expiresAt.getTime(),
                ),
              ),
            },
            true,
          );
          if (!session)
            throw new APIError("CONFLICT", {
              message: "This account is unavailable.",
            });
          await recordActivity(db, {
            actorId: admin.id,
            subjectId: target.id,
            targetId: target.id,
            action: "IMPERSONATION_STARTED",
          });
          const remember = !(await ctx.getSignedCookie(
            ctx.context.authCookies.dontRememberToken.name,
            ctx.context.secret,
          ));
          const cookie = ctx.context.createAuthCookie("academy_admin_return", {
            maxAge: duration,
          });
          await ctx.setSignedCookie(
            cookie.name,
            `${current.token}:${session.id}:${remember ? "1" : "0"}`,
            ctx.context.secret,
            cookie.attributes,
          );
          await setSessionCookie(ctx, { session, user: targetUser }, true);
          return ctx.json({ ok: true });
        },
      ),
      returnToAdmin: createAuthEndpoint(
        returnPath,
        {
          method: "POST",
          use: [sessionMiddleware],
        },
        async (ctx) => {
          requireTrustedOrigin(ctx.headers);
          const current = ctx.context.session.session;
          const cookie = ctx.context.createAuthCookie("academy_admin_return");
          const saved = await ctx.getSignedCookie(
            cookie.name,
            ctx.context.secret,
          );
          const [token, issuedFor, remember] =
            typeof saved === "string" ? saved.split(":") : [];
          if (!current.impersonatedBy || !token || issuedFor !== current.id)
            throw new APIError("FORBIDDEN", {
              message: "The original admin session is unavailable.",
            });
          const original = await ctx.context.internalAdapter.findSession(token);
          const admin = await db.user.findUnique({
            where: {
              id: String(current.impersonatedBy),
              deletedAt: null,
              roles: { has: "ADMIN" },
            },
            select: { id: true },
          });
          if (
            !admin ||
            original?.user.id !== admin.id ||
            original.session.impersonatedBy ||
            original.session.expiresAt <= new Date()
          )
            throw new APIError("FORBIDDEN", {
              message: "The original admin session has ended. Sign in again.",
            });
          await ctx.context.internalAdapter.deleteSession(current.token);
          await recordActivity(db, {
            actorId: admin.id,
            subjectId: current.userId,
            targetId: current.userId,
            action: "IMPERSONATION_ENDED",
          });
          await setSessionCookie(ctx, original, remember !== "1");
          expireCookie(ctx, cookie);
          return ctx.json({ ok: true });
        },
      ),
    },
  } satisfies BetterAuthPlugin;
}
